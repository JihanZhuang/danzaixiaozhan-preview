/**
 * 《心动来电 · 盲盒视频相亲》
 * Full-screen animated smartphone Video Call with:
 * - Animated ringing equalizer waves + silky shutter flash across 36 companions
 * - 28% Hilarious "半路截胡 (Photobomb!)" animated skit: connects briefly to a UR crush,
 *   then an absurd meme legend slams into frame and shoves them off-screen while your PiP face snaps 😍 -> 🤯!
 * - Living character-themed animated VFX (sakura petals, raining gold coins, anime lightning, spotlight bounce)
 * - Ultra-minimal text, crisp vector icons, and sleek `x/36` collection progress pill!
 */
import { roundRectPath, fillFittedText, createJuice } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';
import { drawPhoneIcon, drawRefreshIcon, drawReactionAvatar } from '../../shared/onetap-icons.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const PARTNERS = [
  // 9 Female Humans
  { id: 'f1', cat: 'female', tag: 'SSR', tagCol: '#EC4899', src: './assets/f1.jpg', name: '校花 · 林初夏', line: '“图书馆给你占好座啦”', mood: 'love', fx: 'petal' },
  { id: 'f2', cat: 'female', tag: 'UR', tagCol: '#F59E0B', src: './assets/f2.jpg', name: '女总裁 · 沈清墨', line: '“黑卡放桌上，别加班了”', mood: 'money', fx: 'coin' },
  { id: 'f3', cat: 'female', tag: 'SR', tagCol: '#F43F5E', src: './assets/f3.jpg', name: '甜妹 · 糖糖', line: '“第一口奶茶留给你！”', mood: 'love', fx: 'heart' },
  { id: 'f4', cat: 'female', tag: 'UR', tagCol: '#0D9488', src: './assets/f4.jpg', name: '古风美人 · 柳如烟', line: '“愿与君共赏风月”', mood: 'love', fx: 'petal' },
  { id: 'f5', cat: 'female', tag: 'SSR', tagCol: '#9333EA', src: './assets/f5.jpg', name: '机车御姐 · 陆飒', line: '“戴好头盔，带你去看海”', mood: 'star', fx: 'spark' },
  { id: 'f6', cat: 'female', tag: 'SSR', tagCol: '#B45309', src: './assets/f6.jpg', name: '提琴女神 · 苏晚', line: '“第一排永远只留给你”', mood: 'love', fx: 'petal' },
  { id: 'f7', cat: 'female', tag: 'SR', tagCol: '#0284C7', src: './assets/f7.jpg', name: '网球少女 · 程小夏', line: '“打完球请你吃冰激凌！”', mood: 'laugh', fx: 'heart' },
  { id: 'f8', cat: 'female', tag: 'UR', tagCol: '#BE123C', src: './assets/f8.jpg', name: '红裙千金 · 顾玫瑰', line: '“满城玫瑰，只对你心动”', mood: 'love', fx: 'petal' },
  { id: 'f9', cat: 'egg', tag: '彩蛋', tagCol: '#EA580C', src: './assets/f9.jpg', name: '十栋楼 · 包租婆', line: '“明天领证，三栋楼写你名”', mood: 'money', fx: 'coin' },

  // 9 Male Humans
  { id: 'm1', cat: 'male', tag: 'UR', tagCol: '#2563EB', src: './assets/m1.jpg', name: '霸总 · 陆沉', line: '“购物车清空了，下来领证”', mood: 'money', fx: 'coin' },
  { id: 'm2', cat: 'male', tag: 'SSR', tagCol: '#0284C7', src: './assets/m2.jpg', name: '校草 · 周屿', line: '“打完球顺路来看你”', mood: 'love', fx: 'heart' },
  { id: 'm3', cat: 'male', tag: 'UR', tagCol: '#0F766E', src: './assets/m3.jpg', name: '白衣剑客 · 谢清风', line: '“御剑给你买糖炒栗子”', mood: 'star', fx: 'petal' },
  { id: 'm4', cat: 'male', tag: 'SSR', tagCol: '#7C3AED', src: './assets/m4.jpg', name: '机车酷哥 · 萧野', line: '“你一皱眉我就认输”', mood: 'love', fx: 'spark' },
  { id: 'm5', cat: 'male', tag: 'SSR', tagCol: '#0369A1', src: './assets/m5.jpg', name: '眼镜医生 · 顾言', line: '“心跳这么快，想我了？”', mood: 'love', fx: 'heart' },
  { id: 'm6', cat: 'male', tag: 'SR', tagCol: '#B45309', src: './assets/m6.jpg', name: '咖啡奶狗 · 温小年', line: '“今天拉花画了你的笑脸”', mood: 'love', fx: 'heart' },
  { id: 'm7', cat: 'male', tag: 'SR', tagCol: '#DC2626', src: './assets/m7.jpg', name: '健身男神 · 秦烈', line: '“逛累了我单手扛你回家”', mood: 'star', fx: 'spark' },
  { id: 'm8', cat: 'male', tag: 'UR', tagCol: '#9333EA', src: './assets/m8.jpg', name: '摇滚主唱 · 凌霄', line: '“下一首情歌只唱给你”', mood: 'star', fx: 'bolt' },
  { id: 'm9', cat: 'egg', tag: '彩蛋', tagCol: '#D97706', src: './assets/m9.jpg', name: '暴富极客 · 阿杰', line: '“刚上市，副卡随便刷”', mood: 'money', fx: 'coin' },

  // 9 Anime & Pocket-Monster Classics
  { id: 'a1', cat: 'acg', tag: '次元', tagCol: '#EAB308', src: './assets/a1.jpg', name: '电鼠皮卡', line: '“皮卡！家里终身免电费”', mood: 'star', fx: 'bolt' },
  { id: 'a2', cat: 'acg', tag: '次元', tagCol: '#0EA5E9', src: './assets/a2.jpg', name: '抱头呆鸭', line: '“嘎？？一起发呆六小时”', mood: 'shock', fx: 'comic' },
  { id: 'a3', cat: 'acg', tag: '次元', tagCol: '#0D9488', src: './assets/a3.jpg', name: '圆肚大卡', line: '“冬天暖床，饭团管饱就行”', mood: 'laugh', fx: 'heart' },
  { id: 'a4', cat: 'acg', tag: '次元', tagCol: '#F97316', src: './assets/a4.jpg', name: '火焰小龙', line: '“半夜饿了现场给你烤串”', mood: 'star', fx: 'spark' },
  { id: 'a5', cat: 'acg', tag: '次元', tagCol: '#06B6D4', src: './assets/a5.jpg', name: '白毛机甲战姬', line: '“早八30秒精准空投工位”', mood: 'star', fx: 'bolt' },
  { id: 'a6', cat: 'acg', tag: '次元', tagCol: '#8B5CF6', src: './assets/a6.jpg', name: '猫耳小魔女', line: '“把你甲方变成小青蛙啦”', mood: 'star', fx: 'spark' },
  { id: 'a7', cat: 'acg', tag: '次元', tagCol: '#F59E0B', src: './assets/a7.jpg', name: '金发赛亚战神', line: '“谁惹你我带他飞出银河”', mood: 'star', fx: 'bolt' },
  { id: 'a8', cat: 'acg', tag: '次元', tagCol: '#0284C7', src: './assets/a8.jpg', name: '蓝胖时光猫', line: '“开任意门去巴黎喝奶茶！”', mood: 'love', fx: 'spark' },
  { id: 'a9', cat: 'acg', tag: '次元', tagCol: '#EAB308', src: './assets/a9.jpg', name: '派大搭子', line: '“我准备好啦！蟹黄堡管够”', mood: 'laugh', fx: 'comic' },

  // 9 Absurd Viral Memes (Eligible for Hilarious Photobombs!)
  { id: 'c1', cat: 'abs', tag: '抽象', tagCol: '#A855F7', src: './assets/c1.jpg', name: '西装玫瑰 · 猩总', line: '“别看TA，这朵玫瑰归你了”', mood: 'shock', fx: 'comic' },
  { id: 'c2', cat: 'abs', tag: '抽象', tagCol: '#D97706', src: './assets/c2.jpg', name: '佛系卡皮巴拉', line: '“别急，顶个橘子一起泡汤”', mood: 'laugh', fx: 'comic' },
  { id: 'c3', cat: 'abs', tag: '抽象', tagCol: '#EC4899', src: './assets/c3.jpg', name: '墨镜萨摩王子', line: '“汪！今晚能睡床中间吗”', mood: 'love', fx: 'heart' },
  { id: 'c4', cat: 'abs', tag: '抽象', tagCol: '#10B981', src: './assets/c4.jpg', name: '飞碟外星绿王', line: '“彩礼一颗星球，坐UFO走？”', mood: 'shock', fx: 'bolt' },
  { id: 'c5', cat: 'egg', tag: '暴富', tagCol: '#DC2626', src: './assets/c5.jpg', name: '纯金招财猫', line: '“谈啥恋爱，直接原地暴富”', mood: 'money', fx: 'coin' },
  { id: 'c6', cat: 'abs', tag: '抽象', tagCol: '#DB2777', src: './assets/c6.jpg', name: '芭蕾腹肌猛豚', line: '“穿着纱裙单手帮你修冰箱”', mood: 'shock', fx: 'comic' },
  { id: 'c7', cat: 'abs', tag: '抽象', tagCol: '#0F766E', src: './assets/c7.jpg', name: '月下吉他青蛙', line: '“终于告别孤寡啦，呱~”', mood: 'laugh', fx: 'comic' },
  { id: 'c8', cat: 'abs', tag: '抽象', tagCol: '#16A34A', src: './assets/c8.jpg', name: '婚纱钻冕大白菜', line: '“好白菜终于被你拱到啦”', mood: 'laugh', fx: 'comic' },
  { id: 'c9', cat: 'abs', tag: '抽象', tagCol: '#D97706', src: './assets/c9.jpg', name: '圣光脆皮大鸡腿', line: '“爱情会走，大鸡腿永存！”', mood: 'laugh', fx: 'coin' },
];

