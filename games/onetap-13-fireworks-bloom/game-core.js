/**
 * 《一指绽放：抽象祝福烟花秀》 (Single-Scene Fine-Scale Precision Pendulum Blessing & Meme Firework Show!)
 * - ONE cohesive Makoto Shinkai twilight harbor nightscape with real-time shimmering bay reflections.
 * - Ultra-fine graduated astrolabe pendulum dial (50 hairline ticks + numeric scale + live 0.01 score ticker).
 * - 22 Collectible Screen-Blended Pure-Light Abstract Meme & Good-Luck Blessing Fireworks across 10 Fine Tiers (`图鉴 X/22`).
 * - TRUE PEAK-MOMENT FREEZE (`📸 定格最美瞬间`): Full-Retina Blessing Card Poster forever preserving the peak burst!
 */
import { roundRectPath, fillFittedText, createJuice } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

function normToScore(norm) {
  const err = Math.abs(norm);
  if (err < 0.0045) return 100.00;
  return Math.max(0, Math.round(100 * (1 - Math.pow(err, 1.28)) * 100) / 100);
}

function scoreToNormMag(score) {
  return Math.pow(clamp(1 - score / 100, 0, 1), 1 / 1.28);
}

const SCULPTURE_CATALOG = {
  // Tier 0 (0~19.99)
  meme_sweat:       { id: 'meme_sweat',       file: 'meme_sweat.jpg',       icon: '😅', seal: '稳住', name: '流汗尬笑',   blessing: '虽迟但到·祝你别再手滑😅', color: '#67E8F9', c1: 'gold',    c2: 'cyan',    sizeFrac: 0.76, wobble: 0.048, minScore: 0 },
  // Tier 1 (20~34.99)
  meme_thumb_cat:   { id: 'meme_thumb_cat',   file: 'meme_thumb_cat.jpg',   icon: '😭', seal: '顺心', name: '流泪点赞猫', blessing: '我没事·祝你今天不背锅👍', color: '#F9A8D4', c1: 'crimson', c2: 'cyan',    sizeFrac: 0.80, wobble: 0.032, minScore: 20 },
  meme_doge:        { id: 'meme_doge',        file: 'meme_doge.jpg',        icon: '🐶', seal: '摸鱼', name: '灵魂狗头',   blessing: '狗头保命·祝你摸鱼顺心🐶', color: '#FCD34D', c1: 'gold',    c2: 'amber',   sizeFrac: 0.78, wobble: 0.036, minScore: 20 },
  // Tier 2 (35~49.99)
  meme_marmot:      { id: 'meme_marmot',      file: 'meme_marmot.jpg',      icon: '🐿️', seal: '解压', name: '呐喊土拨鼠', blessing: '喊走烦恼·天天都开心!!',   color: '#FB923C', c1: 'amber',   c2: 'magenta', sizeFrac: 0.82, wobble: 0.056, minScore: 35 },
  meme_cool_frog:   { id: 'meme_cool_frog',   file: 'meme_cool_frog.jpg',   icon: '🐸', seal: '松弛', name: '墨镜酷蛙',   blessing: '祝你像蛙一样松弛快乐✌️', color: '#34D399', c1: 'emerald', c2: 'cyan',    sizeFrac: 0.82, wobble: 0.028, minScore: 35 },
  // Tier 3 (50~64.99)
  bless_eat_panda:  { id: 'bless_eat_panda',  file: 'bless_eat_panda.jpg',  icon: '🐼', seal: '口福', name: '干饭胖熊猫', blessing: '吃啥都不胖·顿顿都开心🐼', color: '#86EFAC', c1: 'gold',    c2: 'emerald', sizeFrac: 0.82, wobble: 0.030, minScore: 50 },
  bless_sleep_bear: { id: 'bless_sleep_bear', file: 'bless_sleep_bear.jpg', icon: '🌙', seal: '好梦', name: '好梦月亮熊', blessing: '告别失眠·夜夜甜甜好梦🌙', color: '#A5B4FC', c1: 'violet',  c2: 'cyan',    sizeFrac: 0.82, wobble: 0.022, minScore: 50 },
  // Tier 4 (65~74.99)
  bless_no_ot:      { id: 'bless_no_ot',      file: 'bless_no_ot.jpg',      icon: '💻', seal: '准点', name: '下班自由猫', blessing: '拒绝内卷·天天准点下班🎉', color: '#38BDF8', c1: 'cyan',    c2: 'gold',    sizeFrac: 0.84, wobble: 0.038, minScore: 65 },
  meme_cool_duck:   { id: 'meme_cool_duck',   file: 'meme_cool_duck.jpg',   icon: '🦆', seal: '高光', name: '星镜潮鸭',   blessing: '愿你自带高光·全场最靓✨', color: '#F472B6', c1: 'gold',    c2: 'magenta', sizeFrac: 0.82, wobble: 0.034, minScore: 65 },
  // Tier 5 (75~84.99)
  bless_cupid_cat:  { id: 'bless_cupid_cat',  file: 'bless_cupid_cat.jpg',  icon: '💘', seal: '桃花', name: '丘比特比心猫', blessing: '桃花朵朵开·火速脱单暴甜💘', color: '#F472B6', c1: 'magenta', c2: 'crimson', sizeFrac: 0.84, wobble: 0.028, minScore: 75 },
  meme_buff_doge:   { id: 'meme_buff_doge',   file: 'meme_buff_doge.jpg',   icon: '💪', seal: '安康', name: '肌肉猛男柴', blessing: '百毒不侵·元气满满身体棒⚡', color: '#FBBF24', c1: 'gold',    c2: 'cyan',    sizeFrac: 0.86, wobble: 0.030, minScore: 75 },
  // Tier 6 (85~90.99)
  bless_rich_cat:   { id: 'bless_rich_cat',   file: 'bless_rich_cat.jpg',   icon: '💰', seal: '暴富', name: '暴富招财猫', blessing: '愿你暴富·日进斗金财源滚💰', color: '#FACC15', c1: 'gold',    c2: 'amber',   sizeFrac: 0.86, wobble: 0.028, minScore: 85 },
  bless_muyu:       { id: 'bless_muyu',       file: 'bless_muyu.jpg',       icon: '🪘', seal: '功德', name: '赛博电子木鱼', blessing: '功德+999·所有烦恼全清零🪘', color: '#67E8F9', c1: 'cyan',    c2: 'violet',  sizeFrac: 0.86, wobble: 0.026, minScore: 85 },
  bless_koi:        { id: 'bless_koi',        file: 'bless_koi.jpg',        icon: '🐟', seal: '上岸', name: '跃龙门双锦鲤', blessing: '锦鲤附体·逢考必过稳上岸✨', color: '#FB7185', c1: 'crimson', c2: 'cyan',    sizeFrac: 0.88, wobble: 0.022, minScore: 85 },
  // Tier 7 (91~94.99)
  meme_ufo_cow:     { id: 'meme_ufo_cow',     file: 'meme_ufo_cow.jpg',     icon: '🛸', seal: '转运', name: 'UFO吸奶牛',  blessing: '坏运全被外星人吸走啦🛸',   color: '#C084FC', c1: 'cyan',    c2: 'violet',  sizeFrac: 0.88, wobble: 0.024, minScore: 91 },
  bless_wizard_frog:{ id: 'bless_wizard_frog',file: 'bless_wizard_frog.jpg',icon: '🔮', seal: '退散', name: '巫师蛙退水逆', blessing: '水逆退散·诸事顺意开绿灯🔮', color: '#A78BFA', c1: 'emerald', c2: 'violet',  sizeFrac: 0.88, wobble: 0.026, minScore: 91 },
  bless_lucky_doge: { id: 'bless_lucky_doge', file: 'bless_lucky_doge.jpg', icon: '🍀', seal: '欧皇', name: '欧皇冠柴犬', blessing: '欧皇附体·抽啥中啥鸿运来🍀', color: '#4ADE80', c1: 'gold',    c2: 'emerald', sizeFrac: 0.88, wobble: 0.024, minScore: 91 },
  // Tier 8 (95~98.99)
  bless_sakura_tree:{ id: 'bless_sakura_tree',file: 'bless_sakura_tree.jpg',icon: '🏮', seal: '如愿', name: '桃花许愿树', blessing: '平安喜乐·所求皆如愿以偿🏮', color: '#FDA4AF', c1: 'crimson', c2: 'gold',    sizeFrac: 0.94, wobble: 0.016, minScore: 95 },
  bless_whale:      { id: 'bless_whale',      file: 'bless_whale.jpg',      icon: '🐋', seal: '宏图', name: '星海巨鲸',   blessing: '巨鲸游星海·前程似锦展宏图🐋', color: '#38BDF8', c1: 'cyan',    c2: 'gold',    sizeFrac: 0.96, wobble: 0.018, minScore: 95 },
  bless_unicorn:    { id: 'bless_unicorn',    file: 'bless_unicorn.jpg',    icon: '🦄', seal: '胜意', name: '极光独角兽', blessing: '星光护佑·万事胜意一路生花🦄', color: '#E879F9', c1: 'violet',  c2: 'gold',    sizeFrac: 0.96, wobble: 0.020, minScore: 95 },
  phoenix:          { id: 'phoenix',          file: 'phoenix_light.jpg',    icon: '🔥', seal: '大吉', name: '涅槃金凰',   blessing: '神凰展翅·步步高升大吉大利🔥', color: '#FBBF24', c1: 'gold',    c2: 'amber',   sizeFrac: 1.02, wobble: 0.022, minScore: 95 },
  // Tier 9 (99~100.00)
  dragon:           { id: 'dragon',           file: 'dragon_light.jpg',     icon: '👑', seal: '封神', name: '苍穹盘龙',   blessing: '苍穹盘龙赐大吉·今年稳稳封神👑', color: '#FEF08A', c1: 'cyan',    c2: 'gold',    sizeFrac: 0.98, wobble: 0.018, minScore: 99 },
};
const GALLERY_LIST = Object.values(SCULPTURE_CATALOG);
const TOTAL_GALLERY = GALLERY_LIST.length;

// 10 Fine-Grained Precision Tiers!
const TIERS = [
  { min: 0,  id: 0, name: '社死祝福', color: '#67E8F9', icon: '😅', pool: ['meme_sweat'] },
  { min: 20, id: 1, name: '摸鱼祝福', color: '#F9A8D4', icon: '😭', pool: ['meme_thumb_cat', 'meme_doge'] },
  { min: 35, id: 2, name: '减压祝福', color: '#34D399', icon: '🤪', pool: ['meme_marmot', 'meme_cool_frog'] },
  { min: 50, id: 3, name: '快乐生活', color: '#86EFAC', icon: '🐼', pool: ['bless_eat_panda', 'bless_sleep_bear'] },
  { min: 65, id: 4, name: '打工自由', color: '#38BDF8', icon: '💻', pool: ['bless_no_ot', 'meme_cool_duck'] },
  { min: 75, id: 5, name: '元气桃花', color: '#F472B6', icon: '💘', pool: ['bless_cupid_cat', 'meme_buff_doge'] },
  { min: 85, id: 6, name: '财神锦鲤', color: '#FACC15', icon: '💰', pool: ['bless_rich_cat', 'bless_muyu', 'bless_koi'] },
  { min: 91, id: 7, name: '宇宙转运', color: '#C084FC', icon: '🔮', pool: ['meme_ufo_cow', 'bless_wizard_frog', 'bless_lucky_doge'] },
  { min: 95, id: 8, name: '盛世吉兆', color: '#FBBF24', icon: '🔥', pool: ['bless_whale', 'bless_unicorn', 'bless_sakura_tree', 'phoenix'] },
  { min: 99, id: 9, name: '封神大吉', color: '#FEF08A', icon: '👑', pool: ['dragon'] },
];

function getTier(score) {
  for (let i = TIERS.length - 1; i >= 0; i--) {
    if (score >= TIERS[i].min) return TIERS[i];
  }
  return TIERS[0];
}

function getBeatPct(score) {
  if (score >= 99.9) return '99.99%';
  if (score >= 99.0) return (99.0 + (score - 99.0) * 0.98).toFixed(2) + '%';
  if (score >= 95.0) return (94.0 + (score - 95.0) * 1.25).toFixed(1) + '%';
  if (score >= 91.0) return (88.0 + (score - 91.0) * 1.50).toFixed(1) + '%';
  if (score >= 85.0) return (78.0 + (score - 85.0) * 1.66).toFixed(1) + '%';
  if (score >= 75.0) return (62.0 + (score - 75.0) * 1.60).toFixed(1) + '%';
  if (score >= 65.0) return (46.0 + (score - 65.0) * 1.60).toFixed(1) + '%';
  if (score >= 50.0) return (28.0 + (score - 50.0) * 1.20).toFixed(1) + '%';
  if (score >= 20.0) return (8.0 + (score - 20.0) * 0.66).toFixed(1) + '%';
  return Math.max(1.2, score * 0.4).toFixed(1) + '%';
}

