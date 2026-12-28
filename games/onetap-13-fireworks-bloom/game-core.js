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
  meme_sweat:       { id: 'meme_sweat',       file: 'meme_sweat.jpg',       icon: '😅', name: '流汗尬笑',   blessing: '虽迟但到·祝你别再手滑😅', color: '#67E8F9', c1: 'gold',    c2: 'cyan',    sizeFrac: 0.76, wobble: 0.048, minScore: 0 },
  // Tier 1 (20~34.99)
  meme_thumb_cat:   { id: 'meme_thumb_cat',   file: 'meme_thumb_cat.jpg',   icon: '😭', name: '流泪点赞猫', blessing: '我没事·祝你今天不背锅👍', color: '#F9A8D4', c1: 'crimson', c2: 'cyan',    sizeFrac: 0.80, wobble: 0.032, minScore: 20 },
  meme_doge:        { id: 'meme_doge',        file: 'meme_doge.jpg',        icon: '🐶', name: '灵魂狗头',   blessing: '狗头保命·祝你摸鱼顺心🐶', color: '#FCD34D', c1: 'gold',    c2: 'amber',   sizeFrac: 0.78, wobble: 0.036, minScore: 20 },
  // Tier 2 (35~49.99)
  meme_marmot:      { id: 'meme_marmot',      file: 'meme_marmot.jpg',      icon: '🐿️', name: '呐喊土拨鼠', blessing: '喊走烦恼·天天都开心!!',   color: '#FB923C', c1: 'amber',   c2: 'magenta', sizeFrac: 0.82, wobble: 0.056, minScore: 35 },
  meme_cool_frog:   { id: 'meme_cool_frog',   file: 'meme_cool_frog.jpg',   icon: '🐸', name: '墨镜酷蛙',   blessing: '祝你像蛙一样松弛快乐✌️', color: '#34D399', c1: 'emerald', c2: 'cyan',    sizeFrac: 0.82, wobble: 0.028, minScore: 35 },
  // Tier 3 (50~64.99)
  bless_eat_panda:  { id: 'bless_eat_panda',  file: 'bless_eat_panda.jpg',  icon: '🐼', name: '干饭胖熊猫', blessing: '吃啥都不胖·顿顿都开心🐼', color: '#86EFAC', c1: 'gold',    c2: 'emerald', sizeFrac: 0.82, wobble: 0.030, minScore: 50 },
  bless_sleep_bear: { id: 'bless_sleep_bear', file: 'bless_sleep_bear.jpg', icon: '🌙', name: '好梦月亮熊', blessing: '告别失眠·夜夜甜甜好梦🌙', color: '#A5B4FC', c1: 'violet',  c2: 'cyan',    sizeFrac: 0.82, wobble: 0.022, minScore: 50 },
  // Tier 4 (65~74.99)
  bless_no_ot:      { id: 'bless_no_ot',      file: 'bless_no_ot.jpg',      icon: '💻', name: '下班自由猫', blessing: '拒绝内卷·天天准点下班🎉', color: '#38BDF8', c1: 'cyan',    c2: 'gold',    sizeFrac: 0.84, wobble: 0.038, minScore: 65 },
  meme_cool_duck:   { id: 'meme_cool_duck',   file: 'meme_cool_duck.jpg',   icon: '🦆', name: '星镜潮鸭',   blessing: '愿你自带高光·全场最靓✨', color: '#F472B6', c1: 'gold',    c2: 'magenta', sizeFrac: 0.82, wobble: 0.034, minScore: 65 },
  // Tier 5 (75~84.99)
  bless_cupid_cat:  { id: 'bless_cupid_cat',  file: 'bless_cupid_cat.jpg',  icon: '💘', name: '丘比特比心猫', blessing: '桃花朵朵开·火速脱单暴甜💘', color: '#F472B6', c1: 'magenta', c2: 'crimson', sizeFrac: 0.84, wobble: 0.028, minScore: 75 },
  meme_buff_doge:   { id: 'meme_buff_doge',   file: 'meme_buff_doge.jpg',   icon: '💪', name: '肌肉猛男柴', blessing: '百毒不侵·元气满满身体棒⚡', color: '#FBBF24', c1: 'gold',    c2: 'cyan',    sizeFrac: 0.86, wobble: 0.030, minScore: 75 },
  // Tier 6 (85~90.99)
  bless_rich_cat:   { id: 'bless_rich_cat',   file: 'bless_rich_cat.jpg',   icon: '💰', name: '暴富招财猫', blessing: '愿你暴富·日进斗金财源滚💰', color: '#FACC15', c1: 'gold',    c2: 'amber',   sizeFrac: 0.86, wobble: 0.028, minScore: 85 },
  bless_muyu:       { id: 'bless_muyu',       file: 'bless_muyu.jpg',       icon: '🪘', name: '赛博电子木鱼', blessing: '功德+999·所有烦恼全清零🪘', color: '#67E8F9', c1: 'cyan',    c2: 'violet',  sizeFrac: 0.86, wobble: 0.026, minScore: 85 },
  bless_koi:        { id: 'bless_koi',        file: 'bless_koi.jpg',        icon: '🐟', name: '跃龙门双锦鲤', blessing: '锦鲤附体·逢考必过稳上岸✨', color: '#FB7185', c1: 'crimson', c2: 'cyan',    sizeFrac: 0.88, wobble: 0.022, minScore: 85 },
  // Tier 7 (91~94.99)
  meme_ufo_cow:     { id: 'meme_ufo_cow',     file: 'meme_ufo_cow.jpg',     icon: '🛸', name: 'UFO吸奶牛',  blessing: '坏运全被外星人吸走啦🛸',   color: '#C084FC', c1: 'cyan',    c2: 'violet',  sizeFrac: 0.88, wobble: 0.024, minScore: 91 },
  bless_wizard_frog:{ id: 'bless_wizard_frog',file: 'bless_wizard_frog.jpg',icon: '🔮', name: '巫师蛙退水逆', blessing: '水逆退散·诸事顺意开绿灯🔮', color: '#A78BFA', c1: 'emerald', c2: 'violet',  sizeFrac: 0.88, wobble: 0.026, minScore: 91 },
  bless_lucky_doge: { id: 'bless_lucky_doge', file: 'bless_lucky_doge.jpg', icon: '🍀', name: '欧皇冠柴犬', blessing: '欧皇附体·抽啥中啥鸿运来🍀', color: '#4ADE80', c1: 'gold',    c2: 'emerald', sizeFrac: 0.88, wobble: 0.024, minScore: 91 },
  // Tier 8 (95~98.99)
  bless_sakura_tree:{ id: 'bless_sakura_tree',file: 'bless_sakura_tree.jpg',icon: '🏮', name: '桃花许愿树', blessing: '平安喜乐·所求皆如愿以偿🏮', color: '#FDA4AF', c1: 'crimson', c2: 'gold',    sizeFrac: 0.94, wobble: 0.016, minScore: 95 },
  bless_whale:      { id: 'bless_whale',      file: 'bless_whale.jpg',      icon: '🐋', name: '星海巨鲸',   blessing: '巨鲸游星海·前程似锦展宏图🐋', color: '#38BDF8', c1: 'cyan',    c2: 'gold',    sizeFrac: 0.96, wobble: 0.018, minScore: 95 },
  bless_unicorn:    { id: 'bless_unicorn',    file: 'bless_unicorn.jpg',    icon: '🦄', name: '极光独角兽', blessing: '星光护佑·万事胜意一路生花🦄', color: '#E879F9', c1: 'violet',  c2: 'gold',    sizeFrac: 0.96, wobble: 0.020, minScore: 95 },
  phoenix:          { id: 'phoenix',          file: 'phoenix_light.jpg',    icon: '🔥', name: '涅槃金凰',   blessing: '神凰展翅·步步高升大吉大利🔥', color: '#FBBF24', c1: 'gold',    c2: 'amber',   sizeFrac: 1.02, wobble: 0.022, minScore: 95 },
  // Tier 9 (99~100.00)
  dragon:           { id: 'dragon',           file: 'dragon_light.jpg',     icon: '👑', name: '苍穹盘龙',   blessing: '苍穹盘龙赐大吉·今年稳稳封神👑', color: '#FEF08A', c1: 'cyan',    c2: 'gold',    sizeFrac: 0.98, wobble: 0.018, minScore: 99 },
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
  white:   ['#FFFFFF', 'rgba(224,242,254,0.62)', 'rgba(186,230,253,0.14)', 'rgba(186,230,253,0)'],
  gold:    ['#FEF9C3', 'rgba(250,204,21,0.72)',  'rgba(217,119,6,0.22)',   'rgba(217,119,6,0)'],
  amber:   ['#FFEDD5', 'rgba(249,115,22,0.74)',  'rgba(194,65,12,0.22)',   'rgba(194,65,12,0)'],
  crimson: ['#FFE4E6', 'rgba(244,63,94,0.74)',   'rgba(190,18,60,0.22)',   'rgba(190,18,60,0)'],
  magenta: ['#FAE8FF', 'rgba(232,121,249,0.72)', 'rgba(162,28,175,0.22)',  'rgba(162,28,175,0)'],
  violet:  ['#EDE9FE', 'rgba(167,139,250,0.72)', 'rgba(109,40,217,0.22)',  'rgba(109,40,217,0)'],
  cyan:    ['#CFFAFE', 'rgba(34,211,238,0.74)',  'rgba(8,145,178,0.22)',   'rgba(8,145,178,0)'],
  emerald: ['#D1FAE5', 'rgba(52,211,153,0.74)',  'rgba(5,150,105,0.22)',   'rgba(5,150,105,0)'],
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
    c.width = 48; c.height = 48;
    const gctx = c.getContext('2d');
    const g = gctx.createRadialGradient(24, 24, 0.5, 24, 24, 23);
    g.addColorStop(0.00, c0); g.addColorStop(0.09, c0);
    g.addColorStop(0.24, c1); g.addColorStop(0.56, c2); g.addColorStop(1.00, c3);
    gctx.fillStyle = g; gctx.fillRect(0, 0, 48, 48);
    _glowSprites[key] = c;
  }
  return _glowSprites;
}

