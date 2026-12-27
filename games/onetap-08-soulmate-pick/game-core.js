import { roundRectPath, fillFittedText } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const PARTNERS = [
  // 9 Female portraits (f1..f9)
  {
    id: 'f1', gender: 'female', genderLabel: '女', src: './assets/f1.jpg',
    name: '林初夏', archetype: '清纯校花白月光', rarity: 'SSR', match: '98.6%',
    verdict: '校园初恋 · 双向奔赴',
    quote: '“图书馆递来一张纸条：同学，能加个微信吗？”',
    tags: ['#白月光', '#温柔治愈', '#初恋感拉满'],
    accent: '#EC4899', bgTint: '#FCE7F3',
  },
  {
    id: 'f2', gender: 'female', genderLabel: '女', src: './assets/f2.jpg',
    name: '沈清墨', archetype: '高冷霸气女总裁', rarity: 'UR', match: '99.4%',
    verdict: '神仙眷侣 · 宠夫天花板',
    quote: '“别加班了，黑卡放桌上，今晚我亲自下厨。”',
    tags: ['#御姐总裁', '#外冷内热', '#事业顶配'],
    accent: '#D97706', bgTint: '#FEF3C7',
  },
  {
    id: 'f3', gender: 'female', genderLabel: '女', src: './assets/f3.jpg',
    name: '糖糖', archetype: '元气软萌甜妹', rarity: 'SR', match: '96.2%',
    verdict: '甜度超标 · 开心果CP',
    quote: '“每天第一口奶茶归你，所有坏情绪统统退散！”',
    tags: ['#元气少女', '#甜度爆表', '#粘人小猫'],
    accent: '#F43F5E', bgTint: '#FFE4E6',
  },
  {
    id: 'f4', gender: 'female', genderLabel: '女', src: './assets/f4.jpg',
    name: '柳如烟', archetype: '仙气古风汉服美人', rarity: 'UR', match: '99.1%',
    verdict: '三生情缘 · 画中仙侣',
    quote: '“执扇回眸一笑，愿与君共赏人间万千风月。”',
    tags: ['#古风仙女', '#气质绝尘', '#一眼万年'],
    accent: '#0D9488', bgTint: '#CCFBF1',
  },
  {
    id: 'f5', gender: 'female', genderLabel: '女', src: './assets/f5.jpg',
    name: '陆飒', archetype: '飒爽机车酷御姐', rarity: 'SSR', match: '97.8%',
    verdict: '高燃契合 · 奔赴山海',
    quote: '“头盔给你戴好，抱紧我，带你去海边看日出！”',
    tags: ['#机车酷姐', '#直球偏爱', '#拉风CP'],
    accent: '#9333EA', bgTint: '#F3E8FF',
  },
  {
    id: 'f6', gender: 'female', genderLabel: '女', src: './assets/f6.jpg',
    name: '苏晚', archetype: '优雅小提琴女神', rarity: 'SSR', match: '98.2%',
    verdict: '灵魂共振 · 浪漫至死',
    quote: '“独奏会第一排永远空着，那是只留给你的位子。”',
    tags: ['#艺术女神', '#温柔知性', '#氛围感'],
    accent: '#B45309', bgTint: '#FEF3C7',
  },
  {
    id: 'f7', gender: 'female', genderLabel: '女', src: './assets/f7.jpg',
    name: '程小夏', archetype: '阳光活力网球少女', rarity: 'SR', match: '95.9%',
    verdict: '青春满格 · 元气拍档',
    quote: '“赢了这局请我吃冰激凌，输了你也得请！”',
    tags: ['#元气运动', '#爱笑女生', '#活力满满'],
    accent: '#0284C7', bgTint: '#E0F2FE',
  },
  {
    id: 'f8', gender: 'female', genderLabel: '女', src: './assets/f8.jpg',
    name: '顾玫瑰', archetype: '红裙豪门千金', rarity: 'UR', match: '99.7%',
    verdict: '天作之合 · 顶配良缘',
    quote: '“满城玫瑰我都不看，偏偏只对你一人心动。”',
    tags: ['#明艳千金', '#天生一对', '#欧气爆棚'],
    accent: '#BE123C', bgTint: '#FFE4E6',
  },
  {
    id: 'f9', gender: 'female', genderLabel: '女', src: './assets/f9.jpg',
    name: '翠花姐', archetype: '手握十栋楼包租婆', rarity: 'EGG', match: '100%',
    verdict: '隐藏彩蛋 · 少奋斗三十年!',
    quote: '“房租全免！明天去领证，那三栋楼直接写你名！”',
    tags: ['#隐藏SSR', '#收租自由', '#全网羡慕'],
    accent: '#EA580C', bgTint: '#FFEDD5',
  },

  // 9 Male portraits (m1..m9)
  {
    id: 'm1', gender: 'male', genderLabel: '男', src: './assets/m1.jpg',
    name: '陆沉', archetype: '高冷西装霸道总裁', rarity: 'UR', match: '99.6%',
    verdict: '宿命偏爱 · 顶级宠溺',
    quote: '“天凉了，购物车我清空了，顺便把民政局约了。”',
    tags: ['#霸总天花板', '#唯独宠你', '#高冷深情'],
    accent: '#1D4ED8', bgTint: '#DBEAFE',
  },
  {
    id: 'm2', gender: 'male', genderLabel: '男', src: './assets/m2.jpg',
    name: '周屿', archetype: '阳光校园校草学长', rarity: 'SSR', match: '98.4%',
    verdict: '青春悸动 · 满眼是你',
    quote: '“刚打完球路过你班门口，其实我是专门来看你的。”',
    tags: ['#阳光校草', '#少年感', '#暗恋成真'],
    accent: '#0284C7', bgTint: '#E0F2FE',
  },
  {
    id: 'm3', gender: 'male', genderLabel: '男', src: './assets/m3.jpg',
    name: '谢清风', archetype: '白衣古风清冷剑客', rarity: 'UR', match: '99.2%',
    verdict: '红尘相守 · 护你周全',
    quote: '“一剑霜寒十四州，唯独舍不得让你受半点委屈。”',
    tags: ['#古风美男', '#剑骨柔情', '#绝世深情'],
    accent: '#0F766E', bgTint: '#CCFBF1',
  },
  {
    id: 'm4', gender: 'male', genderLabel: '男', src: './assets/m4.jpg',
    name: '萧野', archetype: '皮衣机车痞帅酷哥', rarity: 'SSR', match: '97.5%',
    verdict: '野性专一 · 双向沦陷',
    quote: '“别人都说我桀骜难驯，可你一皱眉我就认输。”',
    tags: ['#痞帅酷哥', '#反差萌', '#专属偏爱'],
    accent: '#7C3AED', bgTint: '#EDE9FE',
  },
  {
    id: 'm5', gender: 'male', genderLabel: '男', src: './assets/m5.jpg',
    name: '顾言', archetype: '温柔金丝眼镜医生', rarity: 'SSR', match: '98.8%',
    verdict: '心跳同频 · 细水长流',
    quote: '“听诊器放这儿——心跳这么快，是不是喜欢我？”',
    tags: ['#斯文败类', '#温柔细心', '#安全感MAX'],
    accent: '#0369A1', bgTint: '#E0F2FE',
  },
  {
    id: 'm6', gender: 'male', genderLabel: '男', src: './assets/m6.jpg',
    name: '温小年', archetype: '暖心咖啡奶狗少年', rarity: 'SR', match: '96.8%',
    verdict: '治愈系CP · 满糖日常',
    quote: '“拉花练了八十遍，今天终于画出你的笑脸啦！”',
    tags: ['#暖心奶狗', '#会做甜品', '#情绪价值'],
    accent: '#B45309', bgTint: '#FEF3C7',
  },
  {
    id: 'm7', gender: 'male', genderLabel: '男', src: './assets/m7.jpg',
    name: '秦烈', archetype: '阳光健硕健身男神', rarity: 'SR', match: '95.6%',
    verdict: '荷尔蒙爆棚 · 绝对守护',
    quote: '“安全感拉满，逛街走累了我单手就能扛你回家！”',
    tags: ['#自律男神', '#男友力MAX', '#阳光硬朗'],
    accent: '#DC2626', bgTint: '#FEE2E2',
  },
  {
    id: 'm8', gender: 'male', genderLabel: '男', src: './assets/m8.jpg',
    name: '凌霄', archetype: '舞台摇滚吉他男神', rarity: 'UR', match: '99.3%',
    verdict: '万众瞩目 · 偏爱唯一',
    quote: '“聚光灯下万人尖叫，我的情歌永远只唱给你听。”',
    tags: ['#舞台王者', '#神颜主唱', '#浪漫封神'],
    accent: '#9333EA', bgTint: '#F3E8FF',
  },
  {
    id: 'm9', gender: 'male', genderLabel: '男', src: './assets/m9.jpg',
    name: '码神阿杰', archetype: '手搓金币暴富极客', rarity: 'EGG', match: '100%',
    verdict: '隐藏彩蛋 · 财富自由起飞!',
    quote: '“代码刚写完公司上市了，副卡密码是你生日随便刷！”',
    tags: ['#隐藏SSR', '#暴富极客', '#全网锦鲤'],
    accent: '#D97706', bgTint: '#FEF3C7',
  },
];