const PALETTE_DEFS = {
  white:   ['#FFFFFF', 'rgba(224,242,254,0.72)', 'rgba(186,230,253,0.18)', 'rgba(186,230,253,0)'],
  gold:    ['#FFFBEB', 'rgba(253,224,71,0.82)',  'rgba(217,119,6,0.28)',   'rgba(217,119,6,0)'],
  amber:   ['#FFF7ED', 'rgba(251,146,60,0.82)',  'rgba(194,65,12,0.26)',   'rgba(194,65,12,0)'],
  crimson: ['#FFF1F2', 'rgba(251,113,133,0.82)', 'rgba(190,18,60,0.26)',   'rgba(190,18,60,0)'],
  magenta: ['#FDF4FF', 'rgba(232,121,249,0.80)', 'rgba(162,28,175,0.26)',  'rgba(162,28,175,0)'],
  violet:  ['#F5F3FF', 'rgba(167,139,250,0.80)', 'rgba(109,40,217,0.26)',  'rgba(109,40,217,0)'],
  cyan:    ['#ECFEFF', 'rgba(34,211,238,0.84)',  'rgba(8,145,178,0.26)',   'rgba(8,145,178,0)'],
  emerald: ['#ECFDF5', 'rgba(52,211,153,0.82)',  'rgba(5,150,105,0.26)',   'rgba(5,150,105,0)'],
};

const COLOR_HEX = {
  white: '#FFFFFF', gold: '#FDE047', amber: '#FB923C', crimson: '#FB7185',
  magenta: '#F472B6', violet: '#C084FC', cyan: '#38BDF8', emerald: '#34D399',
};

let _glowSprites = null;
function getGlowSprites() {
  if (_glowSprites || typeof document === 'undefined') return _glowSprites;
  _glowSprites = {};
  for (const [key, [c0, c1, c2, c3]] of Object.entries(PALETTE_DEFS)) {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const gctx = c.getContext('2d');
    const g = gctx.createRadialGradient(32, 32, 0.5, 32, 32, 31);
    g.addColorStop(0.00, c0); g.addColorStop(0.11, c0);
    g.addColorStop(0.28, c1); g.addColorStop(0.60, c2); g.addColorStop(1.00, c3);
    gctx.fillStyle = g; gctx.fillRect(0, 0, 64, 64);
    _glowSprites[key] = c;
  }
  return _glowSprites;
}