export function createFireworksBloomCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio(
    ['needle_tick', 'launch_whoosh', 'dud_pfft', 'boom_mid', 'boom_epic', 'crackle_rain', 'miracle_chord'],
    './assets/'
  );
  const juice = createJuice();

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

  // Full-Retina Offscreen Peak-Moment Snapshot (`📸 定格最美瞬间!!`)
  const peakCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const peakCtx = peakCanvas ? peakCanvas.getContext('2d') : null;
  let peakCaptured = false;
  let peakCaptureTime = 0.85;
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
  let skyGlow = { r: 253, g: 224, b: 71, alpha: 0 };
  let auroraAlpha = 0;
  let auroraHueShift = 0;
  let showDuration = 4.2;

  const stars = Array.from({ length: 46 }, (_, i) => ({
    x: (Math.sin(i * 91.7 + 1.3) * 0.5 + 0.5),
    y: 0.04 + (Math.sin(i * 37.1 + 4.9) * 0.5 + 0.5) * 0.56,
    r: 0.7 + (i % 3) * 0.45, ph: i * 1.7, sp: 1.5 + (i % 4) * 0.65,
  }));

  const shells = [];
  const particles = [];
  const smokes = [];
  const ripples = [];
  const shockwaves = [];
  const meteors = [];
  const sculptures = [];
  const MAX_PARTICLES = 760;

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
      shells.length = 0; particles.length = 0; smokes.length = 0;
      ripples.length = 0; shockwaves.length = 0; meteors.length = 0;
      sculptures.length = 0;
      auroraAlpha = 0; skyGlow.alpha = 0;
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
    skyGlow.alpha = Math.min(0.46, Math.max(skyGlow.alpha, intensity));
  }

  // Sculpted Pure-Light Sky Bursts (Zero Pasted PNGs, Zero White-Blob Overexposure!)
  function detonateShell(sh, w, h) {
    const cx = sh.x, cy = sh.y;
    const style = sh.style;
    const p1 = sh.c1 || 'gold', p2 = sh.c2 || 'white', p3 = sh.c3 || 'cyan';
    const scale = sh.scale || 1.0;

    if (style === 'dud') {
      if (!isFeed) audio.play('dud_pfft', 0.85, 0.96);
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

    if (!isFeed) audio.play(sh.epic ? 'boom_epic' : 'boom_mid', sh.epic ? 0.92 : 0.74, 0.94 + Math.random() * 0.16);
    juice.punch(sh.epic ? 7.5 : 3.2, 0, 1, 0);
    addSkyGlow(p1, sh.epic ? 0.40 : 0.24);

    if (sh.shockwave) {
      shockwaves.push({ x: cx, y: cy, r: 10, maxR: Math.max(w, h) * (sh.supernova ? 0.56 : 0.30), alpha: sh.supernova ? 0.72 : 0.50, color: COLOR_HEX[p2] || '#FFFFFF', lw: sh.supernova ? 4 : 2.5 });
    }

    if (style === 'peony' || style === 'double_peony') {
      const count = Math.round((style === 'double_peony' ? 60 : 46) * scale);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.10;
        const spd = (95 + Math.random() * 82) * scale;
        pushParticle({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, drag: 0.958, grav: 74, size: 8.5 + Math.random() * 4, color: i % 3 === 0 ? p2 : p1, life: 1.3 + Math.random() * 0.55, maxLife: 1.85, trail: [], maxTrail: 8, strobe: Math.random() < 0.25, willow: false });
      }
      if (style === 'double_peony') {
        for (let i = 0; i < Math.round(38 * scale); i++) {
          const a = (i / Math.round(38 * scale)) * Math.PI * 2;
          const spd = (54 + Math.random() * 28) * scale;
          pushParticle({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, drag: 0.955, grav: 60, size: 8.2, color: p3, life: 1.25, maxLife: 1.55, trail: [], maxTrail: 6, strobe: true, willow: false });
        }
      }
    } else if (style === 'heart_bloom') {
      // TIER 3: CRISP LUMINOUS ROMANTIC HEART HALO (`星空巨型爱心`)!
      const n = 84;
      for (let i = 0; i < n; i++) {
        const u = (i / n) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(u), 3);
        const hy = -(13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u));
        const spd = 9.4 * scale;
        pushParticle({
          x: cx, y: cy, vx: hx * spd, vy: hy * spd,
          drag: 0.954, grav: 28, size: 9.2, color: i % 4 === 0 ? 'white' : (i % 2 === 0 ? 'magenta' : 'crimson'),
          life: 2.0 + Math.random() * 0.45, maxLife: 2.45, trail: [], maxTrail: 9, strobe: i % 3 === 0, willow: false,
        });
      }
      for (let i = 0; i < 36; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 25 + Math.random() * 68;
        pushParticle({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, drag: 0.955, grav: 44, size: 7.8, color: 'gold', life: 1.65, maxLife: 1.65, trail: [], maxTrail: 5, strobe: true, willow: false });
      }
    } else if (style === 'willow') {
      const count = Math.round(62 * scale);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
        const spd = (62 + Math.random() * 128) * scale;
        pushParticle({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd * 0.92 - 18, drag: 0.968, grav: 108, size: 8.2 + Math.random() * 3.2, color: i % 5 === 0 ? 'white' : p1, life: 2.0 + Math.random() * 0.85, maxLife: 2.85, trail: [], maxTrail: 13, strobe: i % 4 === 0, willow: true });
      }
    } else if (style === 'saturn') {
      const tilt = sh.tilt ?? 0.35;
      const ringN = Math.round(48 * scale);
      for (let i = 0; i < ringN; i++) {
        const a = (i / ringN) * Math.PI * 2;
        const rx = Math.cos(a) * 145 * scale, ry = Math.sin(a) * 40 * scale;
        pushParticle({ x: cx, y: cy, vx: rx * Math.cos(tilt) - ry * Math.sin(tilt), vy: rx * Math.sin(tilt) + ry * Math.cos(tilt), drag: 0.956, grav: 30, size: 8.2, color: p2, life: 1.7 + Math.random() * 0.35, maxLife: 2.05, trail: [], maxTrail: 7, strobe: i % 2 === 0, willow: false });
      }
      for (let i = 0; i < 28; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (24 + Math.random() * 62) * scale;
        pushParticle({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, drag: 0.95, grav: 48, size: 8.5, color: p1, life: 1.45, maxLife: 1.45, trail: [], maxTrail: 5, strobe: false, willow: false });
      }
    } else if (style === 'meme_sculpture') {
      // ALL 8 HILARIOUS ABSTRACT FIREWORK MEMES + PHOENIX + CELESTIAL DRAGON!!
      const meta = SCULPTURE_CATALOG[sh.sculptureId] || SCULPTURE_CATALOG.meme_sweat;
      const isDudMeme = meta.id === 'meme_sweat';
      sculptures.push({
        id: meta.id, meta, cx, cy, w, h, scale, age: 0,
        dur: sh.dur || (isDudMeme ? 3.2 : 4.6),
        sparkAcc: 0,
      });
      if (isDudMeme) {
        // Comical smoke puff + water plop ripple PLUS the glowing sweat-face sky meme!
        for (let i = 0; i < 10; i++) {
          const a = Math.random() * Math.PI * 2;
          smokes.push({ x: cx + (Math.random() - 0.5) * 18, y: cy + 36, vx: Math.cos(a) * 28, vy: Math.sin(a) * 24 - 18, r: 9 + Math.random() * 10, life: 0.9, decay: 0.6 });
        }
        ripples.push({ x: cx + (Math.random() - 0.5) * 26, y: h * 0.77, r: 4, maxR: 48, alpha: 0.82, delay: 0.32 });
      }
      const ringCount = meta.id === 'dragon' ? 64 : (isDudMeme ? 32 : 48);
      for (let i = 0; i < ringCount; i++) {
        const a = (i / ringCount) * Math.PI * 2;
        const spd = (115 + Math.random() * 78) * scale;
        pushParticle({
          x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd * 0.82,
          drag: 0.955, grav: 38, size: 7.5,
          color: i % 3 === 0 ? meta.c2 : (i % 2 === 0 ? meta.c1 : 'white'),
          life: 1.7 + Math.random() * 0.5, maxLife: 2.2, trail: [], maxTrail: 8,
          strobe: i % 3 === 0, willow: false,
        });
      }
      if (meta.id === 'dragon' || meta.id === 'meme_ufo_cow') {
        const cols = meta.id === 'dragon' ? ['white', 'gold', 'cyan', 'magenta', 'emerald'] : ['cyan', 'violet', 'magenta', 'gold'];
        const mCount = meta.id === 'dragon' ? 12 : 6;
        for (let m = 0; m < mCount; m++) {
          meteors.push({
            x: w * (0.06 + Math.random() * 0.88), y: h * (0.03 + Math.random() * 0.24),
            vx: (Math.random() < 0.5 ? -1 : 1) * (80 + Math.random() * 105),
            vy: 135 + Math.random() * 120, life: 1.0 + Math.random() * 0.7,
            delay: 0.14 + Math.random() * 1.0, color: cols[m % cols.length],
          });
        }
      }
    } else if (style === 'lotus') {
      const petals = 12, n = Math.round(92 * scale);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const mod = 0.56 + 0.44 * Math.abs(Math.sin(a * (petals * 0.5)));
        const spd = 175 * scale * mod;
        pushParticle({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, drag: 0.962, grav: 52, size: 8.2 + mod * 2.5, color: mod > 0.88 ? 'white' : (i % 3 === 0 ? p2 : p1), life: 2.0 + Math.random() * 0.5, maxLife: 2.5, trail: [], maxTrail: 9, strobe: i % 3 === 0, willow: mod > 0.90 });
      }
    }
  }

  function pickSculptureForTier(tier, forceId = null) {
    if (forceId && SCULPTURE_CATALOG[forceId]) return SCULPTURE_CATALOG[forceId];
    const pool = tier.pool || ['meme_sweat'];
    if (pool.length === 1) return SCULPTURE_CATALOG[pool[0]];
    // Prefer uncollected memes first so players constantly discover hilarious new fireworks!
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
      shells.push({
        delay, launched: false, x: cx + (Math.random() - 0.5) * 14, y: mortarY - 22,
        sx: cx, sy: mortarY - 22, tx, ty, t: 0,
        flightDur: extra.flightDur ?? (0.48 + Math.random() * 0.12),
        style, c1, c2, c3, scale, epic: !!extra.epic, shockwave: !!extra.shockwave,
        supernova: !!extra.supernova, tilt: extra.tilt,
        sculptureId: extra.sculptureId, dur: extra.dur, trail: [],
      });
    };

    const sid = scMeta.id;
    const c1 = scMeta.c1, c2 = scMeta.c2;

    if (tier.id === 0) {
      showDuration = 3.4; peakCaptureTime = 0.66;
      addShell(0, cx + lockedNorm * 20, h * 0.34, 'meme_sculpture', c1, c2, 'white', 0.94, { sculptureId: sid, dur: 3.4, flightDur: 0.44 });
    } else if (tier.id <= 2) {
      showDuration = 3.9; peakCaptureTime = 0.76;
      const sc = 0.96 + tierFrac * 0.06;
      addShell(0, cx, h * 0.32, 'meme_sculpture', c1, c2, 'white', sc, { sculptureId: sid, dur: 3.9, shockwave: true });
      addShell(0.28, cx - w * 0.32, h * 0.42, 'peony', c1, 'white', c2, 0.58);
      addShell(0.36, cx + w * 0.32, h * 0.42, 'peony', c2, 'white', c1, 0.58);
    } else if (tier.id <= 5) {
      showDuration = 4.4; peakCaptureTime = 0.82;
      const sc = 0.99 + tierFrac * 0.07;
      addShell(0, cx, h * 0.31, 'meme_sculpture', c1, c2, 'white', sc, { sculptureId: sid, dur: 4.4, epic: true, shockwave: true });
      addShell(0.24, cx - w * 0.33, h * 0.42, 'willow', c1, 'white', c2, sc * 0.66);
      addShell(0.32, cx + w * 0.33, h * 0.42, 'willow', c2, 'white', c1, sc * 0.66);
      if (tier.id >= 4) {
        addShell(0.84, cx - w * 0.27, h * 0.16, 'peony', c1, 'gold', 'white', sc * 0.56);
        addShell(0.94, cx + w * 0.27, h * 0.16, 'peony', c2, 'gold', 'white', sc * 0.56);
      }
    } else if (tier.id <= 7) {
      // Tiers 6 (85~90 财神锦鲤) & 7 (91~94 宇宙转运)
      showDuration = 4.8; peakCaptureTime = 0.88;
      const sc = 1.02 + tierFrac * 0.08;
      addShell(0, cx, h * 0.31, 'meme_sculpture', c1, c2, 'white', sc, { sculptureId: sid, dur: 4.8, epic: true, shockwave: true, supernova: tier.id === 7 });
      addShell(0.24, cx - w * 0.33, h * 0.42, 'willow', c1, 'white', 'gold', sc * 0.72);
      addShell(0.32, cx + w * 0.33, h * 0.42, 'willow', c2, 'white', 'gold', sc * 0.72);
      addShell(0.86, cx - w * 0.26, h * 0.16, 'peony', c1, 'gold', 'white', sc * 0.62);
      addShell(0.96, cx + w * 0.26, h * 0.16, 'peony', c2, 'gold', 'white', sc * 0.62);
    } else if (tier.id === 8) {
      // Tier 8 (95~98.99 盛世吉兆: 星海巨鲸 / 极光独角兽 / 桃花许愿树 / 涅槃金凰)
      showDuration = 5.1; peakCaptureTime = 0.88;
      const sc = 1.02 + tierFrac * 0.08;
      addShell(0.00, cx,            h * 0.30, 'meme_sculpture', c1, c2, 'gold', sc, { sculptureId: sid, dur: 5.0, epic: true, shockwave: true, supernova: true });
      addShell(0.26, cx - w * 0.33, h * 0.42, 'willow', c1, 'white', 'gold', sc * 0.74);
      addShell(0.34, cx + w * 0.33, h * 0.42, 'willow', c2, 'white', 'gold', sc * 0.74);
      addShell(0.95, cx - w * 0.28, h * 0.16, 'peony', c1, 'gold', 'white', sc * 0.66);
      addShell(1.05, cx + w * 0.28, h * 0.16, 'peony', c2, 'gold', 'white', sc * 0.66);
    } else {
      // Tier 9 (99~100.00 封神大吉: 苍穹盘龙)
      showDuration = 5.6; peakCaptureTime = 0.94;
      const sc = 1.04 + tierFrac * 0.08;
      addShell(0.00, cx,            h * 0.32, 'meme_sculpture', 'cyan', 'gold', 'white', sc, { sculptureId: 'dragon', dur: 5.4, epic: true, shockwave: true, supernova: true, flightDur: 0.54 });
      addShell(0.30, cx - w * 0.34, h * 0.42, 'willow', 'gold', 'white', 'amber', sc * 0.76);
      addShell(0.38, cx + w * 0.34, h * 0.44, 'willow', 'cyan', 'white', 'emerald', sc * 0.76);
      addShell(1.05, cx - w * 0.26, h * 0.15, 'peony', 'violet', 'cyan', 'white', sc * 0.68);
      addShell(1.18, cx + w * 0.24, h * 0.47, 'peony', 'magenta', 'gold', 'white', sc * 0.68);
    }
  }

  let feedShowcaseIdx = 0;
  const FEED_REEL = [
    { score: 88.88, id: 'bless_rich_cat' },
    { score: 28.60, id: 'meme_thumb_cat' },
    { score: 71.50, id: 'bless_no_ot' },
    { score: 97.60, id: 'bless_whale' },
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
      audio.play('needle_tick', 0.85, 0.95 + (curScore / 100) * 0.35);
      if (curTier.id === 0) {
        audio.play('launch_whoosh', 0.55, 0.78);
        setTimeout(() => { if (phase !== 'aim') audio.play('dud_pfft', 0.88, 0.96); }, 420);
      } else {
        audio.play('launch_whoosh', 0.82, 0.94 + (curScore / 100) * 0.16);
      }
      if (curTier.id >= 7) {
        hitStop = curTier.id === 9 ? 0.09 : 0.055;
        screenFlash = curTier.id === 9 ? 0.55 : (curTier.id === 8 ? 0.34 : 0.24);
        setTimeout(() => { if (phase !== 'aim') audio.play('miracle_chord', curTier.id === 9 ? 0.95 : 0.76, curTier.id === 9 ? 1.04 : 0.98); }, 520);
        setTimeout(() => { if (phase !== 'aim') audio.play('crackle_rain', 0.72, 1.0); }, 950);
      } else if (curTier.id >= 4) {
        setTimeout(() => { if (phase !== 'aim') audio.play('crackle_rain', 0.54, 1.02); }, 820);
      }
    }
    juice.punch(curTier.id >= 7 ? 7 : (curTier.id >= 3 ? 5.0 : 3.2), 0, 1, 0);
    scheduleFireworkShow(curScore, w, h, curSculpture);
  }

  function triggerTap(pt, layout) {
    audio.unlock();
    if (galleryOpen) {
      galleryOpen = false;
      audio.play('needle_tick', 0.6, 1.05);
      return true;
    }
    if (posterMode) { posterMode = false; audio.play('needle_tick', 0.6, 1.1); return true; }
    // Check Top Gallery Pill (`✨ 祝福图鉴 X/22 ▾`)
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
          posterMode = true; audio.play('needle_tick', 0.72, 1.25); return true;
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
    if (skyGlow.alpha > 0) skyGlow.alpha = Math.max(0, skyGlow.alpha - step * 0.42);

    const w = layout ? layout.w : 390, h = layout ? layout.h : 844;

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
      if (curSign !== 0 && prevNeedleSign !== 0 && curSign !== prevNeedleSign) centerFlash = 1.0;
      if (curSign !== 0) prevNeedleSign = curSign;
      needleTrail.push(needleNorm); if (needleTrail.length > 9) needleTrail.shift();
      gaugeAlpha = Math.min(1, gaugeAlpha + step * 4.5);
    }

    if (phase === 'launch' || phase === 'bloom') {
      phaseT += step; gaugeAlpha = Math.max(0, gaugeAlpha - step * 3.8);
      const targetAurora = curTier.id >= 9 ? 0.74 : (curTier.id === 8 ? 0.56 : (curTier.id >= 6 ? 0.42 : 0));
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
      sh.x = lerp(sh.sx, sh.tx, u) + Math.sin(u * Math.PI) * (sh.tx - sh.sx) * 0.06;
      sh.y = lerp(sh.sy, sh.ty, easeU);
      sh.trail.push({ x: sh.x, y: sh.y }); if (sh.trail.length > 5) sh.trail.shift();
      if (Math.random() < 0.7) {
        pushParticle({ x: sh.x + (Math.random() - 0.5) * 3, y: sh.y, vx: (sh.x - prevX) * -3 + (Math.random() - 0.5) * 24, vy: 28 + Math.random() * 44, drag: 0.94, grav: 90, size: 6, color: 'gold', life: 0.30, maxLife: 0.30, trail: [], maxTrail: 0, strobe: false, willow: false });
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
      if (Math.random() < 0.72) {
        pushParticle({ x: m.x, y: m.y, vx: -m.vx * 0.12 + (Math.random() - 0.5) * 18, vy: -m.vy * 0.12, drag: 0.94, grav: 24, size: 7, color: m.color, life: 0.42, maxLife: 0.42, trail: [], maxTrail: 0, strobe: true, willow: false });
      }
    }

    // Advance pure-light sky sculptures and gently shed live matching stardust sparks!
    for (let i = sculptures.length - 1; i >= 0; i--) {
      const sc = sculptures[i];
      sc.age += step;
      if (sc.age >= sc.dur) { sculptures.splice(i, 1); continue; }
      sc.sparkAcc += step;
      if (sc.sparkAcc >= 0.055 && sc.age < sc.dur - 0.85) {
        sc.sparkAcc = 0;
        const span = Math.min(sc.w * 0.42, sc.h * 0.23) * sc.scale;
        const a = Math.random() * Math.PI * 2;
        const r = (0.28 + Math.random() * 0.72) * span;
        const px = sc.cx + Math.cos(a) * r;
        const py = sc.cy + Math.sin(a) * r * 0.86;
        const col = Math.random() < 0.5 ? sc.meta.c1 : sc.meta.c2;
        pushParticle({
          x: px, y: py,
          vx: Math.cos(a) * 14 + (Math.random() - 0.5) * 16,
          vy: 18 + Math.random() * 34,
          drag: 0.96, grav: 40, size: 6.0, color: col,
          life: 0.92, maxLife: 0.92, trail: [], maxTrail: 4, strobe: true, willow: false,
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

  function drawWaterReflections(ctx, w, h, horizonY, pierTopY, sprites) {
    if (particles.length === 0 && sculptures.length === 0 && skyGlow.alpha <= 0.01 && auroraAlpha <= 0.01) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, horizonY, w, Math.max(20, pierTopY - horizonY)); ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    const waterWashA = Math.max(skyGlow.alpha * 0.46, auroraAlpha * 0.28);
    if (waterWashA > 0.01) {
      const wg = ctx.createLinearGradient(0, horizonY, 0, pierTopY);
      wg.addColorStop(0.00, 'rgba(0,0,0,0)');
      wg.addColorStop(0.20, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},${(waterWashA * 0.75).toFixed(3)})`);
      wg.addColorStop(1.00, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},0)`);
      ctx.fillStyle = wg; ctx.fillRect(0, horizonY, w, pierTopY - horizonY);
    }
    // Shimmering mirrored reflection of the pure-light Phoenix / Celestial Dragon on the bay waters!
    if (sculptures.length > 0) {
      ctx.save();
      ctx.translate(Math.sin(t * 4.5) * 4, horizonY);
      ctx.scale(1, -0.24);
      ctx.translate(0, -horizonY);
      drawSkySculptures(ctx, sprites, 0.34);
      ctx.restore();
    }
    const stride = particles.length > 320 ? 3 : 2;
    for (let i = 0; i < particles.length; i += stride) {
      const p = particles[i]; if (p.y >= horizonY) continue;
      const ry = horizonY + (horizonY - p.y) * 0.25; if (ry > pierTopY + 6) continue;
      const edgeFade = clamp((ry - horizonY) / 20, 0, 1);
      const a = clamp(p.life / p.maxLife, 0, 1) * 0.34 * edgeFade;
      const rippleDx = Math.sin(t * 7.5 + ry * 0.22 + i) * (5 + (ry - horizonY) * 0.06);
      const sp = sprites && sprites[p.color];
      if (sp) {
        ctx.globalAlpha = a;
        const rw = p.size * 2.2, rh = Math.max(3, p.size * 0.42);
        ctx.drawImage(sp, p.x + rippleDx - rw * 0.5, ry - rh * 0.5, rw, rh);
      }
    }
    ctx.restore();
  }

  function drawMortarCannon(ctx, cx, mortarY) {
    const rec = mortarRecoil * 10;
    const prox = phase === 'aim' ? clamp(1 - Math.abs(needleNorm) * 4.5, 0, 1) : 0;
    ctx.save(); ctx.translate(cx, mortarY + rec);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.beginPath(); ctx.ellipse(0, 10, 28, 8, 0, 0, Math.PI * 2); ctx.fill();
    const tg = ctx.createLinearGradient(-15, -42, 15, 6);
    tg.addColorStop(0, '#475569'); tg.addColorStop(0.28, '#94A3B8'); tg.addColorStop(0.55, '#1E293B'); tg.addColorStop(1, '#0F172A');
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.moveTo(-13, -44); ctx.lineTo(13, -44); ctx.lineTo(18, 6); ctx.lineTo(-18, 6); ctx.closePath(); ctx.fill();
    const bg = ctx.createLinearGradient(-18, 0, 18, 0);
    bg.addColorStop(0, '#92400E'); bg.addColorStop(0.45, '#FDE047'); bg.addColorStop(1, '#78350F');
    ctx.fillStyle = bg;
    roundRectPath(ctx, -15, -45, 30, 7, 3); ctx.fill();
    roundRectPath(ctx, -16.5, -24, 33, 6, 2); ctx.fill();
    roundRectPath(ctx, -20, 1, 40, 8, 4); ctx.fill();
    const coreG = ctx.createRadialGradient(0, -10, 1, 0, -10, 9 + prox * 6);
    coreG.addColorStop(0, '#FFFFFF'); coreG.addColorStop(0.45, prox > 0.3 ? '#FDE047' : '#38BDF8'); coreG.addColorStop(1, 'rgba(253,224,71,0)');
    ctx.fillStyle = coreG; ctx.beginPath(); ctx.arc(0, -10, 9 + prox * 6, 0, Math.PI * 2); ctx.fill();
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
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.24)'; ctx.lineWidth = 1.0;
    ctx.beginPath(); ctx.arc(cx, pivotY, arcR + 28, -Math.PI * 0.5 - MAX_ANG - 0.09, -Math.PI * 0.5 + MAX_ANG + 0.09); ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.20)'; ctx.lineWidth = 1.0;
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
      ctx.strokeStyle = isFifth ? 'rgba(248, 250, 252, 0.52)' : 'rgba(203, 213, 225, 0.28)';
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

    // 5. Crisp Numeric Outer Rim Labels (`0, 50, 75, 90, 100, 90, 75, 50, 0`)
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
    const pulse = 1 + Math.sin(t * 7.5) * 0.12 + centerFlash * 0.42;
    ctx.save(); ctx.translate(cx, pivotY - arcR - 21); ctx.scale(pulse, pulse);
    const dg = ctx.createRadialGradient(0, 0, 1, 0, 0, 15);
    dg.addColorStop(0, '#FFFFFF'); dg.addColorStop(0.4, 'rgba(254,240,138,0.85)'); dg.addColorStop(1, 'rgba(254,240,138,0)');
    ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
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
    ctx.shadowColor = nearCenter ? '#FACC15' : liveTier.color; ctx.shadowBlur = nearCenter ? 20 : 11;
    ctx.lineWidth = nearCenter ? 3.8 : 2.8; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(nAng) * (arcR - 27), pivotY + Math.sin(nAng) * (arcR - 27));
    ctx.lineTo(cx + Math.cos(nAng) * (arcR + 14), pivotY + Math.sin(nAng) * (arcR + 14)); ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(cx + Math.cos(nAng) * arcR, pivotY + Math.sin(nAng) * arcR, nearCenter ? 5.6 : 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 7. Real-Time 0.01 Precision Digital Score Ticker right above dial crown (Detail mode!)
    if (!isFeed) {
      const pillW = 166, pillH = 26;
      const pillX = cx - pillW * 0.5, pillY = pivotY - arcR - 62;
      roundRectPath(ctx, pillX, pillY, pillW, pillH, 13);
      ctx.fillStyle = 'rgba(7, 11, 24, 0.78)'; ctx.fill();
      ctx.strokeStyle = liveTier.color; ctx.lineWidth = 1.35; ctx.stroke();
      fillFittedText(ctx, `${liveScore.toFixed(2)}分 · ${liveTier.icon} ${liveTier.name}`, cx, pillY + 13.5, pillW - 14, 12, {
        weight: 900, color: liveTier.color,
      });

      const cueA = 0.68 + Math.sin(t * 4.5) * 0.25;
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

    roundRectPath(ctx, mx, my, mw, mh, 22);
    ctx.fillStyle = 'rgba(10, 16, 36, 0.96)'; ctx.fill();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)'; ctx.lineWidth = 1.8; ctx.stroke();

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

    for (const st of stars) {
      const a = 0.25 + (Math.sin(t * st.sp + st.ph) * 0.5 + 0.5) * 0.68;
      ctx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2); ctx.fill();
    }

    if (skyGlow.alpha > 0.01) {
      const sg = ctx.createRadialGradient(cx, h * 0.28, 12, cx, h * 0.34, Math.max(w, h) * 0.68);
      sg.addColorStop(0, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},${(skyGlow.alpha * 0.60).toFixed(3)})`);
      sg.addColorStop(0.55, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},${(skyGlow.alpha * 0.20).toFixed(3)})`);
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
      ctx.strokeStyle = sw.color; ctx.globalAlpha = sw.alpha * 0.72; ctx.lineWidth = sw.lw * sw.alpha + 1;
      ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
    }
    for (const sh of shells) {
      if (!sh.launched) continue;
      if (sh.trail.length > 1) {
        ctx.lineCap = 'round';
        for (let k = 1; k < sh.trail.length; k++) {
          const tf = k / (sh.trail.length - 1);
          ctx.strokeStyle = '#FEF08A'; ctx.globalAlpha = tf * 0.52; ctx.lineWidth = 0.8 + tf * 1.6;
          ctx.beginPath(); ctx.moveTo(sh.trail[k - 1].x, sh.trail[k - 1].y); ctx.lineTo(sh.trail[k].x, sh.trail[k].y); ctx.stroke();
        }
      }
      if (sprites && sprites.gold) { ctx.globalAlpha = 0.92; ctx.drawImage(sprites.gold, sh.x - 10, sh.y - 10, 20, 20); }
    }
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i], frac = clamp(p.life / p.maxLife, 0, 1);
      if (p.strobe && frac < 0.58 && Math.sin(t * 46 + i * 7.3) < -0.15) continue;
      if (p.trail.length > 1) {
        ctx.strokeStyle = COLOR_HEX[p.color] || '#FFFFFF'; ctx.lineCap = 'round';
        ctx.globalAlpha = frac * (p.willow ? 0.56 : 0.36); ctx.lineWidth = p.willow ? 1.65 : 1.15;
        ctx.beginPath(); ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (let k = 1; k < p.trail.length; k++) ctx.lineTo(p.trail[k].x, p.trail[k].y);
        ctx.stroke();
      }
      const sp = sprites && sprites[p.color], sz = p.size * (0.28 + frac * 0.42);
      if (sp) { ctx.globalAlpha = clamp(frac * 0.95, 0, 0.82); ctx.drawImage(sp, p.x - sz, p.y - sz, sz * 2, sz * 2); }
    }
    for (const m of meteors) {
      if (m.delay > 0) continue;
      const sp = sprites && sprites[m.color];
      ctx.strokeStyle = COLOR_HEX[m.color] || '#FFFFFF'; ctx.globalAlpha = clamp(m.life, 0, 1) * 0.78; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x - m.vx * 0.14, m.y - m.vy * 0.14); ctx.stroke();
      if (sp) { ctx.globalAlpha = clamp(m.life, 0, 1); ctx.drawImage(sp, m.x - 10, m.y - 10, 20, 20); }
    }
    ctx.restore();

    // HERO PURE-LIGHT SKY SCULPTURES (22 Blessing & Abstract Meme Firework Artworks!)
    drawSkySculptures(ctx, sprites, 1.0);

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
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.52)'; ctx.lineWidth = 2;
      roundRectPath(ctx, 10, 10, w - 20, h - 20, 18); ctx.stroke();
      ctx.restore();

      const cardW = Math.min(342, w - 22), cardH = 104;
      const cardX = cx - cardW * 0.5, cardY = safe.bottom - cardH - 12;
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 20);
      ctx.fillStyle = 'rgba(7, 11, 24, 0.84)'; ctx.fill();
      ctx.strokeStyle = accentCol; ctx.lineWidth = 1.9; ctx.stroke();

      const numW = fillFittedText(ctx, `${curScore.toFixed(2)}`, cardX + 68, cardY + 38, 120, 34, {
        weight: 900, color: accentCol, strokeColor: 'rgba(0,0,0,0.65)', strokeWidth: 4,
      });
      fillFittedText(ctx, '分', cardX + 68 + numW * 0.5 + 10, cardY + 46, 18, 13, { weight: 800, color: '#E2E8F0' });
      fillFittedText(ctx, `超越 ${getBeatPct(curScore)} 玩家`, cardX + 72, cardY + 76, 134, 11.5, { weight: 800, color: '#CBD5E1' });

      const rightCx = cardX + cardW - 102;
      fillFittedText(ctx, `${curSculpture.icon} ${curSculpture.name}`, rightCx, cardY + 28, 176, 16.2, { weight: 900, color: '#FFFFFF' });
      fillFittedText(ctx, curSculpture.blessing, rightCx, cardY + 56, 180, 12.0, { weight: 800, color: '#FEF08A' });
      fillFittedText(ctx, `✨ 祝福图鉴 ${unlockedSet.size}/${TOTAL_GALLERY} · 轻触返回`, rightCx, cardY + 84, 176, 10.5, { weight: 700, color: '#94A3B8' });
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
      ctx.fillStyle = 'rgba(7, 11, 24, 0.68)'; ctx.fill();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.52)'; ctx.lineWidth = 1.3; ctx.stroke();
      fillFittedText(ctx, topTxt, cx, by + 14.5, bw - 14, 11.8, { weight: 800, color: '#FEF08A' });
    }

    let retryBtn = null, posterBtn = null;
    if (!isFeed && phase === 'bloom') {
      const pop = clamp(phaseT / 0.32, 0, 1), easePop = 1 - Math.pow(1 - pop, 3);
      const cardW = Math.min(342, w - 22), cardH = 84;
      const cardX = cx - cardW * 0.5, cardY = safe.bottom - 154 + (1 - easePop) * 18;
      ctx.save(); ctx.globalAlpha = easePop;
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 18);
      ctx.fillStyle = 'rgba(7, 11, 24, 0.84)'; ctx.fill();
      ctx.strokeStyle = accentCol; ctx.lineWidth = 1.7; ctx.stroke();

      const numW = fillFittedText(ctx, `${curScore.toFixed(2)}`, cardX + 64, cardY + 34, 112, 32, {
        weight: 900, color: accentCol, strokeColor: 'rgba(0,0,0,0.6)', strokeWidth: 3.5,
      });
      fillFittedText(ctx, '分', cardX + 64 + numW * 0.5 + 9, cardY + 41, 18, 12.2, { weight: 800, color: '#E2E8F0' });
      fillFittedText(ctx, `${curTier.name} · 超${getBeatPct(curScore)}`, cardX + 68, cardY + 66, 124, 10.5, { weight: 800, color: '#CBD5E1' });

      const rightCx = cardX + cardW - 102;
      const titleStr = isNewUnlock ? `🆕 ${curSculpture.icon} ${curSculpture.name}` : `${curSculpture.icon} ${curSculpture.name}`;
      fillFittedText(ctx, titleStr, rightCx, cardY + 29, 174, 15.6, { weight: 900, color: '#FFFFFF' });
      const subLbl = isNewBest ? `🎉 新纪录 · ${curSculpture.blessing}` : curSculpture.blessing;
      fillFittedText(ctx, subLbl, rightCx, cardY + 58, 180, 11.8, { weight: 800, color: isNewBest ? '#FDE047' : '#FEF08A' });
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
        ctx.fillStyle = 'rgba(15, 23, 42, 0.84)'; ctx.fill();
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
    audio, update, draw, triggerTap,
    reset() { galleryOpen = false; resetAim(false); },
    getState() {
      return {
        phase, phaseT, curScore,
        tier: curTier.name,
        sculptureId: curSculpture.id,
        sculptureName: curSculpture.name,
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