export const FILTER_MODES = [
  { id: 'all', label: '💞 男女混闪' },
  { id: 'female', label: '👧 只选女友' },
  { id: 'male', label: '👦 只选男友' },
];

const RARITY_STYLE = {
  UR: { label: '✨ UR · 顶配绝世良缘', bg1: '#F59E0B', bg2: '#EA580C', text: '#FFFFFF', ring: '#FBBF24' },
  SSR: { label: '💖 SSR · 心动天花板', bg1: '#EC4899', bg2: '#DB2777', text: '#FFFFFF', ring: '#F472B6' },
  SR: { label: '🌸 SR · 高甜宝藏伴侣', bg1: '#8B5CF6', bg2: '#6366F1', text: '#FFFFFF', ring: '#A78BFA' },
  EGG: { label: '👑 隐藏彩蛋 · 财富自由', bg1: '#EF4444', bg2: '#F59E0B', text: '#FFFFFF', ring: '#FDE047' },
};

export function createSoulmateCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'clock_tick', 'slowmo_whoosh', 'jade_jackpot',
    'base:click', 'base:win', 'base:coin', 'base:giggle', 'base:pop',
  ]);

  // Preload all 18 portrait images
  const images = new Map();
  if (typeof Image !== 'undefined') {
    for (const p of PARTNERS) {
      const img = new Image();
      img.decoding = 'async';
      img.src = p.src;
      images.set(p.id, img);
    }
  }

  let mode = 'all'; // 'all' | 'female' | 'male'
  let pool = [];
  let cursor = 0;
  let phase = 'flash'; // 'flash' | 'lock' | 'result'
  let phaseT = 0;
  let elapsed = 0;
  let flipTimer = 0;
  let flipCount = 0;

  // Deceleration steps on tap
  let lockSteps = [];
  let lockStepIdx = 0;
  let lockStepTimer = 0;
  let targetPartner = null;
  let lastPickedId = null;

  // Juice & FX
  let flashAlpha = 0;
  let cardPop = 0;
  let shockwaveR = 0;
  let shockwaveAlpha = 0;
  let revealEase = 0;
  const unlockedSet = new Set();
  const particles = [];
  const bgHearts = [];

  for (let i = 0; i < 16; i++) {
    bgHearts.push({
      x: Math.random(),
      y: Math.random(),
      s: 8 + Math.random() * 14,
      vy: 0.015 + Math.random() * 0.025,
      sway: Math.random() * Math.PI * 2,
      alpha: 0.08 + Math.random() * 0.14,
      color: i % 3 === 0 ? '#F43F5E' : i % 3 === 1 ? '#EC4899' : '#FB923C',
    });
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function rebuildPool() {
    if (mode === 'female') {
      pool = shuffle(PARTNERS.filter((p) => p.gender === 'female'));
    } else if (mode === 'male') {
      pool = shuffle(PARTNERS.filter((p) => p.gender === 'male'));
    } else {
      // Interleave female & male so every single flash alternates gender visibly!
      const fs = shuffle(PARTNERS.filter((p) => p.gender === 'female'));
      const ms = shuffle(PARTNERS.filter((p) => p.gender === 'male'));
      pool = [];
      const n = Math.max(fs.length, ms.length);
      for (let i = 0; i < n; i++) {
        if (fs[i]) pool.push(fs[i]);
        if (ms[i]) pool.push(ms[i]);
      }
    }
    cursor = 0;
  }

  function pickFinalPartner() {
    const candidates = pool.filter((p) => p.id !== lastPickedId);
    const list = candidates.length ? candidates : pool;
    // Slight weighting so UR/SSR/EGG feel super exciting and balanced
    const weights = list.map((p) => {
      if (p.rarity === 'EGG') return 1.05;
      if (p.rarity === 'UR') return 1.15;
      if (p.rarity === 'SSR') return 1.2;
      return 1.0;
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < list.length; i++) {
      r -= weights[i];
      if (r <= 0) return list[i];
    }
    return list[list.length - 1];
  }

  function startFlashing() {
    rebuildPool();
    phase = 'flash';
    phaseT = 0;
    flipTimer = 0;
    flipCount = 0;
    targetPartner = null;
    revealEase = 0;
    cardPop = 0;
    flashAlpha = 0;
    shockwaveAlpha = 0;
    particles.length = 0;
  }

  function setMode(nextMode) {
    if (mode === nextMode && phase === 'flash') return;
    mode = nextMode;
    audio.play('base:click', 0.65, 1.15);
    startFlashing();
  }

  function spawnConfetti(cx, cy, isEgg) {
    const colors = isEgg
      ? ['#FACC15', '#F97316', '#EF4444', '#FDE047', '#FFFFFF']
      : ['#F43F5E', '#EC4899', '#FBBF24', '#FB7185', '#C084FC', '#FFFFFF'];
    for (let i = 0; i < 44; i++) {
      const ang = (Math.PI * 2 * i) / 44 + (Math.random() - 0.5) * 0.3;
      const spd = 110 + Math.random() * 260;
      particles.push({
        x: cx + (Math.random() - 0.5) * 40,
        y: cy + (Math.random() - 0.5) * 40,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        size: 5 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        life: 0.9 + Math.random() * 0.7,
        maxLife: 1.5,
        color: colors[i % colors.length],
        kind: i % 3 === 0 ? 'heart' : i % 3 === 1 ? 'star' : 'confetti',
      });
    }
  }

  function triggerTap(lastLayout) {
    if (phase === 'flash') {
      phase = 'lock';
      phaseT = 0;
      targetPartner = pickFinalPartner();
      lastPickedId = targetPartner.id;

      // 4 rapid decelerating flips landing cleanly on targetPartner
      const targetIdx = Math.max(0, pool.findIndex((p) => p.id === targetPartner.id));
      const steps = [0.052, 0.075, 0.105, 0.145];
      lockSteps = steps;
      lockStepIdx = 0;
      lockStepTimer = 0;
      // Align cursor so that after `steps.length` advances, cursor lands exactly on targetIdx
      cursor = (targetIdx - steps.length + pool.length * 10) % pool.length;

      flashAlpha = 0.45;
      audio.play('slowmo_whoosh', 0.72, 1.15);
      return true;
    }
    if (phase === 'result' && phaseT >= 0.35) {
      audio.play('base:pop', 0.65, 1.12);
      startFlashing();
      return true;
    }
    return false;
  }

  function update(dt, lastLayout) {
    const step = Math.min(dt, 0.05);
    elapsed += step;
    phaseT += step;

    for (const h of bgHearts) {
      h.y -= h.vy * step;
      if (h.y < -0.08) {
        h.y = 1.08;
        h.x = Math.random();
      }
    }

    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - step * 2.4);
    if (cardPop > 0) cardPop = Math.max(0, cardPop - step * 3.8);
    if (shockwaveAlpha > 0) {
      shockwaveR += step * 480;
      shockwaveAlpha = Math.max(0, shockwaveAlpha - step * 1.9);
    }

    if (phase === 'flash') {
      flipTimer += step;
      const interval = isFeed ? 0.075 : 0.064; // ~15.6 portraits/sec in Detail!
      if (flipTimer >= interval) {
        flipTimer -= interval;
        cursor = (cursor + 1) % pool.length;
        flipCount++;
        if (!isFeed && flipCount % 3 === 0) {
          audio.play('clock_tick', 0.24, 1.15 + (flipCount % 4) * 0.06);
        }
      }
    } else if (phase === 'lock') {
      lockStepTimer += step;
      const dur = lockSteps[lockStepIdx] || 0.12;
      if (lockStepTimer >= dur) {
        lockStepTimer = 0;
        cursor = (cursor + 1) % pool.length;
        lockStepIdx++;
        if (lockStepIdx >= lockSteps.length) {
          // LOCKED IN!
          phase = 'result';
          phaseT = 0;
          unlockedSet.add(targetPartner.id);
          flashAlpha = 0.82;
          cardPop = 1.0;
          shockwaveR = 40;
          shockwaveAlpha = 0.9;
          const cx = lastLayout ? lastLayout.cardCx : 195;
          const cy = lastLayout ? lastLayout.cardCy : 290;
          spawnConfetti(cx, cy, targetPartner.rarity === 'EGG');
          if (targetPartner.rarity === 'EGG') {
            audio.play('base:coin', 0.85, 1.0);
            setTimeout(() => audio.play('base:giggle', 0.72, 1.05), 110);
          } else if (targetPartner.rarity === 'UR' || targetPartner.rarity === 'SSR') {
            audio.play('jade_jackpot', 0.85, 1.02);
          } else {
            audio.play('base:win', 0.78, 1.06);
          }
        } else {
          audio.play('clock_tick', 0.52, 1.02 + lockStepIdx * 0.1);
        }
      }
    } else if (phase === 'result') {
      revealEase = clamp(phaseT / 0.28, 0, 1);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= step;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += 320 * step;
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.rot += p.vrot * step;
    }
  }

  function drawHeartPath(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.35);
    ctx.bezierCurveTo(x - s * 0.55, y - s * 0.1, x - s * 0.55, y - s * 0.65, x, y - s * 0.25);
    ctx.bezierCurveTo(x + s * 0.55, y - s * 0.65, x + s * 0.55, y - s * 0.1, x, y + s * 0.35);
    ctx.closePath();
  }

  function drawPortraitCard(ctx, partner, cx, cy, photoS, opts = {}) {
    const {
      scale = 1,
      rot = 0,
      alpha = 1,
      caption = '',
      borderColor = '#FFFFFF',
      glowColor = 'rgba(244, 63, 94, 0.26)',
      showShutterMarks = false,
      badge = null,
    } = opts;

    const pad = Math.round(photoS * 0.045);
    const captionH = Math.round(photoS * 0.19);
    const cardW = photoS + pad * 2;
    const cardH = photoS + pad + captionH;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    // Soft studio drop shadow
    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    roundRectPath(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, 20);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

    // Crisp outer border
    roundRectPath(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, 20);
    ctx.lineWidth = 3;
    ctx.strokeStyle = borderColor;
    ctx.stroke();

    // Inner clipped square portrait
    const px = -photoS * 0.5;
    const py = -cardH * 0.5 + pad;
    ctx.save();
    roundRectPath(ctx, px, py, photoS, photoS, 14);
    ctx.clip();

    const img = images.get(partner.id);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, px, py, photoS, photoS);
    } else {
      const g = ctx.createLinearGradient(px, py, px + photoS, py + photoS);
      g.addColorStop(0, partner.bgTint || '#FCE7F3');
      g.addColorStop(1, '#FFFFFF');
      ctx.fillStyle = g;
      ctx.fillRect(px, py, photoS, photoS);
    }

    // Subtle glossy corner highlight
    const sheen = ctx.createLinearGradient(px, py, px + photoS * 0.6, py + photoS * 0.55);
    sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(px, py, photoS, photoS);

    // Camera viewfinder brackets while rapidly flashing!
    if (showShutterMarks) {
      const m = 12;
      const len = 18;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      // 4 corners
      ctx.beginPath();
      ctx.moveTo(px + m, py + m + len); ctx.lineTo(px + m, py + m); ctx.lineTo(px + m + len, py + m);
      ctx.moveTo(px + photoS - m - len, py + m); ctx.lineTo(px + photoS - m, py + m); ctx.lineTo(px + photoS - m, py + m + len);
      ctx.moveTo(px + m, py + photoS - m - len); ctx.lineTo(px + m, py + photoS - m); ctx.lineTo(px + m + len, py + photoS - m);
      ctx.moveTo(px + photoS - m - len, py + photoS - m); ctx.lineTo(px + photoS - m, py + photoS - m); ctx.lineTo(px + photoS - m, py + photoS - m - len);
      ctx.stroke();

      // Gender flash badge top-right inside frame
      const gTag = partner.gender === 'female' ? '♀ 女神' : '♂ 男神';
      const gBg = partner.gender === 'female' ? 'rgba(236, 72, 153, 0.88)' : 'rgba(37, 99, 235, 0.88)';
      roundRectPath(ctx, px + photoS - 66, py + 10, 56, 22, 11);
      ctx.fillStyle = gBg;
      ctx.fill();
      fillFittedText(ctx, gTag, px + photoS - 38, py + 21, 50, 11, {
        weight: 900,
        color: '#FFFFFF',
      });
    }

    // Rarity stamp top-left on locked result (never overlaps face center!)
    if (badge) {
      const bw = 74;
      const bh = 24;
      roundRectPath(ctx, px + 8, py + 8, bw, bh, 12);
      const bg = ctx.createLinearGradient(px + 8, py + 8, px + 8 + bw, py + 8 + bh);
      bg.addColorStop(0, badge.bg1);
      bg.addColorStop(1, badge.bg2);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      fillFittedText(ctx, partner.rarity === 'EGG' ? '👑彩蛋' : `✨${partner.rarity}`, px + 8 + bw * 0.5, py + 20, bw - 8, 12, {
        weight: 900,
        color: '#FFFFFF',
      });
    }

    ctx.restore(); // end clip

    // Polaroid caption strip at bottom of card
    const capY = py + photoS + captionH * 0.5;
    fillFittedText(ctx, caption, 0, capY, cardW - 18, 15, {
      weight: 900,
      color: '#1F2937',
    });

    ctx.restore();
    return { cardW, cardH };
  }

  function wrapLines(ctx, text, maxW) {
    const chars = Array.from(text);
    const lines = [];
    let cur = '';
    for (const ch of chars) {
      const test = cur + ch;
      if (ctx.measureText(test).width > maxW && cur.length > 0) {
        lines.push(cur);
        cur = ch;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const availH = safe.bottom - safe.top;
    const curPartner = pool[cursor] || PARTNERS[0];
    const prevPartner = pool[(cursor - 1 + pool.length) % pool.length] || PARTNERS[1];
    const nextPartner = pool[(cursor + 1) % pool.length] || PARTNERS[2];

    // 1. Bright Romantic Studio Backdrop
    const bg = ctx.createLinearGradient(0, 0, w, h);
    if (phase === 'result' && targetPartner && targetPartner.rarity === 'EGG') {
      bg.addColorStop(0, '#FFFBEB');
      bg.addColorStop(0.55, '#FEF3C7');
      bg.addColorStop(1, '#FFEDD5');
    } else {
      bg.addColorStop(0, '#FFF5F7');
      bg.addColorStop(0.5, '#FCE7F3');
      bg.addColorStop(1, '#FDF2F8');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle radial spotlight behind center card
    const rad = ctx.createRadialGradient(cx, safe.top + availH * 0.42, 20, cx, safe.top + availH * 0.42, w * 0.72);
    rad.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
    rad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);

    // Floating soft bokeh hearts
    for (const bh of bgHearts) {
      const hx = bh.x * w + Math.sin(elapsed * 1.4 + bh.sway) * 14;
      const hy = bh.y * h;
      ctx.save();
      ctx.globalAlpha = bh.alpha;
      ctx.fillStyle = bh.color;
      drawHeartPath(ctx, hx, hy, bh.s);
      ctx.fill();
      ctx.restore();
    }

    // 2. Layout computation (strict zero-overlap across Feed & Detail!)
    const topContentY = opts.topContentY != null ? opts.topContentY : safe.top + 88;
    const bottomLimitY = opts.bottomLimitY != null ? opts.bottomLimitY : safe.bottom - 66;
    const usableH = Math.max(240, bottomLimitY - topContentY);

    const photoS = Math.round(clamp(
      Math.min(w * (isFeed ? 0.56 : 0.60), usableH * (phase === 'result' ? 0.50 : 0.56)),
      154,
      238,
    ));
    const pad = Math.round(photoS * 0.045);
    const captionH = Math.round(photoS * 0.19);
    const cardH = photoS + pad + captionH;

    // Smoothly rise card when result card appears underneath
    const restCy = topContentY + usableH * 0.46;
    const resultCy = topContentY + 28 + cardH * 0.5;
    const easeOut = 1 - Math.pow(1 - revealEase, 3);
    const cardCy = restCy + (resultCy - restCy) * easeOut;

    // 3. Speed rays & peeking neighbor portraits while flashing!
    if (phase === 'flash' || phase === 'lock') {
      // Dynamic pastel energy sunburst behind flashing cards
      ctx.save();
      ctx.translate(cx, cardCy);
      ctx.rotate(elapsed * (phase === 'flash' ? 0.9 : 0.35));
      for (let i = 0; i < 12; i++) {
        ctx.rotate((Math.PI * 2) / 12);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-18, -photoS * 0.95);
        ctx.lineTo(18, -photoS * 0.95);
        ctx.closePath();
        ctx.fillStyle = i % 2 === 0 ? 'rgba(244, 114, 182, 0.10)' : 'rgba(251, 191, 36, 0.09)';
        ctx.fill();
      }
      ctx.restore();

      // Peeking left & right neighbor portraits for juicy rapid-roulette feel!
      const sideOffset = photoS * 0.54;
      const sideScale = 0.72;
      drawPortraitCard(ctx, prevPartner, cx - sideOffset, cardCy + 10, photoS, {
        scale: sideScale,
        rot: -0.13,
        alpha: 0.52,
        caption: prevPartner.archetype,
        borderColor: 'rgba(255,255,255,0.85)',
        glowColor: 'rgba(236,72,153,0.12)',
      });
      drawPortraitCard(ctx, nextPartner, cx + sideOffset, cardCy + 10, photoS, {
        scale: sideScale,
        rot: 0.13,
        alpha: 0.52,
        caption: nextPartner.archetype,
        borderColor: 'rgba(255,255,255,0.85)',
        glowColor: 'rgba(59,130,246,0.12)',
      });
    }

    // 4. Shockwave ring on lock-in
    if (shockwaveAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = shockwaveAlpha;
      ctx.beginPath();
      ctx.arc(cx, cardCy, shockwaveR, 0, Math.PI * 2);
      ctx.lineWidth = 6;
      const rStyle = targetPartner ? RARITY_STYLE[targetPartner.rarity] : RARITY_STYLE.SSR;
      ctx.strokeStyle = rStyle.ring;
      ctx.stroke();
      ctx.restore();
    }

    // 5. Headline cleanly above card
    const headY = topContentY + 8;
    if (phase === 'flash') {
      fillFittedText(ctx, '⚡ 高速闪现中 · 点一下锁定命定伴侣!', cx, headY, w - 28, isFeed ? 14 : 15, {
        weight: 900,
        color: '#BE185D',
      });
    } else if (phase === 'lock') {
      fillFittedText(ctx, '📸 咔嚓！正在锁定你的命中伴侣……', cx, headY, w - 28, 15, {
        weight: 900,
        color: '#EA580C',
      });
    } else if (targetPartner) {
      const titleLine = targetPartner.rarity === 'EGG'
        ? '🎉 欧皇炸裂！触发隐藏富豪彩蛋！'
        : '💘 官宣成功！这就是你的命中伴侣！';
      fillFittedText(ctx, titleLine, cx, headY, w - 28, isFeed ? 14.5 : 15.5, {
        weight: 900,
        color: targetPartner.rarity === 'EGG' ? '#C2410C' : '#BE123C',
      });
    }

    // 6. Central Hero Polaroid Card
    const pulseScale = phase === 'flash'
      ? 1 + Math.sin(elapsed * 26) * 0.018
      : phase === 'result'
        ? 1 + cardPop * 0.13
        : 1.03;
    const cardRot = phase === 'flash' ? Math.sin(elapsed * 19) * 0.018 : 0;
    const rStyle = phase === 'result' && targetPartner ? RARITY_STYLE[targetPartner.rarity] : null;
    const captionText = phase === 'result' && targetPartner
      ? `${targetPartner.archetype} · ${targetPartner.name}`
      : `⚡ 缘分匹配中… ${curPartner.gender === 'female' ? '♀' : '♂'} ${curPartner.archetype}`;

    drawPortraitCard(ctx, phase === 'result' && targetPartner ? targetPartner : curPartner, cx, cardCy, photoS, {
      scale: pulseScale,
      rot: cardRot,
      alpha: 1,
      caption: captionText,
      borderColor: rStyle ? rStyle.ring : '#FFFFFF',
      glowColor: rStyle ? 'rgba(245, 158, 11, 0.36)' : 'rgba(244, 63, 94, 0.28)',
      showShutterMarks: phase !== 'result',
      badge: rStyle,
    });

    // 7. Destiny Result Card strictly BELOW the Polaroid (zero face overlap!)
    const cardBottomY = cardCy + cardH * 0.5;
    if (phase === 'result' && targetPartner && revealEase > 0.05) {
      const infoTop = cardBottomY + 12;
      const infoH = Math.min(isFeed ? 104 : 124, Math.max(88, bottomLimitY - infoTop - 8));
      const infoW = Math.min(w - 28, 344);
      const infoX = (w - infoW) * 0.5;

      ctx.save();
      ctx.globalAlpha = easeOut;
      ctx.translate(0, (1 - easeOut) * 18);

      // Card surface
      ctx.save();
      ctx.shadowColor = 'rgba(190, 24, 93, 0.14)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 6;
      roundRectPath(ctx, infoX, infoTop, infoW, infoH, 18);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.fill();
      ctx.restore();

      roundRectPath(ctx, infoX, infoTop, infoW, infoH, 18);
      ctx.lineWidth = 2;
      ctx.strokeStyle = targetPartner.accent;
      ctx.stroke();

      // Row 1: Match Score + Verdict Pill
      const row1Y = infoTop + 22;
      fillFittedText(
        ctx,
        `💘 契合度 ${targetPartner.match}  ·  ${targetPartner.verdict}`,
        cx,
        row1Y,
        infoW - 22,
        isFeed ? 13.5 : 14.5,
        { weight: 900, color: targetPartner.accent },
      );

      // Divider
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(infoX + 18, infoTop + 38);
      ctx.lineTo(infoX + infoW - 18, infoTop + 38);
      ctx.stroke();

      // Row 2: 1-2 line witty quote
      ctx.font = `700 ${isFeed ? 12.5 : 13.5}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      const lines = wrapLines(ctx, targetPartner.quote, infoW - 30);
      const quoteStartY = infoTop + (lines.length > 1 ? 54 : 60);
      ctx.fillStyle = '#374151';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < Math.min(2, lines.length); i++) {
        ctx.fillText(lines[i], cx, quoteStartY + i * 19);
      }

      // Row 3: Trait tags (when space permits, e.g. Detail view)
      if (infoH >= 106) {
        const tagY = infoTop + infoH - 18;
        fillFittedText(ctx, targetPartner.tags.join('   '), cx, tagY, infoW - 24, 11.5, {
          weight: 800,
          color: '#9D174D',
        });
      }

      ctx.restore();
    } else if (phase === 'flash' && !isFeed) {
      // Subtle anticipation strip below card during flashing
      const tipY = Math.min(bottomLimitY - 18, cardBottomY + 26);
      fillFittedText(
        ctx,
        `含 18 位高颜值男女神 + 2 位隐藏彩蛋 · 一键定缘`,
        cx,
        tipY,
        w - 32,
        12.5,
        { weight: 800, color: '#9D174D' },
      );
    }

    // 8. Celebration Particles
    for (const p of particles) {
      const a = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.kind === 'heart') {
        drawHeartPath(ctx, 0, 0, p.size * 1.45);
        ctx.fill();
      } else if (p.kind === 'star') {
        ctx.beginPath();
        for (let k = 0; k < 5; k++) {
          const a1 = (k * 4 * Math.PI) / 5 - Math.PI / 2;
          const r = p.size * 0.9;
          if (k === 0) ctx.moveTo(Math.cos(a1) * r, Math.sin(a1) * r);
          else ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
      }
      ctx.restore();
    }

    // 9. Camera Shutter Flash Overlay
    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    return { cardCx: cx, cardCy, cardBottomY, photoS };
  }

  // Initialize first pool immediately
  rebuildPool();

  return {
    audio,
    update,
    draw,
    triggerTap,
    setMode,
    reset: startFlashing,
    getState() {
      return {
        phase,
        phaseT,
        mode,
        targetPartner,
        unlockedCount: unlockedSet.size,
        totalCount: PARTNERS.length,
      };
    },
  };
}
