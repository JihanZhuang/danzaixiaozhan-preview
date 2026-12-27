/**
 * 《来电相亲 · 接通你的命中伴侣》
 * Hyper-clean real-life Full-Screen Video Call UI (zero cluttered essays!).
 * 36 full-bleed studio companions (humans + anime/pocket-monster classics + absurd memes)
 * flash rapidly like an incoming video call. Tap the pulsing green Answer button ONCE ->
 * live handheld FaceTime connects with PiP reaction mirror + crisp 1-line punchline!
 */
import { roundRectPath, fillFittedText } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';
import { drawPhoneIcon, drawRefreshIcon, drawReactionAvatar } from '../../shared/onetap-icons.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const PARTNERS = [
  // 9 Female Humans
  { id: 'f1', cat: 'female', tag: 'SSR', tagCol: '#EC4899', src: './assets/f1.jpg', name: '校花 · 林初夏', line: '“图书馆给你占好座啦”', mood: 'love' },
  { id: 'f2', cat: 'female', tag: 'UR', tagCol: '#F59E0B', src: './assets/f2.jpg', name: '女总裁 · 沈清墨', line: '“黑卡放桌上，别加班了”', mood: 'money' },
  { id: 'f3', cat: 'female', tag: 'SR', tagCol: '#F43F5E', src: './assets/f3.jpg', name: '甜妹 · 糖糖', line: '“第一口奶茶留给你！”', mood: 'love' },
  { id: 'f4', cat: 'female', tag: 'UR', tagCol: '#0D9488', src: './assets/f4.jpg', name: '古风美人 · 柳如烟', line: '“愿与君共赏风月”', mood: 'love' },
  { id: 'f5', cat: 'female', tag: 'SSR', tagCol: '#9333EA', src: './assets/f5.jpg', name: '机车御姐 · 陆飒', line: '“戴好头盔，带你去看海”', mood: 'star' },
  { id: 'f6', cat: 'female', tag: 'SSR', tagCol: '#B45309', src: './assets/f6.jpg', name: '提琴女神 · 苏晚', line: '“第一排永远只留给你”', mood: 'love' },
  { id: 'f7', cat: 'female', tag: 'SR', tagCol: '#0284C7', src: './assets/f7.jpg', name: '网球少女 · 程小夏', line: '“打完球请你吃冰激凌！”', mood: 'laugh' },
  { id: 'f8', cat: 'female', tag: 'UR', tagCol: '#BE123C', src: './assets/f8.jpg', name: '红裙千金 · 顾玫瑰', line: '“满城玫瑰，只对你心动”', mood: 'love' },
  { id: 'f9', cat: 'egg', tag: '彩蛋', tagCol: '#EA580C', src: './assets/f9.jpg', name: '十栋楼 · 包租婆', line: '“明天领证，三栋楼写你名”', mood: 'money' },

  // 9 Male Humans
  { id: 'm1', cat: 'male', tag: 'UR', tagCol: '#2563EB', src: './assets/m1.jpg', name: '霸总 · 陆沉', line: '“购物车清空了，下来领证”', mood: 'money' },
  { id: 'm2', cat: 'male', tag: 'SSR', tagCol: '#0284C7', src: './assets/m2.jpg', name: '校草 · 周屿', line: '“打完球顺路来看你”', mood: 'love' },
  { id: 'm3', cat: 'male', tag: 'UR', tagCol: '#0F766E', src: './assets/m3.jpg', name: '白衣剑客 · 谢清风', line: '“御剑给你买糖炒栗子”', mood: 'star' },
  { id: 'm4', cat: 'male', tag: 'SSR', tagCol: '#7C3AED', src: './assets/m4.jpg', name: '机车酷哥 · 萧野', line: '“你一皱眉我就认输”', mood: 'love' },
  { id: 'm5', cat: 'male', tag: 'SSR', tagCol: '#0369A1', src: './assets/m5.jpg', name: '眼镜医生 · 顾言', line: '“心跳这么快，想我了？”', mood: 'love' },
  { id: 'm6', cat: 'male', tag: 'SR', tagCol: '#B45309', src: './assets/m6.jpg', name: '咖啡奶狗 · 温小年', line: '“今天拉花画了你的笑脸”', mood: 'love' },
  { id: 'm7', cat: 'male', tag: 'SR', tagCol: '#DC2626', src: './assets/m7.jpg', name: '健身男神 · 秦烈', line: '“逛累了我单手扛你回家”', mood: 'star' },
  { id: 'm8', cat: 'male', tag: 'UR', tagCol: '#9333EA', src: './assets/m8.jpg', name: '摇滚主唱 · 凌霄', line: '“下一首情歌只唱给你”', mood: 'star' },
  { id: 'm9', cat: 'egg', tag: '彩蛋', tagCol: '#D97706', src: './assets/m9.jpg', name: '暴富极客 · 阿杰', line: '“刚上市，副卡随便刷”', mood: 'money' },

  // 9 Anime & Pocket-Monster Classics
  { id: 'a1', cat: 'acg', tag: '次元', tagCol: '#EAB308', src: './assets/a1.jpg', name: '电鼠皮卡', line: '“皮卡！家里终身免电费”', mood: 'star' },
  { id: 'a2', cat: 'acg', tag: '次元', tagCol: '#0EA5E9', src: './assets/a2.jpg', name: '抱头呆鸭', line: '“嘎？？一起发呆六小时”', mood: 'shock' },
  { id: 'a3', cat: 'acg', tag: '次元', tagCol: '#0D9488', src: './assets/a3.jpg', name: '圆肚大卡', line: '“冬天暖床，饭团管饱就行”', mood: 'laugh' },
  { id: 'a4', cat: 'acg', tag: '次元', tagCol: '#F97316', src: './assets/a4.jpg', name: '火焰小龙', line: '“半夜饿了现场给你烤串”', mood: 'star' },
  { id: 'a5', cat: 'acg', tag: '次元', tagCol: '#06B6D4', src: './assets/a5.jpg', name: '白毛机甲战姬', line: '“早八30秒精准空投工位”', mood: 'star' },
  { id: 'a6', cat: 'acg', tag: '次元', tagCol: '#8B5CF6', src: './assets/a6.jpg', name: '猫耳小魔女', line: '“把你甲方变成小青蛙啦”', mood: 'star' },
  { id: 'a7', cat: 'acg', tag: '次元', tagCol: '#F59E0B', src: './assets/a7.jpg', name: '金发赛亚战神', line: '“谁惹你我带他飞出银河”', mood: 'star' },
  { id: 'a8', cat: 'acg', tag: '次元', tagCol: '#0284C7', src: './assets/a8.jpg', name: '蓝胖时光猫', line: '“开任意门去巴黎喝奶茶！”', mood: 'love' },
  { id: 'a9', cat: 'acg', tag: '次元', tagCol: '#EAB308', src: './assets/a9.jpg', name: '派大搭子', line: '“我准备好啦！蟹黄堡管够”', mood: 'laugh' },

  // 9 Absurd Viral Memes
  { id: 'c1', cat: 'abs', tag: '抽象', tagCol: '#A855F7', src: './assets/c1.jpg', name: '西装玫瑰 · 猩总', line: '“女人，这朵玫瑰归你了”', mood: 'shock' },
  { id: 'c2', cat: 'abs', tag: '抽象', tagCol: '#D97706', src: './assets/c2.jpg', name: '佛系卡皮巴拉', line: '“别急，顶个橘子一起泡汤”', mood: 'laugh' },
  { id: 'c3', cat: 'abs', tag: '抽象', tagCol: '#EC4899', src: './assets/c3.jpg', name: '墨镜萨摩王子', line: '“汪！今晚能睡床中间吗”', mood: 'love' },
  { id: 'c4', cat: 'abs', tag: '抽象', tagCol: '#10B981', src: './assets/c4.jpg', name: '飞碟外星绿王', line: '“彩礼一颗星球，坐UFO走？”', mood: 'shock' },
  { id: 'c5', cat: 'egg', tag: '暴富', tagCol: '#DC2626', src: './assets/c5.jpg', name: '纯金招财猫', line: '“谈啥恋爱，直接原地暴富”', mood: 'money' },
  { id: 'c6', cat: 'abs', tag: '抽象', tagCol: '#DB2777', src: './assets/c6.jpg', name: '芭蕾腹肌猛豚', line: '“穿着纱裙单手帮你修冰箱”', mood: 'shock' },
  { id: 'c7', cat: 'abs', tag: '抽象', tagCol: '#0F766E', src: './assets/c7.jpg', name: '月下吉他青蛙', line: '“终于告别孤寡啦，呱~”', mood: 'laugh' },
  { id: 'c8', cat: 'abs', tag: '抽象', tagCol: '#16A34A', src: './assets/c8.jpg', name: '婚纱钻冕大白菜', line: '“好白菜终于被你拱到啦”', mood: 'laugh' },
  { id: 'c9', cat: 'abs', tag: '抽象', tagCol: '#D97706', src: './assets/c9.jpg', name: '圣光脆皮大鸡腿', line: '“爱情会走，大鸡腿永存！”', mood: 'laugh' },
];