export function createFireworksBloomCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio(
    ['needle_tick', 'center_chime', 'launch_whoosh', 'dud_pfft', 'boom_mid', 'boom_epic', 'boom_finale', 'crackle_rain', 'blessing_chime', 'miracle_chord', 'shutter_click'],
    './assets/'
  );
  const juice = createJuice();

  // Dreamy Seamless Makoto Shinkai Twilight Bay BGM (`harbor_bgm.mp3`) — softly tucked beneath real fireworks!
  let bgmEl = null;
  let bgmStarted = false;
  let bgmDuck = 0;
  let audioUnlockedOnce = false;
  if (typeof Audio !== 'undefined' && !isFeed) {
    bgmEl = new Audio('./assets/harbor_bgm.mp3');
    bgmEl.loop = true;
    bgmEl.volume = 0.22;
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!bgmEl) return;
        if (document.hidden) bgmEl.pause();
        else if (bgmStarted && !audio.isMuted()) bgmEl.play().catch(() => {});
      });
    }
  }
  function syncBgm(on) {
    if (!bgmEl || isFeed) return;
    if (on && !audio.isMuted()) {
      bgmStarted = true;
      if (bgmEl.paused) bgmEl.play().catch(() => {});
    } else {
      bgmEl.pause();
    }
  }

  const bgImg = typeof Image !== 'undefined' ? new Image() : null;
  if (bgImg) bgImg.src = './assets/harbor_night_bg.jpg';

  // Preload all 22 pure-black glowing blessing & abstract meme firework artworks!
  const sculptureImgs = {};
  if (typeof Image !== 'undefined') {
    for (const [id, meta] of Object.entries(SCULPTURE_CATALOG)) {
      const im = new Image();
      im.src = `./assets/${meta.file}`;
      sculptureImgs[id] = im;
    }
  }

  // Full-Retina Offscreen Peak-Moment Snapshot (`📸 定格祝福签`)
  const peakCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const peakCtx = peakCanvas ? peakCanvas.getContext('2d') : null;
  let peakCaptured = false;
  let peakCaptureTime = 0.90;
  let shutterFlash = 0;

  const BEST_KEY = 'fireworks_bloom_best_v4';
  const GALLERY_KEY = 'fireworks_meme_gallery_v2';
  let bestScore = 0;
  let playCount = 0;
  const unlockedSet = new Set();
  const lastPickedByTier = {};
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = parseFloat(localStorage.getItem(BEST_KEY) || '0');
      if (!Number.isNaN(saved) && saved > 0) bestScore = saved;
      const gRaw = JSON.parse(localStorage.getItem(GALLERY_KEY) || '[]');
      if (Array.isArray(gRaw)) gRaw.forEach((id) => { if (SCULPTURE_CATALOG[id]) unlockedSet.add(id); });
    }
  } catch (_) {}

  let t = 0;
  let phase = 'aim'; // 'aim' | 'launch' | 'bloom'
  let phaseT = 0;
  let posterMode = false;
  let galleryOpen = false;

  const MAX_ANG = 1.14;
  let swingPhase = -0.8;
  const swingSpeed = 2.08;
  let needleNorm = 0;
  let prevNeedleSign = 0;
  let centerFlash = 0;
  const needleTrail = [];

  let lockedNorm = 0;
  let curScore = 0;
  let curTier = TIERS[0];
  let curSculpture = SCULPTURE_CATALOG.meme_sweat;
  let isNewBest = false;
  let isNewUnlock = false;
  let gaugeAlpha = 1;
  let mortarRecoil = 0;
  let hitStop = 0;
  let screenFlash = 0;
  let anamorphicFlare = { alpha: 0, y: 260, color: '#FEF08A' };
  let skyGlow = { r: 253, g: 224, b: 71, alpha: 0 };
  let auroraAlpha = 0;
  let auroraHueShift = 0;
  let showDuration = 4.6;

  // Starfield + Floating Wishing Sky-Lanterns (`孔明灯`) + Ambient Shooting Stars!
  const stars = Array.from({ length: 68 }, (_, i) => ({
    x: (Math.sin(i * 91.7 + 1.3) * 0.5 + 0.5),
    y: 0.03 + (Math.sin(i * 37.1 + 4.9) * 0.5 + 0.5) * 0.57,
    r: 0.65 + (i % 4) * 0.42, ph: i * 1.7, sp: 1.4 + (i % 5) * 0.55,
    cross: i % 9 === 0,
  }));

  const lanterns = Array.from({ length: 11 }, (_, i) => ({
    x: 0.08 + ((i * 0.193 + 0.05) % 0.84),
    y: 0.14 + ((i * 0.137) % 0.52),
    vy: 0.0085 + (i % 4) * 0.0038,
    driftAmp: 0.012 + (i % 3) * 0.006,
    ph: i * 1.9,
    sc: 0.55 + (i % 4) * 0.22,
  }));

  const ambientMeteors = [];
  let nextAmbientMeteor = 1.4;

  const shells = [];
  const particles = [];
  const blessingEmbers = [];
  const smokes = [];
  const ripples = [];
  const shockwaves = [];
  const meteors = [];
  const sculptures = [];
  const MAX_PARTICLES = 1180;

  let feedCycleT = 0;
  let feedFired = false;

  function resetAim(preserveSky = false) {
    phase = 'aim';
    phaseT = 0;
    posterMode = false;
    peakCaptured = false;
    swingPhase = (Math.random() < 0.5 ? -1 : 1) * (0.75 + Math.random() * 0.65);
    needleNorm = Math.sin(swingPhase);
    prevNeedleSign = Math.sign(needleNorm);
    needleTrail.length = 0;
    gaugeAlpha = 1;
    isNewBest = false;
    if (!preserveSky) {
      shells.length = 0; particles.length = 0; blessingEmbers.length = 0;
      smokes.length = 0; ripples.length = 0; shockwaves.length = 0;
      meteors.length = 0; sculptures.length = 0;
      auroraAlpha = 0; skyGlow.alpha = 0; anamorphicFlare.alpha = 0;
    }
  }

  function pushParticle(p) {
    if (particles.length >= MAX_PARTICLES) particles.shift();
    particles.push(p);
  }

  function addSkyGlow(hexColor, intensity) {
    const map = {
      white: [248, 250, 252], gold: [253, 224, 71], amber: [251, 146, 60],
      crimson: [251, 113, 133], magenta: [244, 114, 182], violet: [192, 132, 252],
      cyan: [56, 189, 248], emerald: [52, 211, 153],
    };
    const [r, g, b] = map[hexColor] || [253, 224, 71];
    skyGlow.r = r; skyGlow.g = g; skyGlow.b = b;
    skyGlow.alpha = Math.min(0.54, Math.max(skyGlow.alpha, intensity));
  }

  function spawnBlessingEmbers(cx, cy, w, h, meta, count) {
    const isSakura = meta.id === 'bless_sakura_tree' || meta.id === 'bless_cupid_cat' || meta.id === 'bless_unicorn';
    const isGold = meta.id === 'bless_rich_cat' || meta.id === 'phoenix' || meta.id === 'dragon' || meta.id === 'bless_koi';
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 20 + Math.random() * Math.min(w * 0.42, 165);
      blessingEmbers.push({
        x: cx + Math.cos(a) * r,
        y: cy + Math.sin(a) * r * 0.72,
        vx: (Math.random() - 0.5) * 28,
        vy: 14 + Math.random() * 34,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 4.2,
        sz: 3.0 + Math.random() * 3.8,
        kind: isSakura ? 'petal' : (isGold ? 'gold_spark' : 'star'),
        color: i % 3 === 0 ? '#FFFFFF' : (isSakura ? '#FDA4AF' : (isGold ? '#FEF08A' : meta.color)),
        life: 2.2 + Math.random() * 1.4,
        maxLife: 3.6,
        ph: Math.random() * Math.PI * 2,
      });
    }
  }

  // Grand Tokyo-Bay Festival Firework Detonation Engine!
  function detonateShell(sh, w, h) {
    const cx = sh.x, cy = sh.y;
    const style = sh.style;
    const p1 = sh.c1 || 'gold', p2 = sh.c2 || 'white', p3 = sh.c3 || 'cyan';
    const scale = sh.scale || 1.0;

    if (style === 'dud') {
      if (!isFeed) audio.play('dud_pfft', 0.88, 0.96);
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 12 + Math.random() * 44;
        smokes.push({ x: cx + (Math.random() - 0.5) * 14, y: cy + (Math.random() - 0.5) * 10, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 24, r: 10 + Math.random() * 14, life: 1.0, decay: 0.55 });
      }
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI * 0.9 + Math.random() * Math.PI * 0.8;
        pushParticle({ x: cx, y: cy, vx: Math.cos(a) * 65, vy: Math.sin(a) * 65, drag: 0.96, grav: 240, size: 7, color: 'amber', life: 0.72, maxLife: 0.72, trail: [], maxTrail: 4, strobe: false, willow: false });
      }
      ripples.push({ x: cx + (Math.random() - 0.5) * 28, y: h * 0.77, r: 4, maxR: 46, alpha: 0.85, delay: 0.36 });
      return;
    }

    if (!isFeed) {
      const isDudMain = style === 'meme_sculpture' && curTier.id === 0;
      if (isDudMain) {
        audio.play('dud_pfft', 0.94, 0.98);
      } else if (style === 'meme_sculpture') {
        // Hero main bloom uses authentic field-recorded firework blasts scaled by tier!
        if (curTier.id >= 7) {
          audio.play('boom_finale', 1.0, 0.98 + Math.random() * 0.05);
        } else if (curTier.id >= 4) {
          audio.play('boom_epic', 0.98, 0.95 + Math.random() * 0.10);
        } else {
          audio.play('boom_mid', 0.95, 0.96 + Math.random() * 0.08);
        }
        bgmDuck = Math.max(bgmDuck, curTier.id >= 4 ? 1.0 : 0.72);
      } else {
        // Flanking satellite aerial shells pop with natural pitch/volume variation!
        audio.play('boom_mid', sh.epic ? 0.80 : 0.56, 0.88 + Math.random() * 0.26);
        bgmDuck = Math.max(bgmDuck, 0.55);
      }
    }
    juice.punch(sh.epic ? 7.8 : 3.4, 0, 1, 0);
    addSkyGlow(p1, sh.epic ? 0.48 : 0.28);

    if (sh.shockwave) {
      shockwaves.push({ x: cx, y: cy, r: 10, maxR: Math.max(w, h) * (sh.supernova ? 0.62 : 0.34), alpha: sh.supernova ? 0.80 : 0.55, color: COLOR_HEX[p2] || '#FFFFFF', lw: sh.supernova ? 4.2 : 2.6 });
    }

    if (style === 'peony' || style === 'double_peony') {
      const count = Math.round((style === 'double_peony' ? 76 : 56) * scale);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.09;
        const spd = (102 + Math.random() * 92) * scale;
        pushParticle({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, drag: 0.958, grav: 72, size: 9.0 + Math.random() * 4.2, color: i % 3 === 0 ? p2 : p1, life: 1.45 + Math.random() * 0.6, maxLife: 2.05, trail: [], maxTrail: 9, strobe: Math.random() < 0.32, willow: false, cross: i % 7 === 0 });
      }
      if (style === 'double_peony') {
        const innerN = Math.round(44 * scale);
        for (let i = 0; i < innerN; i++) {
          const a = (i / innerN) * Math.PI * 2;
          const spd = (56 + Math.random() * 30) * scale;
          pushParticle({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, drag: 0.955, grav: 56, size: 8.6, color: p3, life: 1.35, maxLife: 1.65, trail: [], maxTrail: 6, strobe: true, willow: false, cross: i % 5 === 0 });
        }
      }
    } else if (style === 'willow') {
      // Lush Golden Brocade Willow Curtain (`千丝金柳垂瀑`)!
      const count = Math.round(78 * scale);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
        const spd = (68 + Math.random() * 145) * scale;
        pushParticle({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd * 0.90 - 22, drag: 0.970, grav: 102, size: 8.8 + Math.random() * 3.6, color: i % 5 === 0 ? 'white' : p1, life: 2.25 + Math.random() * 0.9, maxLife: 3.15, trail: [], maxTrail: 15, strobe: i % 3 === 0, willow: true, cross: i % 8 === 0 });
      }
    } else if (style === 'saturn') {
      const tilt = sh.tilt ?? 0.32;
      const ringN = Math.round(56 * scale);
      for (let i = 0; i < ringN; i++) {
        const a = (i / ringN) * Math.PI * 2;
        const rx = Math.cos(a) * 155 * scale, ry = Math.sin(a) * 42 * scale;
        pushParticle({ x: cx, y: cy, vx: rx * Math.cos(tilt) - ry * Math.sin(tilt), vy: rx * Math.sin(tilt) + ry * Math.cos(tilt), drag: 0.956, grav: 28, size: 8.8, color: p2, life: 1.85 + Math.random() * 0.4, maxLife: 2.25, trail: [], maxTrail: 8, strobe: i % 2 === 0, willow: false, cross: i % 6 === 0 });
      }
      for (let i = 0; i < 32; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (26 + Math.random() * 68) * scale;
        pushParticle({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, drag: 0.95, grav: 46, size: 9.0, color: p1, life: 1.55, maxLife: 1.55, trail: [], maxTrail: 5, strobe: false, willow: false });
      }
    } else if (style === 'meme_sculpture') {
      // HERO PURE-LIGHT BLESSING & MEME SCULPTURE + RADIANT HALO + ANAMORPHIC FLARE!
      const meta = SCULPTURE_CATALOG[sh.sculptureId] || SCULPTURE_CATALOG.meme_sweat;
      const isDudMeme = meta.id === 'meme_sweat';
      sculptures.push({
        id: meta.id, meta, cx, cy, w, h, scale, age: 0,
        dur: sh.dur || (isDudMeme ? 3.4 : 5.0),
        sparkAcc: 0,
      });

      if (!isDudMeme) {
        anamorphicFlare = { alpha: curTier.id >= 7 ? 0.92 : 0.62, y: cy + h * 0.02, color: meta.color || '#FEF08A' };
        spawnBlessingEmbers(cx, cy, w, h, meta, curTier.id >= 7 ? 38 : 22);
      }

      if (isDudMeme) {
        for (let i = 0; i < 12; i++) {
          const a = Math.random() * Math.PI * 2;
          smokes.push({ x: cx + (Math.random() - 0.5) * 18, y: cy + 36, vx: Math.cos(a) * 28, vy: Math.sin(a) * 24 - 18, r: 9 + Math.random() * 10, life: 0.9, decay: 0.6 });
        }
        ripples.push({ x: cx + (Math.random() - 0.5) * 26, y: h * 0.77, r: 4, maxR: 48, alpha: 0.82, delay: 0.32 });
      }

      // Radiant Chrysanthemum Halo framing the sculpture!
      const ringCount = curTier.id >= 8 ? 88 : (isDudMeme ? 32 : 64);
      for (let i = 0; i < ringCount; i++) {
        const a = (i / ringCount) * Math.PI * 2;
        const spd = (128 + Math.random() * 88) * scale;
        pushParticle({
          x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd * 0.84,
          drag: 0.958, grav: 36, size: 8.2,
          color: i % 3 === 0 ? meta.c2 : (i % 2 === 0 ? meta.c1 : 'white'),
          life: 1.9 + Math.random() * 0.55, maxLife: 2.45, trail: [], maxTrail: 10,
          strobe: i % 2 === 0, willow: i % 4 === 0, cross: i % 6 === 0,
        });
      }
      // Majestic Meteor Shower on 85+ Blessing Bursts!
      if (curTier.id >= 6) {
        const cols = curTier.id >= 9 ? ['white', 'gold', 'cyan', 'magenta', 'emerald'] : [meta.c1, meta.c2, 'gold', 'white'];
        const mCount = curTier.id >= 9 ? 14 : (curTier.id >= 8 ? 9 : 5);
        for (let m = 0; m < mCount; m++) {
          meteors.push({
            x: w * (0.05 + Math.random() * 0.90), y: h * (0.02 + Math.random() * 0.22),
            vx: (Math.random() < 0.5 ? -1 : 1) * (88 + Math.random() * 115),
            vy: 145 + Math.random() * 130, life: 1.05 + Math.random() * 0.7,
            delay: 0.10 + Math.random() * 1.15, color: cols[m % cols.length],
          });
        }
      }
    } else if (style === 'lotus') {
      const petals = 12, n = Math.round(108 * scale);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const mod = 0.56 + 0.44 * Math.abs(Math.sin(a * (petals * 0.5)));
        const spd = 185 * scale * mod;
        pushParticle({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, drag: 0.964, grav: 50, size: 8.6 + mod * 2.8, color: mod > 0.88 ? 'white' : (i % 3 === 0 ? p2 : p1), life: 2.1 + Math.random() * 0.5, maxLife: 2.6, trail: [], maxTrail: 10, strobe: i % 3 === 0, willow: mod > 0.88, cross: i % 8 === 0 });
      }
    }
  }

  function pickSculptureForTier(tier, forceId = null) {
    if (forceId && SCULPTURE_CATALOG[forceId]) return SCULPTURE_CATALOG[forceId];
    const pool = tier.pool || ['meme_sweat'];
    if (pool.length === 1) return SCULPTURE_CATALOG[pool[0]];
    const uncollected = pool.filter((id) => !unlockedSet.has(id));
    if (uncollected.length > 0) {
      const chosen = uncollected[Math.floor(Math.random() * uncollected.length)];
      lastPickedByTier[tier.id] = chosen;
      return SCULPTURE_CATALOG[chosen];
    }
    const prev = lastPickedByTier[tier.id];
    const others = pool.filter((id) => id !== prev);
    const chosen = (others.length > 0 ? others : pool)[Math.floor(Math.random() * (others.length > 0 ? others.length : pool.length))];
    lastPickedByTier[tier.id] = chosen;
    return SCULPTURE_CATALOG[chosen];
  }

  function scheduleFireworkShow(score, w, h, scMeta) {
    shells.length = 0;
    sculptures.length = 0;
    const cx = w * 0.5, mortarY = h * 0.86;
    const tier = getTier(score);
    const tierFrac = clamp((score - tier.min) / Math.max(1, (TIERS[tier.id + 1]?.min ?? 100) - tier.min), 0, 1);

    const addShell = (delay, tx, ty, style, c1, c2, c3, scale = 1, extra = {}) => {
      const sxOff = extra.sxOff ?? ((Math.random() - 0.5) * 16);
      shells.push({
        delay, launched: false, x: cx + sxOff, y: mortarY - 24,
        sx: cx + sxOff, sy: mortarY - 24, tx, ty, t: 0,
        flightDur: extra.flightDur ?? (0.48 + Math.random() * 0.12),
        style, c1, c2, c3, scale, epic: !!extra.epic, shockwave: !!extra.shockwave,
        supernova: !!extra.supernova, tilt: extra.tilt,
        sculptureId: extra.sculptureId, dur: extra.dur, trail: [],
      });
    };

    const sid = scMeta.id;
    const c1 = scMeta.c1, c2 = scMeta.c2;

    if (tier.id === 0) {
      showDuration = 3.5; peakCaptureTime = 0.68;
      addShell(0, cx + lockedNorm * 20, h * 0.34, 'meme_sculpture', c1, c2, 'white', 0.94, { sculptureId: sid, dur: 3.5, flightDur: 0.44 });
    } else if (tier.id <= 2) {
      showDuration = 4.1; peakCaptureTime = 0.80;
      const sc = 0.96 + tierFrac * 0.06;
      addShell(0.00, cx, h * 0.32, 'meme_sculpture', c1, c2, 'white', sc, { sculptureId: sid, dur: 4.1, shockwave: true });
      addShell(0.20, cx - w * 0.34, h * 0.44, 'double_peony', c1, 'white', c2, 0.66, { sxOff: -28 });
      addShell(0.28, cx + w * 0.34, h * 0.44, 'double_peony', c2, 'white', c1, 0.66, { sxOff: 28 });
      addShell(0.75, cx - w * 0.28, h * 0.17, 'peony', 'gold', 'white', c1, 0.52);
      addShell(0.84, cx + w * 0.28, h * 0.17, 'peony', 'gold', 'white', c2, 0.52);
    } else if (tier.id <= 5) {
      showDuration = 4.6; peakCaptureTime = 0.86;
      const sc = 1.00 + tierFrac * 0.07;
      addShell(0.00, cx, h * 0.31, 'meme_sculpture', c1, c2, 'white', sc, { sculptureId: sid, dur: 4.6, epic: true, shockwave: true });
      addShell(0.18, cx - w * 0.35, h * 0.44, 'willow', c1, 'white', 'gold', sc * 0.74, { sxOff: -32 });
      addShell(0.26, cx + w * 0.35, h * 0.44, 'willow', c2, 'white', 'gold', sc * 0.74, { sxOff: 32 });
      addShell(0.68, cx - w * 0.30, h * 0.15, 'double_peony', c1, 'gold', 'white', sc * 0.64);
      addShell(0.78, cx + w * 0.30, h * 0.15, 'double_peony', c2, 'gold', 'white', sc * 0.64);
      addShell(1.18, cx,            h * 0.12, 'saturn', 'gold', c1, 'white', sc * 0.62, { tilt: 0.24 });
    } else if (tier.id <= 7) {
      // Tiers 6 (85~90 财神锦鲤) & 7 (91~94 宇宙转运) — GRAND BAY FESTIVAL SALVO!
      showDuration = 5.0; peakCaptureTime = 0.92;
      const sc = 1.03 + tierFrac * 0.08;
      addShell(0.00, cx,            h * 0.31, 'meme_sculpture', c1, c2, 'gold', sc, { sculptureId: sid, dur: 5.0, epic: true, shockwave: true, supernova: tier.id === 7 });
      addShell(0.16, cx - w * 0.36, h * 0.43, 'willow', 'gold', 'white', c1, sc * 0.84, { sxOff: -36 });
      addShell(0.24, cx + w * 0.36, h * 0.43, 'willow', 'gold', 'white', c2, sc * 0.84, { sxOff: 36 });
      addShell(0.58, cx - w * 0.30, h * 0.15, 'double_peony', c1, 'gold', 'white', sc * 0.72, { sxOff: -24 });
      addShell(0.68, cx + w * 0.30, h * 0.15, 'double_peony', c2, 'gold', 'white', sc * 0.72, { sxOff: 24 });
      addShell(1.10, cx - w * 0.20, h * 0.50, 'willow', c1, 'gold', 'white', sc * 0.68);
      addShell(1.20, cx + w * 0.20, h * 0.50, 'willow', c2, 'gold', 'white', sc * 0.68);
    } else if (tier.id === 8) {
      // Tier 8 (95~98.99 盛世吉兆) — TOKYO BAY GRAND SYMPHONY!
      showDuration = 5.4; peakCaptureTime = 0.94;
      const sc = 1.04 + tierFrac * 0.08;
      addShell(0.00, cx,            h * 0.30, 'meme_sculpture', c1, c2, 'gold', sc, { sculptureId: sid, dur: 5.3, epic: true, shockwave: true, supernova: true });
      addShell(0.15, cx - w * 0.37, h * 0.42, 'willow', 'gold', 'white', c1, sc * 0.90, { sxOff: -38 });
      addShell(0.23, cx + w * 0.37, h * 0.42, 'willow', c2, 'white', 'gold', sc * 0.90, { sxOff: 38 });
      addShell(0.54, cx - w * 0.31, h * 0.14, 'lotus', c1, 'gold', 'white', sc * 0.72, { sxOff: -24 });
      addShell(0.64, cx + w * 0.31, h * 0.14, 'lotus', c2, 'gold', 'white', sc * 0.72, { sxOff: 24 });
      addShell(1.06, cx - w * 0.25, h * 0.51, 'double_peony', 'gold', c1, 'white', sc * 0.72);
      addShell(1.16, cx + w * 0.25, h * 0.51, 'double_peony', 'gold', c2, 'white', sc * 0.72);
    } else {
      // Tier 9 (99~100.00 封神大吉: 苍穹盘龙) — ULTIMATE CELESTIAL FINALE!!
      showDuration = 5.9; peakCaptureTime = 0.98;
      const sc = 1.05 + tierFrac * 0.08;
      addShell(0.00, cx,            h * 0.32, 'meme_sculpture', 'cyan', 'gold', 'white', sc, { sculptureId: 'dragon', dur: 5.7, epic: true, shockwave: true, supernova: true, flightDur: 0.54 });
      addShell(0.16, cx - w * 0.38, h * 0.42, 'willow', 'gold', 'white', 'amber', sc * 0.94, { sxOff: -40 });
      addShell(0.24, cx + w * 0.38, h * 0.42, 'willow', 'cyan', 'white', 'emerald', sc * 0.94, { sxOff: 40 });
      addShell(0.56, cx - w * 0.30, h * 0.14, 'lotus', 'violet', 'gold', 'white', sc * 0.76);
      addShell(0.66, cx + w * 0.30, h * 0.14, 'lotus', 'magenta', 'gold', 'white', sc * 0.76);
      addShell(1.04, cx - w * 0.26, h * 0.50, 'willow', 'gold', 'white', 'cyan', sc * 0.74);
      addShell(1.14, cx + w * 0.26, h * 0.50, 'willow', 'gold', 'white', 'magenta', sc * 0.74);
      addShell(1.45, cx,            h * 0.11, 'saturn', 'gold', 'cyan', 'white', sc * 0.78, { tilt: -0.22 });
    }
  }

  let feedShowcaseIdx = 0;
  const FEED_REEL = [
    { score: 88.88, id: 'bless_rich_cat' },
    { score: 71.50, id: 'bless_no_ot' },
    { score: 97.60, id: 'bless_whale' },
    { score: 95.80, id: 'bless_sakura_tree' },
    { score: 99.88, id: 'dragon' },
  ];

  function fireShot(layout, overrideScore = null, forceSculptureId = null) {
    const w = layout ? layout.w : 390, h = layout ? layout.h : 844;
    if (typeof overrideScore === 'number') {
      curScore = clamp(Math.round(overrideScore * 100) / 100, 0, 100);
      const err = scoreToNormMag(curScore);
      lockedNorm = err * (Math.random() < 0.5 ? -1 : 1);
      needleNorm = lockedNorm;
    } else {
      lockedNorm = needleNorm;
      curScore = normToScore(lockedNorm);
    }

    curTier = getTier(curScore);
    curSculpture = pickSculptureForTier(curTier, forceSculptureId);
    phase = 'launch'; phaseT = 0; posterMode = false; galleryOpen = false; peakCaptured = false;
    mortarRecoil = 1.0; playCount++;

    isNewUnlock = false;
    if (!isFeed && !unlockedSet.has(curSculpture.id)) {
      unlockedSet.add(curSculpture.id);
      isNewUnlock = true;
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(GALLERY_KEY, JSON.stringify([...unlockedSet])); } catch (_) {}
    }

    isNewBest = false;
    if (!isFeed && curScore > bestScore) {
      bestScore = curScore;
      isNewBest = playCount > 1 || curScore >= 65;
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(BEST_KEY, String(bestScore)); } catch (_) {}
    }

    if (!isFeed) {
      audio.play('needle_tick', 0.65, 0.96 + (curScore / 100) * 0.24);
      if (curTier.id === 0) {
        audio.play('launch_whoosh', 0.56, 0.84);
      } else {
        audio.play('launch_whoosh', 0.94, 0.96 + (curScore / 100) * 0.12);
        // Staggered real flanking rocket whooshes on multi-shell salvos!
        if (curTier.id >= 3) {
          setTimeout(() => { if (phase !== 'aim') audio.play('launch_whoosh', 0.62, 1.08); }, 170);
        }
        if (curTier.id >= 7) {
          setTimeout(() => { if (phase !== 'aim') audio.play('launch_whoosh', 0.55, 0.94); }, 340);
        }
      }
      if (curTier.id >= 7) {
        hitStop = curTier.id === 9 ? 0.085 : 0.05;
        screenFlash = curTier.id === 9 ? 0.52 : (curTier.id === 8 ? 0.34 : 0.24);
        // Pure authentic cascading real firework crackle showers + subtle shimmer!
        setTimeout(() => { if (phase !== 'aim') audio.play('crackle_rain', 0.92, 1.0); }, 780);
        setTimeout(() => { if (phase !== 'aim') audio.play('crackle_rain', 0.68, 1.08); }, 1580);
        setTimeout(() => { if (phase !== 'aim') audio.play('blessing_chime', 0.20, 1.02); }, 1350);
      } else if (curTier.id >= 3) {
        setTimeout(() => { if (phase !== 'aim') audio.play('crackle_rain', 0.84, 1.02); }, 760);
      } else if (curTier.id >= 1) {
        setTimeout(() => { if (phase !== 'aim') audio.play('crackle_rain', 0.62, 1.06); }, 780);
      }
    }
    juice.punch(curTier.id >= 7 ? 7.5 : (curTier.id >= 3 ? 5.2 : 3.2), 0, 1, 0);
    scheduleFireworkShow(curScore, w, h, curSculpture);
  }

  function triggerTap(pt, layout) {
    audio.unlock();
    audioUnlockedOnce = true;
    if (!isFeed) syncBgm(true);

    if (galleryOpen) {
      galleryOpen = false;
      audio.play('needle_tick', 0.6, 1.05);
      return true;
    }
    if (posterMode) { posterMode = false; audio.play('needle_tick', 0.6, 1.1); return true; }
    // Check Top Gallery Pill (`📖 祝福图鉴 X/22 ▾`)
    if (!isFeed && pt && layout && layout.galleryBtn) {
      const gb = layout.galleryBtn;
      if (pt.x >= gb.x && pt.x <= gb.x + gb.w && pt.y >= gb.y && pt.y <= gb.y + gb.h) {
        galleryOpen = true;
        audio.play('needle_tick', 0.7, 1.22);
        return true;
      }
    }
    if (phase === 'aim') { fireShot(layout); return true; }
    if (phase === 'bloom' && phaseT >= 0.85) {
      if (pt && layout && layout.posterBtn) {
        const b = layout.posterBtn;
        if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
          posterMode = true;
          audio.play('shutter_click', 0.88, 1.0);
          return true;
        }
      }
      if (pt && layout && layout.retryBtn) {
        const b = layout.retryBtn;
        if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
          audio.play('needle_tick', 0.65, 1.12); resetAim(true); return true;
        }
      }
      if (phaseT >= 1.65) { audio.play('needle_tick', 0.65, 1.12); resetAim(true); return true; }
    }
    return false;
  }

  function update(dt, layout) {
    const step = Math.min(dt, 0.05);
    t += step; juice.update(step);
    if (hitStop > 0) { hitStop -= step; return; }
    if (screenFlash > 0) screenFlash = Math.max(0, screenFlash - step * 2.6);
    if (shutterFlash > 0) shutterFlash = Math.max(0, shutterFlash - step * 4.5);
    if (centerFlash > 0) centerFlash = Math.max(0, centerFlash - step * 4.2);
    if (mortarRecoil > 0) mortarRecoil = Math.max(0, mortarRecoil - step * 5.2);
    if (skyGlow.alpha > 0) skyGlow.alpha = Math.max(0, skyGlow.alpha - step * 0.36);
    if (anamorphicFlare.alpha > 0) anamorphicFlare.alpha = Math.max(0, anamorphicFlare.alpha - step * 0.72);

    // Smooth cinematic BGM ducking so genuine real fireworks booms dominate the mix!
    if (bgmDuck > 0) bgmDuck = Math.max(0, bgmDuck - step * 0.36);
    if (bgmEl && bgmStarted && !audio.isMuted()) {
      const targetVol = lerp(0.22, 0.05, bgmDuck);
      bgmEl.volume += (targetVol - bgmEl.volume) * Math.min(1, step * 5.5);
    }

    const w = layout ? layout.w : 390, h = layout ? layout.h : 844;

    // Advance drifting wishing sky-lanterns (`孔明灯`) & ambient shooting stars!
    for (const ln of lanterns) {
      ln.y -= ln.vy * step;
      if (ln.y < -0.06) {
        ln.y = 0.67 + Math.random() * 0.05;
        ln.x = 0.08 + Math.random() * 0.84;
      }
    }
    nextAmbientMeteor -= step;
    if (nextAmbientMeteor <= 0) {
      nextAmbientMeteor = 2.6 + Math.random() * 3.2;
      const fromLeft = Math.random() < 0.55;
      ambientMeteors.push({
        x: w * (fromLeft ? (0.08 + Math.random() * 0.38) : (0.54 + Math.random() * 0.38)),
        y: h * (0.04 + Math.random() * 0.20),
        vx: (fromLeft ? 1 : -1) * (210 + Math.random() * 140),
        vy: 95 + Math.random() * 85,
        life: 0.75, maxLife: 0.75,
      });
    }
    for (let i = ambientMeteors.length - 1; i >= 0; i--) {
      const am = ambientMeteors[i];
      am.life -= step;
      if (am.life <= 0) { ambientMeteors.splice(i, 1); continue; }
      am.x += am.vx * step; am.y += am.vy * step;
    }

    if (isFeed) {
      feedCycleT += step;
      if (phase === 'aim') {
        swingPhase += step * 2.05; needleNorm = Math.sin(swingPhase);
        needleTrail.push(needleNorm); if (needleTrail.length > 9) needleTrail.shift();
        if (!feedFired && feedCycleT > 0.75) {
          feedFired = true;
          const item = FEED_REEL[feedShowcaseIdx % FEED_REEL.length];
          feedShowcaseIdx++;
          fireShot(layout, item.score, item.id);
        }
      } else if (phase === 'bloom' && phaseT > 3.6) {
        feedCycleT = 0; feedFired = false; resetAim(true);
      }
    } else if (phase === 'aim' && !galleryOpen) {
      phaseT += step; swingPhase += step * swingSpeed; needleNorm = Math.sin(swingPhase);
      const curSign = Math.sign(needleNorm);
      if (curSign !== 0 && prevNeedleSign !== 0 && curSign !== prevNeedleSign) {
        centerFlash = 1.0;
        // Whisper-delicate crystalline chime when needle crosses 100 diamond!
        if (audioUnlockedOnce) audio.play('center_chime', 0.24, 1.0);
      }
      if (curSign !== 0) prevNeedleSign = curSign;
      needleTrail.push(needleNorm); if (needleTrail.length > 9) needleTrail.shift();
      gaugeAlpha = Math.min(1, gaugeAlpha + step * 4.5);
    }

    if (phase === 'launch' || phase === 'bloom') {
      phaseT += step; gaugeAlpha = Math.max(0, gaugeAlpha - step * 3.8);
      const targetAurora = curTier.id >= 9 ? 0.78 : (curTier.id === 8 ? 0.60 : (curTier.id >= 5 ? 0.42 : 0.16));
      if (phase === 'bloom' && phaseT < showDuration - 0.6) auroraAlpha += (targetAurora - auroraAlpha) * Math.min(1, step * 2.4);
      else auroraAlpha = Math.max(0, auroraAlpha - step * 0.45);
      auroraHueShift += step * 0.45;
    }

    for (let i = shells.length - 1; i >= 0; i--) {
      const sh = shells[i];
      if (sh.delay > 0) { sh.delay -= step; continue; }
      if (!sh.launched) { sh.launched = true; mortarRecoil = Math.max(mortarRecoil, 0.55); }
      sh.t += step;
      const u = clamp(sh.t / sh.flightDur, 0, 1);
      const easeU = 1 - Math.pow(1 - u, 2.15);
      const prevX = sh.x;
      sh.x = lerp(sh.sx, sh.tx, u) + Math.sin(u * Math.PI) * (sh.tx - sh.sx) * 0.08;
      sh.y = lerp(sh.sy, sh.ty, easeU);
      sh.trail.push({ x: sh.x, y: sh.y }); if (sh.trail.length > 8) sh.trail.shift();
      if (Math.random() < 0.85) {
        pushParticle({ x: sh.x + (Math.random() - 0.5) * 4, y: sh.y, vx: (sh.x - prevX) * -3 + (Math.random() - 0.5) * 28, vy: 28 + Math.random() * 48, drag: 0.94, grav: 90, size: 6.5, color: Math.random() < 0.3 ? 'white' : 'gold', life: 0.36, maxLife: 0.36, trail: [], maxTrail: 0, strobe: true, willow: false });
      }
      if (u >= 1) {
        if (phase === 'launch') { phase = 'bloom'; phaseT = 0; }
        detonateShell(sh, w, h); shells.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= step; if (p.life <= 0) { particles.splice(i, 1); continue; }
      if (p.maxTrail > 0) { p.trail.push({ x: p.x, y: p.y }); if (p.trail.length > p.maxTrail) p.trail.shift(); }
      const d = Math.pow(p.drag, step * 60);
      p.vx *= d; p.vy = p.vy * d + p.grav * step; p.x += p.vx * step; p.y += p.vy * step;
    }
    for (let i = blessingEmbers.length - 1; i >= 0; i--) {
      const b = blessingEmbers[i];
      b.life -= step;
      if (b.life <= 0) { blessingEmbers.splice(i, 1); continue; }
      b.x += (b.vx + Math.sin(t * 2.6 + b.ph) * 22) * step;
      b.y += b.vy * step;
      b.rot += b.vrot * step;
    }
    for (let i = smokes.length - 1; i >= 0; i--) {
      const s = smokes[i]; s.life -= step * s.decay;
      if (s.life <= 0) { smokes.splice(i, 1); continue; }
      s.x += s.vx * step; s.y += s.vy * step; s.r += step * 16;
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i]; if (rp.delay > 0) { rp.delay -= step; continue; }
      rp.r += step * 68; rp.alpha = Math.max(0, 1 - rp.r / rp.maxR);
      if (rp.r >= rp.maxR) ripples.splice(i, 1);
    }
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i]; sw.r += (sw.maxR - sw.r) * Math.min(1, step * 7.2) + step * 90;
      sw.alpha = Math.max(0, 1 - sw.r / sw.maxR); if (sw.r >= sw.maxR) shockwaves.splice(i, 1);
    }
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i]; if (m.delay > 0) { m.delay -= step; continue; }
      m.life -= step; if (m.life <= 0) { meteors.splice(i, 1); continue; }
      m.x += m.vx * step; m.y += m.vy * step;
      if (Math.random() < 0.78) {
        pushParticle({ x: m.x, y: m.y, vx: -m.vx * 0.12 + (Math.random() - 0.5) * 18, vy: -m.vy * 0.12, drag: 0.94, grav: 24, size: 7.2, color: m.color, life: 0.45, maxLife: 0.45, trail: [], maxTrail: 0, strobe: true, willow: false });
      }
    }

    // Advance pure-light sky sculptures and shed lush matching stardust sparks!
    for (let i = sculptures.length - 1; i >= 0; i--) {
      const sc = sculptures[i];
      sc.age += step;
      if (sc.age >= sc.dur) { sculptures.splice(i, 1); continue; }
      sc.sparkAcc += step;
      if (sc.sparkAcc >= 0.042 && sc.age < sc.dur - 0.85) {
        sc.sparkAcc = 0;
        const span = Math.min(sc.w * 0.44, sc.h * 0.24) * sc.scale;
        const a = Math.random() * Math.PI * 2;
        const r = (0.25 + Math.random() * 0.76) * span;
        const px = sc.cx + Math.cos(a) * r;
        const py = sc.cy + Math.sin(a) * r * 0.86;
        const col = Math.random() < 0.5 ? sc.meta.c1 : sc.meta.c2;
        pushParticle({
          x: px, y: py,
          vx: Math.cos(a) * 16 + (Math.random() - 0.5) * 18,
          vy: 16 + Math.random() * 34,
          drag: 0.96, grav: 38, size: 6.4, color: col,
          life: 0.96, maxLife: 0.96, trail: [], maxTrail: 5, strobe: true, willow: false, cross: Math.random() < 0.25,
        });
      }
    }
  }

  // CINEMA-GRADE SCREEN-BLENDED VOLUMETRIC FIREWORK MEME & MYTHIC SCULPTURES (All 10 Artworks!)
  // Pure pitch-black `#000000` background dissolves 100% seamlessly into the Makoto Shinkai twilight sky!
  function drawSkySculptures(ctx, sprites, alphaMul = 1.0) {
    for (const sc of sculptures) {
      const img = sculptureImgs[sc.id];
      if (!img || !img.complete || img.naturalWidth <= 0) continue;

      const uIn = clamp(sc.age / 0.52, 0, 1);
      const intro = 1 - Math.pow(1 - uIn, 3);
      const fadeOut = clamp((sc.dur - sc.age) / 1.15, 0, 1);
      const alpha = intro * fadeOut * alphaMul;
      if (alpha <= 0.01) continue;

      // Snappy comedic firework pop-in + living hover & expressive wobble
      const overshoot = 1 + Math.sin(uIn * Math.PI) * 0.06;
      const baseSize = Math.min(sc.w * sc.meta.sizeFrac, sc.h * 0.55);
      const sz = baseSize * sc.scale * (0.36 + intro * 0.64) * overshoot;
      const hoverY = Math.sin(sc.age * (sc.id === 'meme_marmot' ? 11.0 : 2.5)) * (sc.id === 'meme_marmot' ? 3.5 : 4.5);
      const tilt = Math.sin(sc.age * (sc.id === 'meme_marmot' ? 14.0 : 2.1)) * sc.meta.wobble;
      const shimmer = 0.92 + Math.sin(sc.age * 7.0) * 0.08;
      const drawY = sc.cy + sc.h * 0.032 + hoverY;

      ctx.save();
      ctx.translate(sc.cx, drawY);
      ctx.rotate(tilt);

      // 1. Primary `screen` composite: 100% invisible black void + vibrant sparkler meme art!
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = clamp(alpha * shimmer, 0, 1);
      ctx.drawImage(img, -sz * 0.5, -sz * 0.5, sz, sz);

      // 2. Subtle additive `lighter` bloom pass so incandescent sparks genuinely radiate in the night sky!
      if (alphaMul > 0.5) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp(alpha * 0.30 * shimmer, 0, 0.38);
        ctx.drawImage(img, -sz * 0.51, -sz * 0.51, sz * 1.02, sz * 1.02);
      }
      ctx.restore();
    }
  }

  function drawAurora(ctx, w, h, horizonY) {
    if (auroraAlpha <= 0.01) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const clouds = curTier.id >= 6
      ? [{ rx: 0.24, ry: 0.22, r: 0.56, rgb: [52, 211, 153], ph: 0 }, { rx: 0.52, ry: 0.30, r: 0.62, rgb: [192, 132, 252], ph: 1.9 }, { rx: 0.78, ry: 0.24, r: 0.54, rgb: [56, 189, 248], ph: 3.4 }, { rx: 0.50, ry: 0.42, r: 0.58, rgb: [253, 224, 71], ph: 4.8 }]
      : [{ rx: 0.30, ry: 0.26, r: 0.54, rgb: [52, 211, 153], ph: 0 }, { rx: 0.70, ry: 0.28, r: 0.54, rgb: [192, 132, 252], ph: 2.3 }];
    for (const c of clouds) {
      const cx = w * (c.rx + Math.sin(auroraHueShift + c.ph) * 0.08);
      const cy = horizonY * (c.ry + Math.cos(auroraHueShift * 0.8 + c.ph) * 0.05);
      const rad = w * c.r, a = auroraAlpha * 0.24;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1.45, 0.72);
      const g = ctx.createRadialGradient(0, 0, rad * 0.05, 0, 0, rad);
      g.addColorStop(0.00, `rgba(${c.rgb[0]},${c.rgb[1]},${c.rgb[2]},${a.toFixed(3)})`);
      g.addColorStop(0.45, `rgba(${c.rgb[0]},${c.rgb[1]},${c.rgb[2]},${(a * 0.42).toFixed(3)})`);
      g.addColorStop(1.00, `rgba(${c.rgb[0]},${c.rgb[1]},${c.rgb[2]},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawSkyLanterns(ctx, w, h, horizonY, alphaMul = 1.0) {
    ctx.save();
    for (const ln of lanterns) {
      const lx = (ln.x + Math.sin(t * 0.65 + ln.ph) * ln.driftAmp) * w;
      const ly = ln.y * h;
      if (ly > horizonY - 4 || ly < -16) continue;
      const flick = 0.86 + Math.sin(t * 5.2 + ln.ph * 2.1) * 0.14;
      const r = 4.2 * ln.sc;
      // Warm ambient lantern aura
      const auraR = r * 5.6;
      const g = ctx.createRadialGradient(lx, ly, r * 0.2, lx, ly, auraR);
      g.addColorStop(0.0, `rgba(255, 237, 179, ${(0.55 * flick * alphaMul).toFixed(3)})`);
      g.addColorStop(0.4, `rgba(251, 146, 60, ${(0.22 * flick * alphaMul).toFixed(3)})`);
      g.addColorStop(1.0, 'rgba(251, 146, 60, 0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(lx, ly, auraR, 0, Math.PI * 2); ctx.fill();
      // Tiny luminous paper lantern body
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(254, 215, 130, ${(0.92 * flick * alphaMul).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(lx, ly, r * 0.82, r * 1.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.90 * flick * alphaMul).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(lx, ly + r * 0.35, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWaterReflections(ctx, w, h, horizonY, pierTopY, sprites) {
    ctx.save();
    ctx.beginPath(); ctx.rect(0, horizonY, w, Math.max(20, pierTopY - horizonY)); ctx.clip();
    ctx.globalCompositeOperation = 'lighter';

    // 1. Living ambient bay-water moonlight & city-horizon liquid shimmer bands (always alive!)
    const waterH = Math.max(20, pierTopY - horizonY);
    for (let i = 0; i < 16; i++) {
      const frac = (i + 0.5) / 16;
      const ry = horizonY + frac * waterH;
      const wave = Math.sin(t * 2.1 + i * 1.35);
      const rx = w * (0.14 + ((i * 0.271) % 0.72)) + wave * 12;
      const rw = (26 + (i % 4) * 18) * (0.7 + frac * 0.6);
      const a = (0.045 + (wave * 0.5 + 0.5) * 0.055) * (1 - frac * 0.35);
      ctx.fillStyle = i % 3 === 0
        ? `rgba(254, 240, 138, ${a.toFixed(3)})`
        : `rgba(186, 230, 253, ${a.toFixed(3)})`;
      ctx.fillRect(rx - rw * 0.5, ry, rw, 1.8);
    }

    // Soft reflections of rising golden wishing sky-lanterns in the bay water!
    for (const ln of lanterns) {
      const lx = (ln.x + Math.sin(t * 0.65 + ln.ph) * ln.driftAmp) * w;
      const ly = ln.y * h;
      if (ly >= horizonY) continue;
      const ry = horizonY + (horizonY - ly) * 0.24;
      if (ry > pierTopY) continue;
      const a = 0.20 * (1 - clamp((ry - horizonY) / waterH, 0, 1));
      const rw = 10 * ln.sc + Math.sin(t * 4 + ln.ph) * 2.5;
      ctx.fillStyle = `rgba(253, 186, 116, ${a.toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(lx + Math.sin(t * 5 + ln.ph) * 3, ry, rw, 2.0, 0, 0, Math.PI * 2); ctx.fill();
    }

    // 2. Wide luminous firework bay-water reflection column!
    const waterWashA = Math.max(skyGlow.alpha * 0.62, auroraAlpha * 0.36);
    if (waterWashA > 0.01) {
      const wg = ctx.createLinearGradient(0, horizonY, 0, pierTopY);
      wg.addColorStop(0.00, 'rgba(0,0,0,0)');
      wg.addColorStop(0.18, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},${(waterWashA * 0.85).toFixed(3)})`);
      wg.addColorStop(0.70, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},${(waterWashA * 0.36).toFixed(3)})`);
      wg.addColorStop(1.00, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},0)`);
      ctx.fillStyle = wg; ctx.fillRect(0, horizonY, w, waterH);
    }

    // 3. Mirrored glowing sculpture reflection shimmering across bay ripples!
    if (sculptures.length > 0) {
      ctx.save();
      ctx.translate(Math.sin(t * 4.2) * 4.5, horizonY);
      ctx.scale(1, -0.26);
      ctx.translate(0, -horizonY);
      drawSkySculptures(ctx, sprites, 0.42);
      ctx.restore();
    }

    // 4. Sparkling particle reflections!
    const stride = particles.length > 420 ? 3 : 2;
    for (let i = 0; i < particles.length; i += stride) {
      const p = particles[i]; if (p.y >= horizonY) continue;
      const ry = horizonY + (horizonY - p.y) * 0.25; if (ry > pierTopY + 6) continue;
      const edgeFade = clamp((ry - horizonY) / 18, 0, 1);
      const a = clamp(p.life / p.maxLife, 0, 1) * 0.42 * edgeFade;
      const rippleDx = Math.sin(t * 7.5 + ry * 0.22 + i) * (5 + (ry - horizonY) * 0.06);
      const sp = sprites && sprites[p.color];
      if (sp) {
        ctx.globalAlpha = a;
        const rw = p.size * 2.5, rh = Math.max(3, p.size * 0.46);
        ctx.drawImage(sp, p.x + rippleDx - rw * 0.5, ry - rh * 0.5, rw, rh);
      }
    }
    ctx.restore();
  }

  // Exquisite Ornate Golden-Lacquer Festival Launcher (`鎏金祈福礼炮台`) + Twin Pier Lanterns!
  function drawMortarCannon(ctx, cx, mortarY) {
    const rec = mortarRecoil * 10;
    const liveScore = phase === 'aim' ? normToScore(needleNorm) : 0;
    const prox = phase === 'aim' ? clamp((liveScore - 80) / 20, 0, 1) : 0;

    ctx.save();
    // 1. Twin warm festival paper lanterns flanking the wooden pier!
    for (const side of [-1, 1]) {
      const lx = cx + side * 52, ly = mortarY - 4;
      const flick = 0.88 + Math.sin(t * 6.0 + side * 2) * 0.12;
      // Warm lantern glow pool on wooden dock planks
      const pool = ctx.createRadialGradient(lx, ly + 10, 2, lx, ly + 10, 32);
      pool.addColorStop(0, `rgba(251, 146, 60, ${(0.42 * flick).toFixed(3)})`);
      pool.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = pool; ctx.beginPath(); ctx.ellipse(lx, ly + 10, 32, 11, 0, 0, Math.PI * 2); ctx.fill();

      // Tiny dark timber stand + glowing vermilion-gold lantern
      ctx.fillStyle = '#1E1B2E';
      ctx.fillRect(lx - 6, ly + 6, 12, 5);
      const lg = ctx.createRadialGradient(lx, ly - 4, 1, lx, ly - 4, 11);
      lg.addColorStop(0, '#FFFBEB');
      lg.addColorStop(0.5, '#F59E0B');
      lg.addColorStop(1, '#B91C1C');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.ellipse(lx, ly - 4, 7.5, 9.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(lx - 4.5, ly - 14.5, 9, 2.2);
      ctx.fillRect(lx - 4.5, ly + 4.5, 9, 2.2);
    }

    // 2. Central Golden-Lacquer Imperial Mortar Tube
    ctx.translate(cx, mortarY + rec);
    if (prox > 0.05) {
      // Rising golden energy aura when aiming near 95~100!
      const aura = ctx.createRadialGradient(0, -24, 4, 0, -24, 34 + prox * 24);
      aura.addColorStop(0, `rgba(254, 240, 138, ${(0.48 * prox).toFixed(3)})`);
      aura.addColorStop(0.5, `rgba(250, 204, 21, ${(0.20 * prox).toFixed(3)})`);
      aura.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(0, -24, 34 + prox * 24, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
    ctx.beginPath(); ctx.ellipse(0, 11, 30, 8.5, 0, 0, Math.PI * 2); ctx.fill();

    // Sculpted vermilion-obsidian lacquer barrel
    const tg = ctx.createLinearGradient(-16, -46, 16, 6);
    tg.addColorStop(0.00, '#450A0A');
    tg.addColorStop(0.26, '#991B1B');
    tg.addColorStop(0.48, '#DC2626');
    tg.addColorStop(0.72, '#7F1D1D');
    tg.addColorStop(1.00, '#1E1B2E');
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.moveTo(-12.5, -45); ctx.lineTo(12.5, -45); ctx.lineTo(17.5, 6); ctx.lineTo(-17.5, 6); ctx.closePath(); ctx.fill();

    // Champagne-gold embossed festival bands
    const bg = ctx.createLinearGradient(-19, 0, 19, 0);
    bg.addColorStop(0.0, '#78350F'); bg.addColorStop(0.32, '#FDE047'); bg.addColorStop(0.55, '#FEF9C3'); bg.addColorStop(0.82, '#D97706'); bg.addColorStop(1.0, '#78350F');
    ctx.fillStyle = bg;
    roundRectPath(ctx, -14.5, -47, 29, 6.5, 3); ctx.fill();
    roundRectPath(ctx, -16, -24, 32, 5.2, 2); ctx.fill();
    roundRectPath(ctx, -20.5, 1, 41, 8.5, 4); ctx.fill();

    // Central luminous golden blessing medallion on barrel
    ctx.save();
    ctx.translate(0, -11.5);
    ctx.rotate(Math.PI * 0.25);
    ctx.fillStyle = prox > 0.35 ? '#FEF08A' : '#F59E0B';
    ctx.strokeStyle = '#FFFBEB'; ctx.lineWidth = 1.1;
    ctx.fillRect(-5.2, -5.2, 10.4, 10.4);
    ctx.strokeRect(-5.2, -5.2, 10.4, 10.4);
    ctx.restore();

    // Live crackling fuse spark glinting right at the muzzle!
    if (phase === 'aim') {
      const spR = 3.5 + Math.sin(t * 28) * 1.4 + prox * 3.2;
      const sg = ctx.createRadialGradient(0, -49, 0.5, 0, -49, spR * 2.8);
      sg.addColorStop(0, '#FFFFFF'); sg.addColorStop(0.45, '#FDE047'); sg.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, -49, spR * 2.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Champagne-gold filigree glass frame helper for Result Card & Blessing Poster!
  function drawFiligreeCard(ctx, x, y, w, h, r, accentCol) {
    ctx.save();
    const bg = ctx.createLinearGradient(x, y, x, y + h);
    bg.addColorStop(0, 'rgba(13, 20, 42, 0.88)');
    bg.addColorStop(1, 'rgba(6, 10, 24, 0.92)');
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fillStyle = bg; ctx.fill();
    ctx.strokeStyle = accentCol; ctx.lineWidth = 1.75; ctx.stroke();

    // Inner champagne-gold filigree hairline frame
    roundRectPath(ctx, x + 3.5, y + 3.5, w - 7, h - 7, Math.max(8, r - 3));
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.26)'; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.restore();
  }

  // Traditional Cinnabar Red Festival Blessing Seal (`「暴富」/「封神」/「上岸」`)!
  function drawBlessingSeal(ctx, cx, cy, text, scale = 1.0) {
    if (!text) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.14);
    ctx.scale(scale, scale);
    const sz = 28;
    roundRectPath(ctx, -sz * 0.5, -sz * 0.5, sz, sz, 5);
    ctx.fillStyle = 'rgba(185, 28, 28, 0.92)'; ctx.fill();
    ctx.strokeStyle = '#FECACA'; ctx.lineWidth = 1.4; ctx.stroke();
    roundRectPath(ctx, -sz * 0.5 + 2.5, -sz * 0.5 + 2.5, sz - 5, sz - 5, 3);
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)'; ctx.lineWidth = 0.8; ctx.stroke();
    fillFittedText(ctx, text, 0, 0.5, sz - 6, 11.2, { weight: 900, color: '#FEF9C3' });
    ctx.restore();
  }

  function drawPendulumGauge(ctx, w, h, safe) {
    if (gaugeAlpha <= 0.01) return;
    const cx = w * 0.5, pivotY = safe.bottom - 14, arcR = Math.min(138, w * 0.362);
    const liveScore = normToScore(needleNorm);
    const liveTier = getTier(liveScore);
    ctx.save(); ctx.globalAlpha = gaugeAlpha;

    // 1. Sleek frosted astrolabe dial chassis
    ctx.fillStyle = 'rgba(7, 11, 24, 0.68)';
    ctx.beginPath();
    ctx.arc(cx, pivotY, arcR + 28, -Math.PI * 0.5 - MAX_ANG - 0.09, -Math.PI * 0.5 + MAX_ANG + 0.09);
    ctx.arc(cx, pivotY, arcR - 24, -Math.PI * 0.5 + MAX_ANG + 0.09, -Math.PI * 0.5 - MAX_ANG - 0.09, true);
    ctx.closePath(); ctx.fill();

    // Subtle concentric golden bezel hairlines
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.32)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(cx, pivotY, arcR + 28, -Math.PI * 0.5 - MAX_ANG - 0.09, -Math.PI * 0.5 + MAX_ANG + 0.09); ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)'; ctx.lineWidth = 1.0;
    ctx.beginPath(); ctx.arc(cx, pivotY, arcR - 24, -Math.PI * 0.5 - MAX_ANG - 0.09, -Math.PI * 0.5 + MAX_ANG + 0.09); ctx.stroke();

    // 2. Smooth 80-segment tier-colored energy ribbon matching exact 10-tier score curve
    const segs = 80;
    for (let i = 0; i < segs; i++) {
      const f0 = (i / segs) * 2 - 1, f1 = ((i + 1) / segs) * 2 - 1;
      const midScore = normToScore((f0 + f1) * 0.5);
      const a0 = -Math.PI * 0.5 + f0 * MAX_ANG, a1 = -Math.PI * 0.5 + f1 * MAX_ANG;
      const tier = getTier(midScore);
      const lw = midScore >= 99 ? 16.5 : (midScore >= 95 ? 14.5 : (midScore >= 85 ? 12.5 : (midScore >= 65 ? 10.5 : 8.5)));
      ctx.strokeStyle = midScore >= 99 ? '#FFFFFF' : tier.color;
      ctx.globalAlpha = gaugeAlpha * (midScore >= 85 ? 0.92 : 0.68);
      ctx.lineWidth = lw; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.arc(cx, pivotY, arcR, a0, a1 + 0.006); ctx.stroke();
    }
    ctx.globalAlpha = gaugeAlpha;

    // 3. Ultra-fine 60-step horological micro hairline ticks across full sweep!
    const minorSteps = 60;
    for (let i = 0; i <= minorSteps; i++) {
      const f = (i / minorSteps) * 2 - 1;
      const ang = -Math.PI * 0.5 + f * MAX_ANG;
      const isFifth = (i % 5 === 0);
      const innerR = isFifth ? arcR - 13.5 : arcR - 9.5;
      const outerR = isFifth ? arcR + 11.5 : arcR + 8.5;
      ctx.strokeStyle = isFifth ? 'rgba(248, 250, 252, 0.55)' : 'rgba(203, 213, 225, 0.28)';
      ctx.lineWidth = isFifth ? 1.15 : 0.75;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * innerR, pivotY + Math.sin(ang) * innerR);
      ctx.lineTo(cx + Math.cos(ang) * outerR, pivotY + Math.sin(ang) * outerR);
      ctx.stroke();
    }

    // 4. Precision Major Benchmark Ticks aligned mathematically to exact score tiers!
    const majorMarks = [0, 20, 35, 50, 65, 75, 85, 91, 95, 99, 100];
    for (const sc of majorMarks) {
      const mag = sc === 100 ? 0 : scoreToNormMag(sc);
      const signs = sc === 100 ? [0] : [-1, 1];
      const tierCol = sc >= 99 ? '#FFFFFF' : (sc >= 95 ? '#FEF08A' : (sc >= 85 ? '#FACC15' : '#E2E8F0'));
      const inR = sc >= 95 ? arcR - 17.5 : (sc >= 85 ? arcR - 15.5 : arcR - 13.5);
      const outR = sc >= 95 ? arcR + 15.5 : (sc >= 85 ? arcR + 13.5 : arcR + 11.5);
      ctx.strokeStyle = tierCol;
      ctx.lineWidth = sc >= 99 ? 2.4 : (sc >= 95 ? 1.9 : (sc >= 85 ? 1.55 : 1.25));
      for (const sgn of signs) {
        const ang = -Math.PI * 0.5 + sgn * mag * MAX_ANG;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * inR, pivotY + Math.sin(ang) * inR);
        ctx.lineTo(cx + Math.cos(ang) * outR, pivotY + Math.sin(ang) * outR);
        ctx.stroke();
      }
    }

    // 5. Crisp Numeric Outer Rim Labels (`0, 50, 75, 90, 💎, 90, 75, 50, 0`)
    const labelScores = [0, 50, 75, 90];
    ctx.font = '800 9.5px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const sc of labelScores) {
      const mag = scoreToNormMag(sc);
      const col = sc >= 90 ? '#FEF08A' : (sc >= 75 ? '#BAE6FD' : '#CBD5E1');
      for (const sgn of [-1, 1]) {
        const ang = -Math.PI * 0.5 + sgn * mag * MAX_ANG;
        const lx = cx + Math.cos(ang) * (arcR + 20.5);
        const ly = pivotY + Math.sin(ang) * (arcR + 20.5);
        ctx.fillStyle = col;
        ctx.fillText(String(sc), lx, ly);
      }
    }

    // Center 100 Golden Precision Crown Diamond
    const pulse = 1 + Math.sin(t * 7.5) * 0.12 + centerFlash * 0.45;
    ctx.save(); ctx.translate(cx, pivotY - arcR - 21); ctx.scale(pulse, pulse);
    const dg = ctx.createRadialGradient(0, 0, 1, 0, 0, 16);
    dg.addColorStop(0, '#FFFFFF'); dg.addColorStop(0.4, 'rgba(254,240,138,0.88)'); dg.addColorStop(1, 'rgba(254,240,138,0)');
    ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FEF08A'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(-5.5, -1); ctx.lineTo(0, -8); ctx.lineTo(5.5, -1); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();

    // 6. Luminous Motion-Blurred Needle + Precision Needle Pointer
    for (let i = 0; i < needleTrail.length - 1; i++) {
      const f = (i + 1) / needleTrail.length, ta = -Math.PI * 0.5 + needleTrail[i] * MAX_ANG;
      ctx.strokeStyle = `rgba(254, 240, 138, ${(f * 0.34).toFixed(3)})`; ctx.lineWidth = 1.6 + f * 2.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ta) * (arcR - 22), pivotY + Math.sin(ta) * (arcR - 22));
      ctx.lineTo(cx + Math.cos(ta) * (arcR + 13), pivotY + Math.sin(ta) * (arcR + 13)); ctx.stroke();
    }

    const nAng = -Math.PI * 0.5 + needleNorm * MAX_ANG, nearCenter = liveScore >= 95;
    ctx.save();
    ctx.strokeStyle = nearCenter ? '#FEF08A' : 'rgba(255, 255, 255, 0.96)';
    ctx.shadowColor = nearCenter ? '#FACC15' : liveTier.color; ctx.shadowBlur = nearCenter ? 22 : 12;
    ctx.lineWidth = nearCenter ? 3.8 : 2.8; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(nAng) * (arcR - 27), pivotY + Math.sin(nAng) * (arcR - 27));
    ctx.lineTo(cx + Math.cos(nAng) * (arcR + 14), pivotY + Math.sin(nAng) * (arcR + 14)); ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(cx + Math.cos(nAng) * arcR, pivotY + Math.sin(nAng) * arcR, nearCenter ? 5.6 : 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 7. Real-Time 0.01 Precision Digital Score Ticker right above dial crown (Detail mode!)
    if (!isFeed) {
      const pillW = 172, pillH = 26;
      const pillX = cx - pillW * 0.5, pillY = pivotY - arcR - 62;
      roundRectPath(ctx, pillX, pillY, pillW, pillH, 13);
      ctx.fillStyle = 'rgba(7, 11, 24, 0.80)'; ctx.fill();
      ctx.strokeStyle = liveTier.color; ctx.lineWidth = 1.4; ctx.stroke();
      fillFittedText(ctx, `${liveScore.toFixed(2)}分 · ${liveTier.icon} ${liveTier.name}`, cx, pillY + 13.5, pillW - 14, 12, {
        weight: 900, color: liveTier.color,
      });

      const cueA = 0.70 + Math.sin(t * 4.5) * 0.25;
      ctx.save(); ctx.globalAlpha = gaugeAlpha * cueA;
      fillFittedText(ctx, '点停细刻度 · 炸出22款抽象祝福与神迹', cx, pivotY - 4, w - 30, 12.2, {
        weight: 800, color: '#FEF3C7', strokeColor: 'rgba(7,11,24,0.88)', strokeWidth: 3,
      });
      ctx.restore();
    }
    ctx.restore();
  }

  function drawGalleryModal(ctx, w, h, safe) {
    const cx = w * 0.5;
    ctx.save();
    ctx.fillStyle = 'rgba(4, 8, 20, 0.86)';
    ctx.fillRect(0, 0, w, h);

    const mw = Math.min(362, w - 20);
    const mh = Math.min(safe.bottom - safe.top - 14, 622);
    const mx = cx - mw * 0.5;
    const my = safe.top + (safe.bottom - safe.top - mh) * 0.5;

    drawFiligreeCard(ctx, mx, my, mw, mh, 22, 'rgba(253, 224, 71, 0.62)');

    // Header
    fillFittedText(ctx, `✨ 抽象祝福烟花图鉴 (${unlockedSet.size}/${TOTAL_GALLERY})`, cx - 10, my + 24, mw - 64, 15.5, {
      weight: 900, color: '#FEF08A',
    });
    fillFittedText(ctx, '✕', mx + mw - 22, my + 24, 24, 16, { weight: 800, color: '#94A3B8' });

    // 4-Column × 6-Row Collectible Grid for all 22 artworks!
    const cols = 4, rows = Math.ceil(GALLERY_LIST.length / cols);
    const padX = 11, gapX = 6, gapY = 6;
    const gridTop = my + 44;
    const gridH = mh - 76;
    const cellW = (mw - padX * 2 - gapX * (cols - 1)) / cols;
    const cellH = (gridH - gapY * (rows - 1)) / rows;

    for (let i = 0; i < GALLERY_LIST.length; i++) {
      const item = GALLERY_LIST[i];
      const col = i % cols, row = Math.floor(i / cols);
      const x = mx + padX + col * (cellW + gapX);
      const y = gridTop + row * (cellH + gapY);
      const unlocked = unlockedSet.has(item.id);

      roundRectPath(ctx, x, y, cellW, cellH, 10);
      ctx.fillStyle = unlocked ? '#050918' : 'rgba(30, 41, 59, 0.48)';
      ctx.fill();
      ctx.strokeStyle = unlocked ? item.color : 'rgba(148, 163, 184, 0.24)';
      ctx.lineWidth = unlocked ? 1.4 : 1.0;
      ctx.stroke();

      if (unlocked) {
        const im = sculptureImgs[item.id];
        if (im && im.complete && im.naturalWidth > 0) {
          const thumbSz = Math.min(cellW - 10, cellH - 22);
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.drawImage(im, x + (cellW - thumbSz) * 0.5, y + 3, thumbSz, thumbSz);
          ctx.restore();
        }
        fillFittedText(ctx, item.name, x + cellW * 0.5, y + cellH - 10, cellW - 6, 9.8, {
          weight: 800, color: '#FFFFFF',
        });
      } else {
        fillFittedText(ctx, '?', x + cellW * 0.5, y + cellH * 0.36, cellW - 10, 20, {
          weight: 900, color: 'rgba(148, 163, 184, 0.45)',
        });
        fillFittedText(ctx, `${item.minScore}+分`, x + cellW * 0.5, y + cellH - 13, cellW - 8, 9.8, {
          weight: 800, color: '#94A3B8',
        });
      }
    }

    // Footer
    fillFittedText(ctx, '精准停在不同刻度解锁全部22款祝福 · 轻触任意处关闭', cx, my + mh - 15, mw - 20, 10.5, {
      weight: 700, color: '#CBD5E1',
    });
    ctx.restore();
  }

  function drawPureScene(ctx, w, h, safe, sprites) {
    const cx = w * 0.5, horizonY = h * 0.715, pierTopY = h * 0.855, mortarY = safe.bottom - 52;
    ctx.save(); juice.applyShake(ctx, w, h);

    ctx.fillStyle = '#060B1E'; ctx.fillRect(0, 0, w, h);
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const s = Math.max(w / bgImg.naturalWidth, h / bgImg.naturalHeight);
      const dw = bgImg.naturalWidth * s, dh = bgImg.naturalHeight * s;
      ctx.drawImage(bgImg, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
    }

    // Twinkling starfield + 4-point cross-sparkle stars!
    for (const st of stars) {
      const a = 0.25 + (Math.sin(t * st.sp + st.ph) * 0.5 + 0.5) * 0.72;
      const sx = st.x * w, sy = st.y * h;
      ctx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(sx, sy, st.r, 0, Math.PI * 2); ctx.fill();
      if (st.cross && a > 0.65) {
        const cr = st.r * 3.4;
        ctx.strokeStyle = `rgba(224, 242, 254, ${(a * 0.65).toFixed(3)})`;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(sx - cr, sy); ctx.lineTo(sx + cr, sy);
        ctx.moveTo(sx, sy - cr); ctx.lineTo(sx, sy + cr);
        ctx.stroke();
      }
    }

    // Ambient twilight shooting stars!
    for (const am of ambientMeteors) {
      const frac = clamp(am.life / am.maxLife, 0, 1);
      const a = Math.sin(frac * Math.PI) * 0.85;
      const grad = ctx.createLinearGradient(am.x, am.y, am.x - am.vx * 0.24, am.y - am.vy * 0.24);
      grad.addColorStop(0, `rgba(255, 255, 255, ${a.toFixed(3)})`);
      grad.addColorStop(0.4, `rgba(186, 230, 253, ${(a * 0.55).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.save(); ctx.strokeStyle = grad; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(am.x, am.y); ctx.lineTo(am.x - am.vx * 0.24, am.y - am.vy * 0.24); ctx.stroke();
      ctx.restore();
    }

    // Floating Golden Wishing Sky-Lanterns (`孔明灯`) drifting up over the twilight bay!
    drawSkyLanterns(ctx, w, h, horizonY, phase === 'bloom' ? 0.55 : 0.96);

    // Backlit volumetric twilight sky & cloud glow during firework bursts!
    if (skyGlow.alpha > 0.01) {
      const sg = ctx.createRadialGradient(cx, h * 0.28, 12, cx, h * 0.34, Math.max(w, h) * 0.72);
      sg.addColorStop(0, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},${(skyGlow.alpha * 0.68).toFixed(3)})`);
      sg.addColorStop(0.52, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},${(skyGlow.alpha * 0.24).toFixed(3)})`);
      sg.addColorStop(1, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},0)`);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = sg; ctx.fillRect(0, 0, w, horizonY + 24); ctx.restore();
    }

    drawAurora(ctx, w, h, horizonY);
    drawWaterReflections(ctx, w, h, horizonY, pierTopY, sprites);

    for (const rp of ripples) {
      if (rp.delay > 0) continue;
      ctx.strokeStyle = `rgba(226, 232, 240, ${(rp.alpha * 0.75).toFixed(3)})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
    }
    for (const s of smokes) {
      ctx.fillStyle = `rgba(148, 163, 184, ${(clamp(s.life, 0, 1) * 0.55).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }

    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const sw of shockwaves) {
      ctx.strokeStyle = sw.color; ctx.globalAlpha = sw.alpha * 0.76; ctx.lineWidth = sw.lw * sw.alpha + 1;
      ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
    }
    for (const sh of shells) {
      if (!sh.launched) continue;
      if (sh.trail.length > 1) {
        ctx.lineCap = 'round';
        for (let k = 1; k < sh.trail.length; k++) {
          const tf = k / (sh.trail.length - 1);
          ctx.strokeStyle = '#FEF08A'; ctx.globalAlpha = tf * 0.65; ctx.lineWidth = 1.0 + tf * 2.2;
          ctx.beginPath(); ctx.moveTo(sh.trail[k - 1].x, sh.trail[k - 1].y); ctx.lineTo(sh.trail[k].x, sh.trail[k].y); ctx.stroke();
        }
      }
      if (sprites && sprites.gold) { ctx.globalAlpha = 0.96; ctx.drawImage(sprites.gold, sh.x - 13, sh.y - 13, 26, 26); }
    }
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i], frac = clamp(p.life / p.maxLife, 0, 1);
      if (p.strobe && frac < 0.62 && Math.sin(t * 46 + i * 7.3) < -0.15) continue;
      if (p.trail.length > 1) {
        ctx.strokeStyle = COLOR_HEX[p.color] || '#FFFFFF'; ctx.lineCap = 'round';
        ctx.globalAlpha = frac * (p.willow ? 0.64 : 0.42); ctx.lineWidth = p.willow ? 1.85 : 1.25;
        ctx.beginPath(); ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (let k = 1; k < p.trail.length; k++) ctx.lineTo(p.trail[k].x, p.trail[k].y);
        ctx.stroke();
      }
      const sp = sprites && sprites[p.color], sz = p.size * (0.30 + frac * 0.46);
      if (sp) { ctx.globalAlpha = clamp(frac * 0.98, 0, 0.88); ctx.drawImage(sp, p.x - sz, p.y - sz, sz * 2, sz * 2); }
      // Incandescent 4-point star-cross sparkle on hero strobe sparks (`✦`)!
      if (p.cross && frac > 0.25) {
        const cr = sz * 1.15;
        ctx.strokeStyle = '#FFFFFF'; ctx.globalAlpha = frac * 0.72; ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(p.x - cr, p.y); ctx.lineTo(p.x + cr, p.y);
        ctx.moveTo(p.x, p.y - cr); ctx.lineTo(p.x, p.y + cr);
        ctx.stroke();
      }
    }
    for (const m of meteors) {
      if (m.delay > 0) continue;
      const sp = sprites && sprites[m.color];
      ctx.strokeStyle = COLOR_HEX[m.color] || '#FFFFFF'; ctx.globalAlpha = clamp(m.life, 0, 1) * 0.84; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x - m.vx * 0.16, m.y - m.vy * 0.16); ctx.stroke();
      if (sp) { ctx.globalAlpha = clamp(m.life, 0, 1); ctx.drawImage(sp, m.x - 12, m.y - 12, 24, 24); }
    }
    // Cinema Horizontal Anamorphic Lens Flare Streak on Grand Bursts!
    if (anamorphicFlare.alpha > 0.02) {
      const fa = anamorphicFlare.alpha;
      const fg = ctx.createLinearGradient(0, anamorphicFlare.y, w, anamorphicFlare.y);
      fg.addColorStop(0.00, 'rgba(255,255,255,0)');
      fg.addColorStop(0.28, anamorphicFlare.color);
      fg.addColorStop(0.50, '#FFFFFF');
      fg.addColorStop(0.72, anamorphicFlare.color);
      fg.addColorStop(1.00, 'rgba(255,255,255,0)');
      ctx.globalAlpha = fa * 0.42;
      ctx.fillStyle = fg;
      ctx.fillRect(0, anamorphicFlare.y - 2.2, w, 4.4);
      ctx.globalAlpha = fa * 0.16;
      ctx.fillRect(0, anamorphicFlare.y - 11, w, 22);
    }
    ctx.restore();

    // HERO PURE-LIGHT SKY SCULPTURES (22 Blessing & Abstract Meme Firework Artworks!)
    drawSkySculptures(ctx, sprites, 1.0);

    // Floating Themed Blessing Petals / Golden Sparks (`祝福花雨 / 金星`)!
    for (const b of blessingEmbers) {
      const a = clamp(b.life / 0.9, 0, 1) * 0.92;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);
      ctx.globalAlpha = a;
      ctx.fillStyle = b.color;
      if (b.kind === 'petal') {
        ctx.beginPath();
        ctx.ellipse(0, 0, b.sz * 1.1, b.sz * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Twinkling 4-point gold/star diamond
        const s = b.sz;
        ctx.beginPath();
        ctx.moveTo(0, -s); ctx.lineTo(s * 0.35, -s * 0.35); ctx.lineTo(s, 0);
        ctx.lineTo(s * 0.35, s * 0.35); ctx.lineTo(0, s); ctx.lineTo(-s * 0.35, s * 0.35);
        ctx.lineTo(-s, 0); ctx.lineTo(-s * 0.35, -s * 0.35); ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    if (phase !== 'bloom') drawMortarCannon(ctx, cx, mortarY);
    juice.draw(ctx);
    ctx.restore();

    if (screenFlash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${screenFlash.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const sprites = getGlowSprites();
    const accentCol = curSculpture.color || curTier.color;

    // POSTER MODE: DISPLAYS THE EXACT FROZEN PEAK BLESSING FIREWORK FRAME FOREVER!!
    if (posterMode && peakCaptured && peakCanvas && peakCanvas.width > 0) {
      ctx.drawImage(peakCanvas, 0, 0, w, h);
      ctx.save();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.58)'; ctx.lineWidth = 2;
      roundRectPath(ctx, 10, 10, w - 20, h - 20, 18); ctx.stroke();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.24)'; ctx.lineWidth = 1;
      roundRectPath(ctx, 15, 15, w - 30, h - 30, 14); ctx.stroke();
      ctx.restore();

      const cardW = Math.min(346, w - 22), cardH = 106;
      const cardX = cx - cardW * 0.5, cardY = safe.bottom - cardH - 12;
      drawFiligreeCard(ctx, cardX, cardY, cardW, cardH, 20, accentCol);

      const numW = fillFittedText(ctx, `${curScore.toFixed(2)}`, cardX + 66, cardY + 39, 118, 34, {
        weight: 900, color: accentCol, strokeColor: 'rgba(0,0,0,0.65)', strokeWidth: 4,
      });
      fillFittedText(ctx, '分', cardX + 66 + numW * 0.5 + 10, cardY + 47, 18, 13, { weight: 800, color: '#E2E8F0' });
      fillFittedText(ctx, `超越 ${getBeatPct(curScore)} 玩家`, cardX + 70, cardY + 77, 132, 11.5, { weight: 800, color: '#CBD5E1' });

      const rightCx = cardX + cardW - 114;
      fillFittedText(ctx, `${curSculpture.icon} ${curSculpture.name}`, rightCx, cardY + 29, 152, 16.0, { weight: 900, color: '#FFFFFF' });
      fillFittedText(ctx, curSculpture.blessing, rightCx + 4, cardY + 57, 174, 11.8, { weight: 800, color: '#FEF08A' });
      fillFittedText(ctx, `✨ 祝福图鉴 ${unlockedSet.size}/${TOTAL_GALLERY} · 轻触返回`, rightCx + 4, cardY + 84, 172, 10.4, { weight: 700, color: '#94A3B8' });

      // Stamped Cinnabar Blessing Seal (`「暴富」/「封神」`)!
      drawBlessingSeal(ctx, cardX + cardW - 24, cardY + 24, curSculpture.seal || '大吉', 1.0);
      return { w, h, retryBtn: null, posterBtn: null, galleryBtn: null };
    }

    drawPureScene(ctx, w, h, safe, sprites);

    if (!isFeed && phase === 'bloom' && !peakCaptured && phaseT >= peakCaptureTime && peakCanvas && peakCtx && ctx.canvas) {
      peakCanvas.width = ctx.canvas.width;
      peakCanvas.height = ctx.canvas.height;
      peakCtx.clearRect(0, 0, peakCanvas.width, peakCanvas.height);
      peakCtx.drawImage(ctx.canvas, 0, 0);
      peakCaptured = true;
      shutterFlash = 0.20;
    }

    if (shutterFlash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${shutterFlash.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    drawPendulumGauge(ctx, w, h, safe);

    // Top Tappable 22-Blessing Gallery & Best-Score Capsule!
    let galleryBtn = null;
    if (!isFeed) {
      const topTxt = bestScore > 0
        ? `📖 祝福图鉴 ${unlockedSet.size}/${TOTAL_GALLERY} ▾ · 👑 ${bestScore.toFixed(1)}`
        : `📖 祝福图鉴 ${unlockedSet.size}/${TOTAL_GALLERY} ▾`;
      const bw = Math.min(238, w - 110), bh = 28, bx = cx - bw * 0.5, by = safe.top + 4;
      galleryBtn = { x: bx, y: by, w: bw, h: bh };
      roundRectPath(ctx, bx, by, bw, bh, 14);
      ctx.fillStyle = 'rgba(7, 11, 24, 0.72)'; ctx.fill();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.56)'; ctx.lineWidth = 1.3; ctx.stroke();
      fillFittedText(ctx, topTxt, cx, by + 14.5, bw - 14, 11.8, { weight: 800, color: '#FEF08A' });
    }

    let retryBtn = null, posterBtn = null;
    if (!isFeed && phase === 'bloom') {
      const pop = clamp(phaseT / 0.32, 0, 1), easePop = 1 - Math.pow(1 - pop, 3);
      const cardW = Math.min(346, w - 22), cardH = 88;
      const cardX = cx - cardW * 0.5, cardY = safe.bottom - 156 + (1 - easePop) * 18;
      ctx.save(); ctx.globalAlpha = easePop;
      drawFiligreeCard(ctx, cardX, cardY, cardW, cardH, 18, accentCol);

      const numW = fillFittedText(ctx, `${curScore.toFixed(2)}`, cardX + 62, cardY + 35, 110, 32, {
        weight: 900, color: accentCol, strokeColor: 'rgba(0,0,0,0.6)', strokeWidth: 3.5,
      });
      fillFittedText(ctx, '分', cardX + 62 + numW * 0.5 + 9, cardY + 42, 18, 12.2, { weight: 800, color: '#E2E8F0' });
      fillFittedText(ctx, `${curTier.name} · 超${getBeatPct(curScore)}`, cardX + 66, cardY + 68, 122, 10.5, { weight: 800, color: '#CBD5E1' });

      const rightCx = cardX + cardW - 112;
      const titleStr = isNewUnlock ? `🆕 ${curSculpture.icon} ${curSculpture.name}` : `${curSculpture.icon} ${curSculpture.name}`;
      fillFittedText(ctx, titleStr, rightCx, cardY + 30, 152, 15.2, { weight: 900, color: '#FFFFFF' });
      const subLbl = isNewBest ? `🎉 新纪录 · ${curSculpture.blessing}` : curSculpture.blessing;
      fillFittedText(ctx, subLbl, rightCx + 4, cardY + 60, 174, 11.5, { weight: 800, color: isNewBest ? '#FDE047' : '#FEF08A' });

      // Stamped Cinnabar Blessing Seal popping in crisp!
      const sealPop = clamp((phaseT - 0.14) / 0.22, 0, 1);
      if (sealPop > 0) {
        drawBlessingSeal(ctx, cardX + cardW - 24, cardY + 23, curSculpture.seal || '大吉', 1.45 - 0.45 * sealPop);
      }
      ctx.restore();

      if (phaseT >= 0.85) {
        const btnA = clamp((phaseT - 0.85) / 0.25, 0, 1), btnCy = opts.btnCy ?? (safe.bottom - 38);
        const bw1 = 136, bw2 = 152, bh = 44, gap = 10;
        const x1 = cx - (bw1 + bw2 + gap) * 0.5, x2 = x1 + bw1 + gap;
        retryBtn = { x: x1, y: btnCy - bh * 0.5, w: bw1, h: bh };
        posterBtn = { x: x2, y: btnCy - bh * 0.5, w: bw2, h: bh };

        ctx.save(); ctx.globalAlpha = btnA;
        const g1 = ctx.createLinearGradient(retryBtn.x, retryBtn.y, retryBtn.x, retryBtn.y + bh);
        g1.addColorStop(0, '#F59E0B'); g1.addColorStop(1, '#EA580C');
        roundRectPath(ctx, retryBtn.x, retryBtn.y, retryBtn.w, retryBtn.h, 22);
        ctx.fillStyle = g1; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.8; ctx.stroke();
        fillFittedText(ctx, '再来一发', retryBtn.x + retryBtn.w * 0.5, btnCy + 1, retryBtn.w - 16, 15.5, { weight: 900, color: '#FFFFFF' });

        roundRectPath(ctx, posterBtn.x, posterBtn.y, posterBtn.w, posterBtn.h, 22);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.86)'; ctx.fill();
        ctx.strokeStyle = peakCaptured ? '#FEF08A' : 'rgba(253, 224, 71, 0.65)'; ctx.lineWidth = 1.8; ctx.stroke();
        fillFittedText(ctx, peakCaptured ? '📸 定格祝福签' : '📸 炫耀截图', posterBtn.x + posterBtn.w * 0.5, btnCy + 1, posterBtn.w - 14, 13.5, { weight: 900, color: '#FEF08A' });
        ctx.restore();
      }
    }

    if (!isFeed && galleryOpen) {
      drawGalleryModal(ctx, w, h, safe);
    }

    return { w, h, retryBtn, posterBtn, galleryBtn };
  }

  return {
    audio: {
      ...audio,
      toggleMute() {
        const m = audio.toggleMute();
        syncBgm(!m);
        return m;
      },
    },
    update, draw, triggerTap,
    reset() { galleryOpen = false; resetAim(false); },
    getState() {
      return {
        phase, phaseT, curScore,
        tier: curTier.name,
        sculptureId: curSculpture.id,
        sculptureName: curSculpture.name,
        seal: curSculpture.seal,
        blessing: curSculpture.blessing,
        unlockedCount: unlockedSet.size,
        totalGallery: TOTAL_GALLERY,
        bestScore, posterMode, galleryOpen, peakCaptured,
        particleCount: particles.length,
      };
    },
    _testFireScore(score, layout, forceId = null) { galleryOpen = false; resetAim(false); fireShot(layout || { w: 390, h: 844 }, score, forceId); },
    _setPosterMode(on) { posterMode = !!on; },
    _setGalleryOpen(on) { galleryOpen = !!on; },
  };
}