export function createSoulmateCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'clock_tick', 'slowmo_whoosh', 'jade_jackpot', 'ouch_bonk',
    'base:click', 'base:win', 'base:coin', 'base:giggle', 'base:boing', 'base:pop',
  ]);
  const juice = createJuice();

  const images = new Map();
  if (typeof Image !== 'undefined') {
    for (const p of PARTNERS) {
      const img = new Image();
      img.decoding = 'async';
      img.src = p.src;
      images.set(p.id, img);
    }
  }

  let pool = [];
  let cursor = 0;
  let phase = 'flash'; // 'flash' | 'lock' | 'fakeout' | 'result'
  let phaseT = 0;
  let elapsed = 0;
  let flipTimer = 0;
  let flipCount = 0;
  let roundNum = 0;

  let lockSteps = [];
  let lockStepIdx = 0;
  let lockStepTimer = 0;

  let targetPartner = null;
  let baitPartner = null;     // Gorgeous UR crush shown briefly before photobomb!
  let isPhotobomb = false;
  let photobombSlide = 0;     // 0 -> 1 slams hijacker across frame!
  let lastPickedId = null;

  let flashAlpha = 0;
  let connectZoom = 0;
  let callSec = 0;
  const unlockedSet = new Set();

  const ambientFx = [];
  const liveHearts = [];
  let heartSpawnT = 0;

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function rebuildPool() {
    const females = shuffle(PARTNERS.filter((p) => p.cat === 'female'));
    const males = shuffle(PARTNERS.filter((p) => p.cat === 'male'));
    const acgs = shuffle(PARTNERS.filter((p) => p.cat === 'acg'));
    const abss = shuffle(PARTNERS.filter((p) => p.cat === 'abs' || p.cat === 'egg'));
    pool = [];
    const maxLen = Math.max(females.length, males.length, acgs.length, abss.length);
    for (let i = 0; i < maxLen; i++) {
      if (females[i]) pool.push(females[i]);
      if (abss[i]) pool.push(abss[i]);
      if (males[i]) pool.push(males[i]);
      if (acgs[i]) pool.push(acgs[i]);
    }
    cursor = Math.floor(Math.random() * pool.length);
  }

  function pickFinalPartner() {
    const list = pool.filter((p) => p.id !== lastPickedId);
    const weights = list.map((p) => (p.cat === 'abs' ? 1.55 : p.cat === 'acg' ? 1.45 : p.cat === 'egg' ? 1.3 : 1.0));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < list.length; i++) {
      r -= weights[i];
      if (r <= 0) return list[i];
    }
    return list[list.length - 1];
  }

  function seedAmbientFx(fxType) {
    ambientFx.length = 0;
    for (let i = 0; i < 24; i++) {
      ambientFx.push({
        type: fxType,
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.14,
        vy: fxType === 'heart' ? -(0.12 + Math.random() * 0.22) : (0.14 + Math.random() * 0.26),
        sz: 6 + Math.random() * 9,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 3.5,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  function startFlashing() {
    roundNum++;
    rebuildPool();
    phase = 'flash';
    phaseT = 0;
    flipTimer = 0;
    flipCount = 0;
    targetPartner = null;
    baitPartner = null;
    isPhotobomb = false;
    photobombSlide = 0;
    flashAlpha = 0;
    connectZoom = 0;
    callSec = 0;
    ambientFx.length = 0;
    liveHearts.length = 0;
  }

  function triggerTap() {
    audio.unlock();
    if (phase === 'flash') {
      phase = 'lock';
      phaseT = 0;
      targetPartner = pickFinalPartner();
      lastPickedId = targetPartner.id;

      // 32% wild "半路截胡 (Photobomb!)" skit when landing on an absurd meme or egg!
      const canPhotobomb = !isFeed && (targetPartner.cat === 'abs' || targetPartner.id === 'c5') && (roundNum % 2 === 0 || Math.random() < 0.42);
      if (canPhotobomb) {
        const crushes = PARTNERS.filter((p) => (p.cat === 'female' || p.cat === 'male') && p.tag === 'UR');
        baitPartner = crushes[Math.floor(Math.random() * crushes.length)];
        isPhotobomb = true;
      } else {
        baitPartner = null;
        isPhotobomb = false;
      }

      const firstShown = isPhotobomb ? baitPartner : targetPartner;
      const targetIdx = Math.max(0, pool.findIndex((p) => p.id === firstShown.id));
      lockSteps = [0.042, 0.062, 0.090, 0.128];
      lockStepIdx = 0;
      lockStepTimer = 0;
      cursor = (targetIdx - lockSteps.length + pool.length * 10) % pool.length;

      flashAlpha = 0.35;
      audio.play('slowmo_whoosh', 0.72, 1.18);
      return true;
    }
    if (phase === 'result' && phaseT >= 0.36) {
      audio.play('base:pop', 0.65, 1.15);
      startFlashing();
      return true;
    }
    return false;
  }

  function enterFinalResult(layout) {
    phase = 'result';
    phaseT = 0;
    unlockedSet.add(targetPartner.id);
    flashAlpha = 0.72;
    connectZoom = 1.0;
    seedAmbientFx(targetPartner.fx || 'heart');

    const cx = layout ? layout.w * 0.5 : 195;
    const cy = layout ? layout.h * 0.46 : 340;
    juice.burst(cx, cy, 30, ['#FFFFFF', targetPartner.tagCol, '#FEF08A'], 240, 4.5);

    if (isPhotobomb) {
      audio.play('ouch_bonk', 0.90, 0.96);
      setTimeout(() => audio.play('base:boing', 0.84, 1.08), 90);
      setTimeout(() => audio.play('base:giggle', 0.72, 1.05), 220);
      juice.punch(13, 1, 0, 0.04);
    } else if (targetPartner.cat === 'abs') {
      audio.play('base:boing', 0.82, 1.08);
      setTimeout(() => audio.play('base:giggle', 0.68, 1.06), 130);
      juice.punch(7, 0, 1, 0);
    } else if (targetPartner.cat === 'egg') {
      audio.play('base:coin', 0.85, 1.02);
      setTimeout(() => audio.play('jade_jackpot', 0.78, 1.06), 110);
      juice.punch(8, 0, 1, 0);
    } else if (targetPartner.cat === 'acg' || targetPartner.tag === 'UR') {
      audio.play('jade_jackpot', 0.85, 1.04);
      juice.punch(7, 0, 1, 0);
    } else {
      audio.play('base:win', 0.76, 1.06);
    }
  }

  function update(dt, lastLayout) {
    const step = Math.min(dt, 0.05);
    elapsed += step;
    phaseT += step;
    juice.update(step);

    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - step * 2.8);
    if (connectZoom > 0) connectZoom = Math.max(0, connectZoom - step * 3.8);

    if (phase === 'flash') {
      flipTimer += step;
      const interval = isFeed ? 0.072 : 0.058;
      if (flipTimer >= interval) {
        flipTimer -= interval;
        cursor = (cursor + 1) % pool.length;
        flipCount++;
        if (!isFeed && flipCount % 3 === 0) {
          audio.play('clock_tick', 0.22, 1.12 + (flipCount % 4) * 0.06);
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
          callSec = 0;
          if (isPhotobomb && baitPartner) {
            phase = 'fakeout';
            phaseT = 0;
            flashAlpha = 0.55;
            connectZoom = 0.7;
            seedAmbientFx('petal');
            audio.play('base:win', 0.65, 1.12);
          } else {
            enterFinalResult(lastLayout);
          }
        } else {
          audio.play('clock_tick', 0.50, 1.04 + lockStepIdx * 0.12);
        }
      }
    } else if (phase === 'fakeout') {
      callSec += step;
      // Sweet romantic 0.62s fakeout before BAM!! Absurd legend slams in!
      if (phaseT >= 0.62) {
        photobombSlide = 0;
        enterFinalResult(lastLayout);
      }
    } else if (phase === 'result') {
      callSec += step;
      if (isPhotobomb && photobombSlide < 1) {
        photobombSlide = Math.min(1, photobombSlide + step * 5.8);
      }
      heartSpawnT += step;
      if (heartSpawnT >= 0.28 && liveHearts.length < 18) {
        heartSpawnT = 0;
        liveHearts.push({
          x: 0.84 + (Math.random() - 0.5) * 0.08,
          y: 0.82,
          vy: 0.18 + Math.random() * 0.12,
          sway: Math.random() * Math.PI * 2,
          col: ['#FB7185', '#F43F5E', '#FACC15', '#38BDF8', '#C084FC'][Math.floor(Math.random() * 5)],
          sz: 8 + Math.random() * 6,
          life: 1.0,
        });
      }
    }

    for (const f of ambientFx) {
      f.x += (f.vx + Math.sin(elapsed * 2.2 + f.phase) * 0.04) * step;
      f.y += f.vy * step;
      f.rot += f.vrot * step;
      if (f.y > 1.08) { f.y = -0.06; f.x = Math.random(); }
      if (f.y < -0.08) { f.y = 1.06; f.x = Math.random(); }
      if (f.x > 1.08) f.x = -0.06;
      if (f.x < -0.08) f.x = 1.06;
    }

    for (let i = liveHearts.length - 1; i >= 0; i--) {
      const lh = liveHearts[i];
      lh.y -= lh.vy * step;
      lh.life -= step * 0.52;
      if (lh.life <= 0) liveHearts.splice(i, 1);
    }
  }

  function drawCoverImage(ctx, img, w, h, zoom = 1.0, dx = 0, dy = 0, rot = 0) {
    if (!img || !img.complete || img.naturalWidth === 0) {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#1E1B4B'); g.addColorStop(1, '#4C1D95');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      return;
    }
    ctx.save();
    ctx.translate(w * 0.5 + dx, h * 0.45 + dy);
    ctx.rotate(rot);
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight) * zoom;
    const dw = img.naturalWidth * s;
    const dh = img.naturalHeight * s;
    ctx.drawImage(img, -dw * 0.5, -dh * 0.45, dw, dh);
    ctx.restore();
  }

  function drawMiniHeart(ctx, x, y, sz, col, alpha) {
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.translate(x, y);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, sz * 0.42);
    ctx.bezierCurveTo(-sz * 0.9, -sz * 0.12, -sz * 0.55, -sz * 0.85, 0, -sz * 0.28);
    ctx.bezierCurveTo(sz * 0.55, -sz * 0.85, sz * 0.9, -sz * 0.12, 0, sz * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawAmbientFx(ctx, w, h, fxType) {
    // Crackling anime lightning arcs for 'bolt' characters!
    if (fxType === 'bolt' && Math.sin(elapsed * 22) > 0.15) {
      ctx.save();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
      ctx.shadowColor = '#FACC15';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 2.6;
      for (let b = 0; b < 2; b++) {
        let bx = b === 0 ? w * 0.12 : w * 0.88;
        let by = h * 0.14;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        for (let s = 0; s < 5; s++) {
          bx += (Math.sin(elapsed * 40 + s * 3 + b) * 28);
          by += h * 0.11;
          ctx.lineTo(bx, by);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const f of ambientFx) {
      const x = f.x * w;
      const y = f.y * h;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(f.rot);
      if (f.type === 'petal') {
        ctx.fillStyle = 'rgba(251, 207, 232, 0.86)';
        ctx.beginPath(); ctx.ellipse(0, 0, f.sz * 0.85, f.sz * 0.42, 0, 0, Math.PI * 2); ctx.fill();
      } else if (f.type === 'coin') {
        const spin = Math.max(0.25, Math.abs(Math.cos(elapsed * 4.5 + f.phase)));
        ctx.fillStyle = '#FACC15';
        ctx.beginPath(); ctx.ellipse(0, 0, f.sz * 0.72 * spin, f.sz * 0.72, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 1.6; ctx.stroke();
      } else if (f.type === 'heart') {
        drawMiniHeart(ctx, 0, 0, f.sz * 0.9, '#FB7185', 0.78);
      } else if (f.type === 'comic') {
        // Fun playful pastel confetti stars & circles
        ctx.fillStyle = ['#FACC15', '#38BDF8', '#FB7185', '#4ADE80'][Math.floor(f.phase * 2) % 4];
        ctx.globalAlpha = 0.82;
        ctx.beginPath(); ctx.arc(0, 0, f.sz * 0.45, 0, Math.PI * 2); ctx.fill();
      } else {
        // 'spark' / 'bolt' shimmering diamond stars
        const r = f.sz * 0.75;
        ctx.fillStyle = 'rgba(254, 240, 138, 0.88)';
        ctx.beginPath();
        ctx.moveTo(0, -r); ctx.lineTo(r * 0.28, -r * 0.28);
        ctx.lineTo(r, 0); ctx.lineTo(r * 0.28, r * 0.28);
        ctx.lineTo(0, r); ctx.lineTo(-r * 0.28, r * 0.28);
        ctx.lineTo(-r, 0); ctx.lineTo(-r * 0.28, -r * 0.28);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const activePartner = (phase === 'fakeout' && baitPartner)
      ? baitPartner
      : ((phase === 'result' && targetPartner) ? targetPartner : (pool[cursor] || PARTNERS[0]));
    const img = images.get(activePartner.id);

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 1. FULL-BLEED ANIMATED LIVE VIDEO FEED!
    if (phase === 'result' && isPhotobomb && photobombSlide < 1 && baitPartner) {
      // HILARIOUS PHOTOBOMB SLAM ANIMATION: Bait crush gets shoved flying left while meme legend slams in from right!!
      const ease = 1 - Math.pow(1 - photobombSlide, 3);
      const baitImg = images.get(baitPartner.id);
      drawCoverImage(ctx, baitImg, w, h, 1.04, -ease * w * 1.15, ease * 25, -ease * 0.22);
      drawCoverImage(ctx, img, w, h, 1.08 + (1 - ease) * 0.14, (1 - ease) * w * 1.08, 0, (1 - ease) * 0.14);
    } else if (phase === 'result' || phase === 'fakeout') {
      // Alive expressive FaceTime handheld sway + cheeky subtle comedy bounce for absurd characters!
      const isAbs = activePartner.cat === 'abs';
      const swayX = Math.sin(elapsed * (isAbs ? 2.4 : 1.4)) * (isAbs ? 5.5 : 3.5);
      const swayY = Math.cos(elapsed * (isAbs ? 3.2 : 1.9)) * (isAbs ? 4.2 : 2.8);
      const rot = isAbs ? Math.sin(elapsed * 2.8) * 0.022 : Math.sin(elapsed * 1.1) * 0.008;
      const z = 1.05 + connectZoom * 0.11 + Math.sin(elapsed * 1.3) * 0.014;
      drawCoverImage(ctx, img, w, h, z, swayX, swayY, rot);
      drawAmbientFx(ctx, w, h, activePartner.fx || 'heart');
    } else {
      // Dynamic rapid shutter zoom + silky ringing pulse!
      const vibX = Math.sin(elapsed * 42) * 1.8;
      drawCoverImage(ctx, img, w, h, 1.08, vibX, 0);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fillRect(0, 0, w, h);
    }

    // Floating live stream hearts on bottom-right edge during active call!
    if (phase === 'result' || phase === 'fakeout') {
      for (const lh of liveHearts) {
        const hx = lh.x * w + Math.sin(elapsed * 4.5 + lh.sway) * 12;
        const hy = lh.y * h;
        drawMiniHeart(ctx, hx, hy, lh.sz, lh.col, lh.life * 0.9);
      }
    }

    juice.draw(ctx);
    ctx.restore();

    // 2. Clean Top & Bottom Frosted Vignettes (Zero heavy card frames!)
    const topV = ctx.createLinearGradient(0, 0, 0, safe.top + 115);
    topV.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
    topV.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = topV;
    ctx.fillRect(0, 0, w, safe.top + 115);

    const botV = ctx.createLinearGradient(0, h - 250, 0, h);
    botV.addColorStop(0, 'rgba(0, 0, 0, 0)');
    botV.addColorStop(0.55, 'rgba(0, 0, 0, 0.50)');
    botV.addColorStop(1, 'rgba(0, 0, 0, 0.85)');
    ctx.fillStyle = botV;
    ctx.fillRect(0, h - 250, w, 250);

    // 3. Real-Life Smartphone Video Call Chrome!
    const btnCy = opts.btnCy ?? (safe.bottom - 52);

    if (phase === 'result' || phase === 'fakeout') {
      // Top-left live call duration + sleek collection counter (`● 00:02 · 3/36`)
      const secs = Math.floor(callSec);
      const timerTxt = `00:${String(secs).padStart(2, '0')}`;
      ctx.save();
      roundRectPath(ctx, safe.left + 8, safe.top + 10, 128, 26, 13);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
      ctx.fill();
      ctx.fillStyle = '#22C55E';
      ctx.beginPath(); ctx.arc(safe.left + 23, safe.top + 23, 4.5, 0, Math.PI * 2); ctx.fill();
      fillFittedText(ctx, `${timerTxt} · ${unlockedSet.size}/${PARTNERS.length}`, safe.left + 80, safe.top + 23, 94, 12, { weight: 800, color: '#FFFFFF' });
      ctx.restore();

      // Authentic Top-Right Front-Camera PiP Reaction Mirror (`68 x 92`)!
      if (!isFeed) {
        const pipW = 68, pipH = 92;
        const pipX = safe.right - pipW - 6;
        const pipY = safe.top + 54;
        ctx.save();
        roundRectPath(ctx, pipX, pipY, pipW, pipH, 14);
        const pg = ctx.createLinearGradient(pipX, pipY, pipX + pipW, pipY + pipH);
        pg.addColorStop(0, 'rgba(30, 41, 59, 0.86)');
        pg.addColorStop(1, 'rgba(15, 23, 42, 0.94)');
        ctx.fillStyle = pg;
        ctx.fill();
        ctx.strokeStyle = isPhotobomb && phase === 'result' ? '#FACC15' : 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = isPhotobomb && phase === 'result' ? 2.4 : 1.6;
        ctx.stroke();
        const pipMood = phase === 'fakeout' ? 'love' : (isPhotobomb ? 'shock' : (activePartner.mood || 'love'));
        drawReactionAvatar(ctx, pipX + pipW * 0.5, pipY + pipH * 0.43, 20, pipMood, elapsed);
        fillFittedText(ctx, '你', pipX + pipW * 0.5, pipY + pipH - 13, 40, 11, { weight: 800, color: 'rgba(255,255,255,0.84)' });
        ctx.restore();
      }

      // Cheeky floating "半路截胡!" stamp if photobombed!
      if (phase === 'result' && isPhotobomb) {
        ctx.save();
        ctx.translate(cx, safe.top + 86);
        ctx.rotate(-0.07 + Math.sin(elapsed * 6) * 0.03);
        roundRectPath(ctx, -64, -18, 128, 36, 18);
        ctx.fillStyle = '#E11D48';
        ctx.fill();
        ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 2.4; ctx.stroke();
        fillFittedText(ctx, '半路截胡!', 0, 1, 110, 17, { weight: 900, color: '#FEF08A' });
        ctx.restore();
      }

      // Minimal 2-line caller subtitle above button
      const nameY = btnCy - 88;
      ctx.save();
      roundRectPath(ctx, cx - 32, nameY - 34, 64, 22, 11);
      ctx.fillStyle = activePartner.tagCol;
      ctx.fill();
      fillFittedText(ctx, activePartner.tag, cx, nameY - 23, 56, 11.5, { weight: 900, color: '#FFFFFF' });
      ctx.restore();

      fillFittedText(ctx, activePartner.name, cx, nameY + 2, w - 36, 28, {
        weight: 900,
        color: '#FFFFFF',
        strokeColor: 'rgba(0,0,0,0.45)',
        strokeWidth: 3,
      });
      fillFittedText(ctx, activePartner.line, cx, nameY + 32, w - 36, 15, {
        weight: 700,
        color: 'rgba(255, 255, 255, 0.94)',
      });

      // Sleek Circular Crimson Next Button (Detail only, after result settles!)
      if (!isFeed && phase === 'result' && phaseT >= 0.36) {
        ctx.save();
        ctx.shadowColor = 'rgba(239, 68, 68, 0.55)';
        ctx.shadowBlur = 20;
        ctx.fillStyle = '#EF4444';
        ctx.beginPath(); ctx.arc(cx, btnCy, 32, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        drawRefreshIcon(ctx, cx, btnCy, 13, '#FFFFFF', 3.4);
        fillFittedText(ctx, '换一个', cx, btnCy + 44, 80, 12, { weight: 800, color: 'rgba(255,255,255,0.88)' });
      }
    } else {
      // INCOMING VIDEO CALL STATE with live animated voice-wave equalizer!
      const barCount = 9;
      for (let i = 0; i < barCount; i++) {
        const dist = Math.abs(i - 4);
        const bh = 6 + (1 - dist * 0.16) * (10 + Math.abs(Math.sin(elapsed * 9 + i * 0.9)) * 14);
        ctx.fillStyle = 'rgba(34, 197, 94, 0.82)';
        roundRectPath(ctx, cx + (i - 4) * 9 - 2.2, safe.top + 48 - bh * 0.5, 4.4, bh, 2.2);
        ctx.fill();
      }
      fillFittedText(ctx, phase === 'lock' ? '正在接通...' : '视频来电 · 盲盒匹配', cx, safe.top + 74, w - 40, 14, {
        weight: 800,
        color: 'rgba(255, 255, 255, 0.90)',
      });
      fillFittedText(ctx, activePartner.name, cx, safe.top + 104, w - 40, 26, {
        weight: 900,
        color: '#FFFFFF',
        strokeColor: 'rgba(0,0,0,0.38)',
        strokeWidth: 2.5,
      });

      // Iconic Glowing Green Answer Button with Twin Expanding Ripples!
      if (!isFeed) {
        for (let r = 0; r < 2; r++) {
          const pulse = (elapsed * 1.3 + r * 0.5) % 1;
          ctx.strokeStyle = `rgba(34, 197, 94, ${(1 - pulse) * 0.72})`;
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(cx, btnCy, 36 + pulse * 30, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.save();
        ctx.shadowColor = 'rgba(34, 197, 94, 0.65)';
        ctx.shadowBlur = 24;
        ctx.fillStyle = '#22C55E';
        const btnS = 35 + Math.sin(elapsed * 10) * 2.2;
        ctx.beginPath(); ctx.arc(cx, btnCy, btnS, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(cx, btnCy);
        ctx.rotate(Math.sin(elapsed * 26) * 0.16);
        drawPhoneIcon(ctx, 0, 0, 16, '#FFFFFF');
        ctx.restore();
        fillFittedText(ctx, '接听', cx, btnCy + 46, 80, 12.5, { weight: 800, color: '#FFFFFF' });
      }
    }

    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    return { w, h, btnCy };
  }

  rebuildPool();

  return {
    audio,
    update,
    draw,
    triggerTap,
    reset: startFlashing,
    getState() {
      return { phase, phaseT, targetPartner, isPhotobomb, unlockedCount: unlockedSet.size, totalCount: PARTNERS.length };
    },
  };
}