export function createSoulmateCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'clock_tick', 'slowmo_whoosh', 'jade_jackpot',
    'base:click', 'base:win', 'base:coin', 'base:giggle', 'base:boing', 'base:pop',
  ]);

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
  let phase = 'flash'; // 'flash' | 'lock' | 'result'
  let phaseT = 0;
  let elapsed = 0;
  let flipTimer = 0;
  let flipCount = 0;

  let lockSteps = [];
  let lockStepIdx = 0;
  let lockStepTimer = 0;
  let targetPartner = null;
  let lastPickedId = null;

  let flashAlpha = 0;
  let connectZoom = 0;
  let callSec = 0;
  const unlockedSet = new Set();
  const particles = [];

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
    const weights = list.map((p) => (p.cat === 'abs' ? 1.5 : p.cat === 'acg' ? 1.4 : p.cat === 'egg' ? 1.25 : 1.0));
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
    flashAlpha = 0;
    connectZoom = 0;
    callSec = 0;
    particles.length = 0;
  }

  function spawnSparkles(cx, cy, col) {
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 210;
      particles.push({
        x: cx, y: cy,
        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 60,
        r: 2.5 + Math.random() * 4,
        col: i % 2 === 0 ? '#FFFFFF' : col,
        life: 0.75 + Math.random() * 0.55,
      });
    }
  }

  function triggerTap() {
    if (phase === 'flash') {
      phase = 'lock';
      phaseT = 0;
      targetPartner = pickFinalPartner();
      lastPickedId = targetPartner.id;

      const targetIdx = Math.max(0, pool.findIndex((p) => p.id === targetPartner.id));
      lockSteps = [0.042, 0.064, 0.092, 0.132];
      lockStepIdx = 0;
      lockStepTimer = 0;
      cursor = (targetIdx - lockSteps.length + pool.length * 10) % pool.length;

      flashAlpha = 0.35;
      audio.play('slowmo_whoosh', 0.72, 1.18);
      return true;
    }
    if (phase === 'result' && phaseT >= 0.32) {
      audio.play('base:pop', 0.65, 1.15);
      startFlashing();
      return true;
    }
    return false;
  }

  function update(dt, lastLayout) {
    const step = Math.min(dt, 0.05);
    elapsed += step;
    phaseT += step;

    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - step * 2.8);
    if (connectZoom > 0) connectZoom = Math.max(0, connectZoom - step * 3.8);

    if (phase === 'flash') {
      flipTimer += step;
      const interval = isFeed ? 0.072 : 0.060;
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
          phase = 'result';
          phaseT = 0;
          callSec = 0;
          unlockedSet.add(targetPartner.id);
          flashAlpha = 0.75;
          connectZoom = 1.0;
          const cx = lastLayout ? lastLayout.w * 0.5 : 195;
          const cy = lastLayout ? lastLayout.h * 0.45 : 340;
          spawnSparkles(cx, cy, targetPartner.tagCol);

          if (targetPartner.cat === 'abs') {
            audio.play('base:boing', 0.82, 1.08);
            setTimeout(() => audio.play('base:giggle', 0.68, 1.06), 130);
          } else if (targetPartner.cat === 'egg') {
            audio.play('base:coin', 0.85, 1.02);
            setTimeout(() => audio.play('jade_jackpot', 0.78, 1.06), 110);
          } else if (targetPartner.cat === 'acg' || targetPartner.tag === 'UR') {
            audio.play('jade_jackpot', 0.85, 1.04);
          } else {
            audio.play('base:win', 0.76, 1.06);
          }
        } else {
          audio.play('clock_tick', 0.50, 1.04 + lockStepIdx * 0.12);
        }
      }
    } else if (phase === 'result') {
      callSec += step;
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= step;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * step; p.y += p.vy * step; p.vy += 260 * step;
    }
  }

  function drawCoverImage(ctx, img, w, h, zoom = 1.0, dx = 0, dy = 0) {
    if (!img || !img.complete || img.naturalWidth === 0) {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#1E1B4B'); g.addColorStop(1, '#4C1D95');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      return;
    }
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight) * zoom;
    const dw = img.naturalWidth * s;
    const dh = img.naturalHeight * s;
    ctx.drawImage(img, (w - dw) * 0.5 + dx, (h - dh) * 0.42 + dy, dw, dh);
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const partner = (phase === 'result' && targetPartner) ? targetPartner : (pool[cursor] || PARTNERS[0]);
    const img = images.get(partner.id);

    // 1. FULL-BLEED CINEMATIC PORTRAIT FILLING THE ENTIRE PHONE SCREEN!
    ctx.save();
    if (phase === 'result') {
      // Subtle realistic handheld FaceTime camera breathing sway!
      const swayX = Math.sin(elapsed * 1.4) * 3.5;
      const swayY = Math.cos(elapsed * 1.9) * 2.8;
      const z = 1.04 + connectZoom * 0.10 + Math.sin(elapsed * 1.1) * 0.012;
      drawCoverImage(ctx, img, w, h, z, swayX, swayY);
    } else {
      // Slightly zoomed crisp rapid flash with subtle vibration!
      const vibX = Math.sin(elapsed * 42) * 1.6;
      drawCoverImage(ctx, img, w, h, 1.07, vibX, 0);
      // Soft translucent call-ringing tint so incoming green button pops!
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();

    // 2. Elegant Top & Bottom Glass Vignettes (Zero hard boxes!)
    const topV = ctx.createLinearGradient(0, 0, 0, safe.top + 110);
    topV.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
    topV.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = topV;
    ctx.fillRect(0, 0, w, safe.top + 110);

    const botV = ctx.createLinearGradient(0, h - 250, 0, h);
    botV.addColorStop(0, 'rgba(0, 0, 0, 0)');
    botV.addColorStop(0.55, 'rgba(0, 0, 0, 0.48)');
    botV.addColorStop(1, 'rgba(0, 0, 0, 0.84)');
    ctx.fillStyle = botV;
    ctx.fillRect(0, h - 250, w, 250);

    // 3. Minimal Real-Life Video Call Chrome!
    const btnCy = opts.btnCy ?? (safe.bottom - 52);

    if (phase === 'result' && targetPartner) {
      // Top-left live call duration indicator (`● 00:02`)
      const secs = Math.floor(callSec);
      const timerTxt = `00:${String(secs).padStart(2, '0')}`;
      ctx.save();
      roundRectPath(ctx, safe.left + 8, safe.top + 10, 86, 26, 13);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.fill();
      ctx.fillStyle = '#22C55E';
      ctx.beginPath(); ctx.arc(safe.left + 23, safe.top + 23, 4.5, 0, Math.PI * 2); ctx.fill();
      fillFittedText(ctx, timerTxt, safe.left + 58, safe.top + 23, 52, 12.5, { weight: 800, color: '#FFFFFF' });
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
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        drawReactionAvatar(ctx, pipX + pipW * 0.5, pipY + pipH * 0.43, 20, targetPartner.mood || 'love', elapsed);
        fillFittedText(ctx, '你', pipX + pipW * 0.5, pipY + pipH - 13, 40, 11, { weight: 800, color: 'rgba(255,255,255,0.82)' });
        ctx.restore();
      }

      // Ultra-clean 2-line minimal caller subtitle above button (NO card box, NO essay!)
      const nameY = btnCy - 88;
      // Sleek category pill inline above name
      ctx.save();
      roundRectPath(ctx, cx - 32, nameY - 34, 64, 22, 11);
      ctx.fillStyle = targetPartner.tagCol;
      ctx.fill();
      fillFittedText(ctx, targetPartner.tag, cx, nameY - 23, 56, 11.5, { weight: 900, color: '#FFFFFF' });
      ctx.restore();

      fillFittedText(ctx, targetPartner.name, cx, nameY + 2, w - 36, 28, {
        weight: 900,
        color: '#FFFFFF',
        strokeColor: 'rgba(0,0,0,0.45)',
        strokeWidth: 3,
      });
      fillFittedText(ctx, targetPartner.line, cx, nameY + 32, w - 36, 15, {
        weight: 700,
        color: 'rgba(255, 255, 255, 0.92)',
      });

      // Sleek Circular Crimson Next Button (only in Detail!)
      if (!isFeed && phaseT >= 0.30) {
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
      // INCOMING VIDEO CALL STATE!
      fillFittedText(ctx, phase === 'lock' ? '正在接通...' : '视频来电 · 盲盒匹配', cx, safe.top + 66, w - 40, 14.5, {
        weight: 800,
        color: 'rgba(255, 255, 255, 0.90)',
      });
      // Faint flickering caller name preview
      fillFittedText(ctx, partner.name, cx, safe.top + 96, w - 40, 26, {
        weight: 900,
        color: '#FFFFFF',
        strokeColor: 'rgba(0,0,0,0.35)',
        strokeWidth: 2.5,
      });

      // Iconic WeChat/iOS Glowing Green Answer Button with Expanding Ring Ripples!
      if (!isFeed) {
        const pulse = (elapsed * 1.4) % 1;
        ctx.strokeStyle = `rgba(34, 197, 94, ${(1 - pulse) * 0.72})`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx, btnCy, 36 + pulse * 26, 0, Math.PI * 2); ctx.stroke();

        ctx.save();
        ctx.shadowColor = 'rgba(34, 197, 94, 0.65)';
        ctx.shadowBlur = 24;
        ctx.fillStyle = '#22C55E';
        const btnS = 35 + Math.sin(elapsed * 10) * 2.2;
        ctx.beginPath(); ctx.arc(cx, btnCy, btnS, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(cx, btnCy);
        ctx.rotate(Math.sin(elapsed * 24) * 0.14);
        drawPhoneIcon(ctx, 0, 0, 16, '#FFFFFF');
        ctx.restore();
        fillFittedText(ctx, '接听', cx, btnCy + 46, 80, 12.5, { weight: 800, color: '#FFFFFF' });
      }
    }

    // 4. Subtle celebration sparkles
    for (const p of particles) {
      ctx.fillStyle = p.col;
      ctx.globalAlpha = clamp(p.life, 0, 1);
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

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
      return { phase, phaseT, targetPartner, unlockedCount: unlockedSet.size, totalCount: PARTNERS.length };
    },
  };
}
