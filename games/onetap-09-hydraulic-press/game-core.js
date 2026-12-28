/**
 * 《千吨液压机 · 一键压爆万物》
 * Pure visceral ASMR stress-relief physics!
 * 7 wildly different glossy 3D-shaded tactile objects (Rainbow Crystal Orb, Balloon Cluster,
 * Chilled Watermelon, Jiggly Caramel Pudding, Gold Piggy Bank, Brick Tower, Mega Bubble-Wrap).
 * Tap ONCE -> Heavy hydraulic piston slams down -> Object bulges, cracks, & rapid-pops ->
 * 60ms Hit-Stop -> EXPLODES into 140+ live bouncing 60fps physics shards / gold coins / foam!
 */
import { roundRectPath, fillFittedText, createJuice } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';
import { drawRefreshIcon } from '../../shared/onetap-icons.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const OBJECTS = [
  { id: 'crystal',    name: '彩虹水晶球', tag: '晶莹碎裂',   col: '#67E8F9', sfx: 'glass_shatter', kind: 'shard' },
  { id: 'balloons',   name: '七彩气球山', tag: '连环爆破',   col: '#F472B6', sfx: 'bubble_pop',    kind: 'pop'   },
  { id: 'watermelon', name: '冰镇大西瓜', tag: '汁水横飞',   col: '#FB7185', sfx: 'squish_splat',  kind: 'juice' },
  { id: 'piggy',      name: '暴富招财猪', tag: '金币满屏',   col: '#FACC15', sfx: 'base:coin',     kind: 'coin'  },
  { id: 'pudding',    name: '焦糖大布丁', tag: 'Q弹爆浆',    col: '#FBBF24', sfx: 'squish_splat',  kind: 'goo'   },
  { id: 'blocks',     name: '炫彩积木塔', tag: '清脆崩塌',   col: '#A78BFA', sfx: 'domino_clack',  kind: 'brick' },
  { id: 'bubblewrap', name: '巨型泡泡卷', tag: '噼啪狂响',   col: '#38BDF8', sfx: 'bubble_pop',    kind: 'pop'   },
];

export function createHydraulicPressCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'press_slam', 'glass_shatter', 'bubble_pop', 'squish_splat', 'domino_clack',
    'jade_jackpot', 'base:coin', 'base:firework', 'base:click',
  ]);
  const juice = createJuice();

  const bgImg = typeof Image !== 'undefined' ? new Image() : null;
  if (bgImg) bgImg.src = './assets/studio_bg.jpg';

  let t = 0;
  let roundNum = 0;
  let obj = OBJECTS[0];
  let phase = 'ready'; // 'ready' | 'slam' | 'crush' | 'explode' | 'result'
  let phaseT = 0;

  let gaugePhase = 0;
  let powerNorm = 0.5; // 0..1 triangle wave; >=0.82 is MAX 10,000T OVERDRIVE!
  let lockedPower = 0.8;
  let tonnage = 0;
  let isOverdrive = false;

  let pressYNorm = 0; // 0 = hovering top, 1 = touching object top, 1.85 = slammed onto anvil
  let squish = 0;     // 0 -> 1 object flattening & bulging!
  let crackAmt = 0;
  let hitStop = 0;
  let popBurstTimer = 0;
  let popCount = 0;
  let flashAlpha = 0;
  let outcome = null;

  const frags = [];
  const steam = [];
  const splats = [];
  const balloons = [];
  const blocks = [];

  function initSubProps() {
    balloons.length = 0;
    const pal = ['#F43F5E', '#FACC15', '#38BDF8', '#A855F7', '#34D399', '#FB923C'];
    for (let i = 0; i < 19; i++) {
      const ang = (i / 19) * Math.PI * 2 + (i % 3) * 0.4;
      const rad = i === 0 ? 0 : (i < 7 ? 28 : 54);
      balloons.push({
        ox: Math.cos(ang) * rad * 1.15,
        oy: -44 + Math.sin(ang) * rad * 0.62,
        r: 20 + (i % 4) * 3.5,
        col: pal[i % pal.length],
        popped: false,
        p: Math.random() * 6,
      });
    }
    blocks.length = 0;
    const bpal = ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#EC4899', '#8B5CF6'];
    for (let row = 0; row < 6; row++) {
      const cols = 4 - (row > 3 ? 1 : 0);
      for (let c = 0; c < cols; c++) {
        blocks.push({
          ox: (c - (cols - 1) * 0.5) * 32,
          oy: -12 - row * 21,
          w: 28, h: 19,
          col: bpal[(row * 3 + c) % bpal.length],
        });
      }
    }
  }

  function startRound() {
    roundNum++;
    obj = OBJECTS[(roundNum - 1) % OBJECTS.length];
    phase = 'ready';
    phaseT = 0;
    gaugePhase = Math.random() * Math.PI;
    powerNorm = 0.5;
    tonnage = 0;
    isOverdrive = false;
    pressYNorm = 0;
    squish = 0;
    crackAmt = 0;
    hitStop = 0;
    popBurstTimer = 0;
    popCount = 0;
    flashAlpha = 0;
    outcome = null;
    frags.length = 0;
    steam.length = 0;
    splats.length = 0;
    initSubProps();
  }

  function emitSteam(cx, py) {
    for (let i = 0; i < 18; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      steam.push({
        x: cx + side * 66,
        y: py - 18,
        vx: side * (90 + Math.random() * 140),
        vy: -30 - Math.random() * 60,
        r: 10 + Math.random() * 14,
        life: 0.45 + Math.random() * 0.35,
      });
    }
  }

  function explodeObject(layout) {
    const cx = layout ? layout.cx : 195;
    const ay = layout ? layout.anvilY : 580;
    const count = isOverdrive ? 150 : 105;
    flashAlpha = isOverdrive ? 0.78 : 0.48;
    hitStop = 0.055;
    emitSteam(cx, ay - 24);

    if (obj.kind === 'shard') {
      const cols = ['#67E8F9', '#F472B6', '#FDE047', '#C084FC', '#FFFFFF', '#38BDF8'];
      for (let i = 0; i < count; i++) {
        const a = -Math.PI + Math.random() * Math.PI;
        const spd = 160 + Math.random() * 480;
        frags.push({
          shape: 'tri', x: cx + (Math.random() - 0.5) * 90, y: ay - 22 - Math.random() * 30,
          vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 140,
          r: 6 + Math.random() * 13, rot: Math.random() * 6, vrot: (Math.random() - 0.5) * 18,
          col: cols[i % cols.length], life: 2.2 + Math.random() * 0.8, bounce: 0.62,
        });
      }
      audio.play('glass_shatter', 0.96, 1.0);
    } else if (obj.kind === 'coin') {
      for (let i = 0; i < count; i++) {
        const a = -Math.PI + Math.random() * Math.PI;
        const spd = 170 + Math.random() * 440;
        frags.push({
          shape: i % 8 === 0 ? 'tri' : 'coin',
          x: cx + (Math.random() - 0.5) * 80, y: ay - 26 - Math.random() * 25,
          vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 170,
          r: i % 8 === 0 ? 8 : (7 + Math.random() * 5), rot: Math.random() * 6, vrot: (Math.random() - 0.5) * 14,
          col: i % 8 === 0 ? '#F9A8D4' : '#FACC15', life: 2.4 + Math.random() * 0.8, bounce: 0.68,
        });
      }
      audio.play('base:coin', 0.94, 1.05);
      setTimeout(() => audio.play('jade_jackpot', 0.88, 1.06), 110);
    } else if (obj.kind === 'juice' || obj.kind === 'goo') {
      const cols = obj.kind === 'juice'
        ? ['#F43F5E', '#E11D48', '#FB7185', '#16A34A', '#1E293B']
        : ['#FBBF24', '#FDE68A', '#92400E', '#FFFBEB', '#D97706'];
      for (let i = 0; i < count; i++) {
        const a = -Math.PI + Math.random() * Math.PI;
        const spd = 140 + Math.random() * 460;
        const isSeed = obj.kind === 'juice' && i % 7 === 0;
        frags.push({
          shape: isSeed ? 'seed' : 'drop',
          x: cx + (Math.random() - 0.5) * 95, y: ay - 20 - Math.random() * 25,
          vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 130,
          r: isSeed ? 4.5 : (5 + Math.random() * 12), rot: Math.random() * 6, vrot: (Math.random() - 0.5) * 12,
          col: isSeed ? '#111827' : cols[i % cols.length], life: 2.2 + Math.random() * 0.8, bounce: 0.35,
        });
      }
      // Glossy juicy splats stuck on screen glass!
      for (let k = 0; k < 14; k++) {
        splats.push({
          x: 28 + Math.random() * ((layout ? layout.w : 390) - 56),
          y: 80 + Math.random() * ((layout ? layout.h : 700) - 210),
          r: 8 + Math.random() * 16,
          vy: 10 + Math.random() * 18,
          col: obj.kind === 'juice' ? 'rgba(244, 63, 94, 0.58)' : 'rgba(217, 119, 6, 0.56)',
        });
      }
      audio.play('squish_splat', 0.96, 0.96);
    } else if (obj.kind === 'brick') {
      const cols = ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#EC4899', '#8B5CF6'];
      for (let i = 0; i < count; i++) {
        const a = -Math.PI + Math.random() * Math.PI;
        const spd = 150 + Math.random() * 450;
        frags.push({
          shape: 'rect', x: cx + (Math.random() - 0.5) * 90, y: ay - 25 - Math.random() * 60,
          vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 160,
          r: 8 + Math.random() * 9, rot: Math.random() * 6, vrot: (Math.random() - 0.5) * 16,
          col: cols[i % cols.length], life: 2.4 + Math.random() * 0.8, bounce: 0.58,
        });
      }
      audio.play('domino_clack', 0.92, 0.92);
      setTimeout(() => audio.play('domino_clack', 0.78, 1.18), 75);
      setTimeout(() => audio.play('domino_clack', 0.65, 1.42), 145);
    } else {
      // Pop frenzy confetti burst!
      const cols = ['#F43F5E', '#FACC15', '#38BDF8', '#A855F7', '#34D399', '#FFFFFF'];
      for (let i = 0; i < count; i++) {
        const a = -Math.PI + Math.random() * Math.PI;
        const spd = 180 + Math.random() * 460;
        frags.push({
          shape: i % 2 === 0 ? 'rect' : 'drop',
          x: cx + (Math.random() - 0.5) * 90, y: ay - 26 - Math.random() * 35,
          vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 165,
          r: 5 + Math.random() * 8, rot: Math.random() * 6, vrot: (Math.random() - 0.5) * 18,
          col: cols[i % cols.length], life: 2.2 + Math.random() * 0.8, bounce: 0.55,
        });
      }
      audio.play('bubble_pop', 0.95, 1.35);
      setTimeout(() => audio.play('base:firework', 0.82, 1.05), 90);
    }

    audio.play('press_slam', 0.92, isOverdrive ? 0.92 : 1.04);
    juice.punch(isOverdrive ? 15 : 10, 0, 1, 0.03);
    juice.burst(cx, ay - 20, 32, ['#FFFFFF', obj.col, '#FEF08A'], 260, 4.5);

    const tVal = isOverdrive ? 10000 : Math.round(3200 + lockedPower * 6400);
    tonnage = tVal;
    outcome = {
      val: isOverdrive ? '10,000 T' : `${tVal.toLocaleString()} T`,
      tag: isOverdrive ? `极限碾碎 · ${obj.tag}` : `爆爽解压 · ${obj.tag}`,
      col: isOverdrive ? '#FACC15' : obj.col,
    };
  }

  function triggerTap() {
    audio.unlock();
    if (phase === 'ready') {
      lockedPower = powerNorm;
      isOverdrive = lockedPower >= 0.78;
      phase = 'slam';
      phaseT = 0;
      audio.play('press_slam', 0.65, 1.28);
      return true;
    }
    if (phase === 'result' && phaseT >= 0.42) {
      audio.play('base:click', 0.58, 1.15);
      startRound();
      return true;
    }
    return false;
  }

  function update(dt, layout) {
    const step = Math.min(dt, 0.05);
    t += step;
    juice.update(step);

    if (hitStop > 0) {
      hitStop -= step;
      return;
    }
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - step * 3.4);

    const w = layout ? layout.w : 390;
    const ay = layout ? layout.anvilY : 580;

    for (let i = frags.length - 1; i >= 0; i--) {
      const f = frags[i];
      f.life -= step;
      if (f.life <= 0) { frags.splice(i, 1); continue; }
      f.vy += 980 * step;
      f.x += f.vx * step;
      f.y += f.vy * step;
      f.rot += f.vrot * step;
      if (f.y > ay - f.r * 0.5) {
        f.y = ay - f.r * 0.5;
        f.vy = -Math.abs(f.vy) * f.bounce;
        f.vx *= 0.86;
        f.vrot *= 0.82;
      }
      if (f.x < 10) { f.x = 10; f.vx = Math.abs(f.vx) * 0.7; }
      if (f.x > w - 10) { f.x = w - 10; f.vx = -Math.abs(f.vx) * 0.7; }
    }
    for (let i = steam.length - 1; i >= 0; i--) {
      const s = steam[i];
      s.life -= step;
      if (s.life <= 0) { steam.splice(i, 1); continue; }
      s.x += s.vx * step; s.y += s.vy * step; s.r += 34 * step;
    }
    for (const sp of splats) {
      sp.y += sp.vy * step;
    }

    if (phase === 'ready') {
      gaugePhase += (isFeed ? 2.4 : 3.2) * step;
      powerNorm = 1 - Math.abs(((gaugePhase / Math.PI) % 2) - 1);
      pressYNorm = Math.sin(t * 2.5) * 0.03;
    } else if (phase === 'slam') {
      phaseT += step;
      const frac = clamp(phaseT / 0.16, 0, 1);
      pressYNorm = frac * frac * 0.92;
      if (frac >= 1) {
        phase = 'crush';
        phaseT = 0;
        juice.punch(5, 0, 1, 0);
      }
    } else if (phase === 'crush') {
      phaseT += step;
      const dur = 0.46;
      const frac = clamp(phaseT / dur, 0, 1);
      squish = frac;
      crackAmt = Math.pow(frac, 1.4);
      pressYNorm = 0.92 + frac * 0.80;
      tonnage = Math.round(frac * (isOverdrive ? 10000 : (3200 + lockedPower * 6400)));

      // Rapid-fire tactile ASMR micro-pops during crush!
      popBurstTimer += step;
      const popInterval = obj.kind === 'pop' ? 0.042 : 0.095;
      if (popBurstTimer >= popInterval) {
        popBurstTimer = 0;
        popCount++;
        if (obj.kind === 'pop') {
          audio.play('bubble_pop', 0.72, 0.86 + (popCount % 12) * 0.09);
          // Pop individual balloons visually!
          const unpopped = balloons.find((b) => !b.popped);
          if (unpopped) {
            unpopped.popped = true;
            if (layout) juice.burst(layout.cx + unpopped.ox, layout.anvilY + unpopped.oy * (1 - squish * 0.5), 7, [unpopped.col, '#FFFFFF'], 130, 3.2);
          }
        } else {
          audio.play(obj.kind === 'brick' ? 'domino_clack' : 'glass_shatter', 0.34, 0.95 + frac * 0.55);
        }
      }

      if (phaseT >= dur) {
        phase = 'result';
        phaseT = 0;
        pressYNorm = 1.92;
        explodeObject(layout);
      }
    } else if (phase === 'result') {
      phaseT += step;
      // Piston retracts smoothly upward after 0.35s so player enjoys the shattered mess!
      if (phaseT > 0.35) {
        pressYNorm = Math.max(0.25, pressYNorm - step * 2.2);
      }
    }
  }

  function drawTactileObject(ctx, cx, anvilY) {
    if (phase === 'result') return;
    const sx = 1 + squish * 0.62;
    const sy = Math.max(0.26, 1 - squish * 0.68);
    const vibX = phase === 'crush' ? Math.sin(t * 75) * (2.5 + squish * 5) : 0;

    ctx.save();
    ctx.translate(cx + vibX, anvilY);
    // Soft grounded shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
    ctx.beginPath(); ctx.ellipse(0, 4, 72 * sx, 13, 0, 0, Math.PI * 2); ctx.fill();

    ctx.scale(sx, sy);

    if (obj.id === 'crystal') {
      const r = 64;
      const g = ctx.createRadialGradient(-20, -r - 22, 10, 0, -r, r * 1.1);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.28, '#67E8F9');
      g.addColorStop(0.62, '#A855F7');
      g.addColorStop(0.88, '#EC4899');
      g.addColorStop(1, '#312E81');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, -r, r, 0, Math.PI * 2); ctx.fill();
      // Gleaming specular highlight crescent
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.beginPath(); ctx.ellipse(-22, -r - 24, 20, 10, -0.55, 0, Math.PI * 2); ctx.fill();
      // Glowing fracture web under pressure!
      if (crackAmt > 0.08) {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.4;
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2 + 0.3;
          const len = r * crackAmt * 0.95;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.lineTo(Math.cos(a) * len * 0.5 + Math.sin(k) * 8, -r + Math.sin(a) * len * 0.5);
          ctx.lineTo(Math.cos(a) * len, -r + Math.sin(a) * len);
          ctx.stroke();
        }
      }
    } else if (obj.id === 'balloons') {
      for (const b of balloons) {
        if (b.popped) continue;
        const bob = Math.sin(t * 4 + b.p) * 2.5;
        const bg = ctx.createRadialGradient(b.ox - 6, b.oy - 6 + bob, 2, b.ox, b.oy + bob, b.r);
        bg.addColorStop(0, '#FFFFFF');
        bg.addColorStop(0.32, b.col);
        bg.addColorStop(1, '#1E1B4B');
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.arc(b.ox, b.oy + bob, b.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath(); ctx.ellipse(b.ox - b.r * 0.32, b.oy - b.r * 0.32 + bob, b.r * 0.28, b.r * 0.14, -0.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (obj.id === 'watermelon') {
      const r = 64;
      const wg = ctx.createRadialGradient(-20, -r - 20, 8, 0, -r, r * 1.05);
      wg.addColorStop(0, '#4ADE80'); wg.addColorStop(0.55, '#16A34A'); wg.addColorStop(1, '#14532D');
      ctx.fillStyle = wg;
      ctx.beginPath(); ctx.ellipse(0, -r, r * 1.08, r, 0, 0, Math.PI * 2); ctx.fill();
      // Dark emerald stripes
      ctx.strokeStyle = '#052E16'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      for (let s = -2; s <= 2; s++) {
        ctx.beginPath();
        ctx.moveTo(s * 22, -r * 1.92);
        ctx.quadraticCurveTo(s * 34, -r, s * 22, -4);
        ctx.stroke();
      }
      // Red glowing split crack under pressure!
      if (crackAmt > 0.15) {
        ctx.strokeStyle = '#FB7185'; ctx.lineWidth = 4 + crackAmt * 6;
        ctx.beginPath(); ctx.moveTo(-4, -r * 1.8); ctx.lineTo(10, -r); ctx.lineTo(-6, -15); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.ellipse(-26, -r - 24, 18, 8, -0.5, 0, Math.PI * 2); ctx.fill();
    } else if (obj.id === 'piggy') {
      // Adorable glossy pink-gold ceramic piggy bank!
      const pg = ctx.createRadialGradient(-18, -76, 10, 0, -56, 72);
      pg.addColorStop(0, '#FEF08A'); pg.addColorStop(0.35, '#F9A8D4'); pg.addColorStop(1, '#DB2777');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.ellipse(0, -56, 68, 54, 0, 0, Math.PI * 2); ctx.fill();
      // Cute ears
      ctx.beginPath(); ctx.ellipse(-36, -100, 14, 18, -0.35, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(36, -100, 14, 18, 0.35, 0, Math.PI * 2); ctx.fill();
      // Coin slot at top + golden coin peeking out!
      ctx.fillStyle = '#831843'; roundRectPath(ctx, -18, -110, 36, 6, 3); ctx.fill();
      ctx.fillStyle = '#FACC15'; ctx.beginPath(); ctx.arc(0, -112, 14, Math.PI, 0); ctx.fill();
      // Snout + eyes
      ctx.fillStyle = '#FBCFE8'; ctx.beginPath(); ctx.ellipse(0, -48, 22, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#831843';
      ctx.beginPath(); ctx.ellipse(-7, -48, 3.2, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(7, -48, 3.2, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1E293B';
      ctx.beginPath(); ctx.arc(-26, -68, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(26, -68, 6, 0, Math.PI * 2); ctx.fill();
      if (crackAmt > 0.1) {
        ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-10, -104); ctx.lineTo(8, -68); ctx.lineTo(-14, -30); ctx.stroke();
      }
    } else if (obj.id === 'pudding') {
      const wobble = phase === 'ready' ? Math.sin(t * 7) * 5 : 0;
      // Golden flan trapezoid dome
      const fl = ctx.createLinearGradient(-56, -100, 56, 0);
      fl.addColorStop(0, '#FEF08A'); fl.addColorStop(0.55, '#FBBF24'); fl.addColorStop(1, '#F59E0B');
      ctx.fillStyle = fl;
      ctx.beginPath();
      ctx.moveTo(-66, 0); ctx.lineTo(-44 + wobble, -104);
      ctx.quadraticCurveTo(wobble, -118, 44 + wobble, -104);
      ctx.lineTo(66, 0); ctx.closePath(); ctx.fill();
      // Glossy dripping caramel cap
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.moveTo(-48 + wobble, -78);
      ctx.lineTo(-44 + wobble, -104);
      ctx.quadraticCurveTo(wobble, -118, 44 + wobble, -104);
      ctx.lineTo(48 + wobble, -78);
      ctx.quadraticCurveTo(22 + wobble, -62, 0 + wobble, -80);
      ctx.quadraticCurveTo(-22 + wobble, -64, -48 + wobble, -78);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.beginPath(); ctx.ellipse(-18 + wobble, -98, 16, 6, -0.2, 0, Math.PI * 2); ctx.fill();
    } else if (obj.id === 'blocks') {
      for (const bk of blocks) {
        ctx.fillStyle = bk.col;
        roundRectPath(ctx, bk.ox - bk.w * 0.5, bk.oy - bk.h * 0.5, bk.w, bk.h, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
        // LEGO studs on top
        ctx.fillStyle = bk.col;
        ctx.fillRect(bk.ox - 9, bk.oy - bk.h * 0.5 - 3, 6, 3);
        ctx.fillRect(bk.ox + 3, bk.oy - bk.h * 0.5 - 3, 6, 3);
      }
    } else {
      // Mega iridescent bubble-wrap roll!
      const bw = 128, bh = 116;
      const bg = ctx.createLinearGradient(-bw * 0.5, -bh, bw * 0.5, 0);
      bg.addColorStop(0, 'rgba(186, 230, 253, 0.92)');
      bg.addColorStop(0.5, 'rgba(244, 114, 182, 0.78)');
      bg.addColorStop(1, 'rgba(167, 139, 250, 0.90)');
      ctx.fillStyle = bg;
      roundRectPath(ctx, -bw * 0.5, -bh, bw, bh, 18); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.2; ctx.stroke();
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 6; c++) {
          const bx = -48 + c * 19.2;
          const by = -100 + r * 20;
          ctx.fillStyle = 'rgba(255,255,255,0.52)';
          ctx.beginPath(); ctx.arc(bx, by, 7.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.88)';
          ctx.beginPath(); ctx.arc(bx - 2.4, by - 2.4, 2.2, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawHydraulicPiston(ctx, w, h, safe, cx, anvilY) {
    // Piston resting height at top vs touching object vs slammed onto anvil
    const topRestY = safe.top + 148;
    const objTopY = anvilY - 122;
    const plateY = pressYNorm <= 1
      ? topRestY + (objTopY - topRestY) * pressYNorm
      : objTopY + (anvilY - 22 - objTopY) * clamp(pressYNorm - 1, 0, 1);

    // Massive gleaming chrome hydraulic cylinder shaft
    const shaftW = 58;
    const sg = ctx.createLinearGradient(cx - shaftW * 0.5, 0, cx + shaftW * 0.5, 0);
    sg.addColorStop(0, '#475569'); sg.addColorStop(0.28, '#F8FAFC'); sg.addColorStop(0.55, '#CBD5E1'); sg.addColorStop(1, '#334155');
    ctx.fillStyle = sg;
    ctx.fillRect(cx - shaftW * 0.5, 0, shaftW, plateY - 38);

    // Heavy industrial press head block with bold yellow-black hazard stripe!
    const headW = Math.min(204, w * 0.56);
    const headH = 44;
    const hg = ctx.createLinearGradient(cx - headW * 0.5, plateY - headH, cx + headW * 0.5, plateY);
    hg.addColorStop(0, '#334155'); hg.addColorStop(0.5, '#1E293B'); hg.addColorStop(1, '#0F172A');
    ctx.fillStyle = hg;
    roundRectPath(ctx, cx - headW * 0.5, plateY - headH, headW, headH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.stroke();

    // Glowing yellow-black warning stripe on press head
    ctx.save();
    roundRectPath(ctx, cx - headW * 0.5 + 8, plateY - 14, headW - 16, 8, 4);
    ctx.clip();
    for (let x = -headW; x < headW; x += 20) {
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(cx + x, plateY - 14); ctx.lineTo(cx + x + 10, plateY - 14);
      ctx.lineTo(cx + x + 4, plateY - 6); ctx.lineTo(cx + x - 6, plateY - 6);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    // Sleek embedded Pressure Bar right on the press head during ready/crush!
    if (phase === 'ready' || phase === 'crush') {
      const bw = headW - 36;
      const bx = cx - bw * 0.5;
      const by = plateY - 34;
      roundRectPath(ctx, bx, by, bw, 12, 6);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'; ctx.fill();
      const fillRatio = phase === 'ready' ? powerNorm : squish;
      const hot = fillRatio >= 0.78;
      const pg = ctx.createLinearGradient(bx, by, bx + bw, by);
      pg.addColorStop(0, '#38BDF8'); pg.addColorStop(0.65, '#FACC15'); pg.addColorStop(1, '#EF4444');
      roundRectPath(ctx, bx + 2, by + 2, Math.max(8, (bw - 4) * fillRatio), 8, 4);
      ctx.fillStyle = hot ? '#FEF08A' : pg; ctx.fill();
    }
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const anvilY = opts.anvilY ?? (safe.bottom - 122);
    const layout = { w, h, cx, anvilY };

    // 1. SUNLIT PIXAR/ANIME MAKER LAB BACKGROUND!
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const s = Math.max(w / bgImg.naturalWidth, h / bgImg.naturalHeight);
      const dw = bgImg.naturalWidth * s;
      const dh = bgImg.naturalHeight * s;
      ctx.drawImage(bgImg, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
    } else {
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(0, 0, w, h);
    }

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 2. Gleaming heavy brushed-titanium press anvil plate on bench!
    const anvilW = Math.min(240, w * 0.68);
    const ag = ctx.createLinearGradient(cx - anvilW * 0.5, anvilY, cx + anvilW * 0.5, anvilY + 24);
    ag.addColorStop(0, '#475569'); ag.addColorStop(0.5, '#94A3B8'); ag.addColorStop(1, '#334155');
    ctx.fillStyle = ag;
    roundRectPath(ctx, cx - anvilW * 0.5, anvilY, anvilW, 20, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();

    // 3. Tactile Object sitting on Anvil!
    drawTactileObject(ctx, cx, anvilY);

    // 4. Bouncing 60fps Shattered Physics Fragments / Gold Coins / Bricks / Juice!
    for (const f of frags) {
      ctx.save();
      ctx.globalAlpha = clamp(f.life, 0, 1);
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.fillStyle = f.col;
      if (f.shape === 'tri') {
        ctx.beginPath();
        ctx.moveTo(0, -f.r); ctx.lineTo(f.r * 0.85, f.r * 0.7); ctx.lineTo(-f.r * 0.8, f.r * 0.5);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.2; ctx.stroke();
      } else if (f.shape === 'coin') {
        const spin = Math.max(0.28, Math.abs(Math.cos(t * 9 + f.rot)));
        ctx.beginPath(); ctx.ellipse(0, 0, f.r * spin, f.r, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 1.6; ctx.stroke();
      } else if (f.shape === 'rect') {
        roundRectPath(ctx, -f.r * 0.8, -f.r * 0.5, f.r * 1.6, f.r, 2.5); ctx.fill();
      } else if (f.shape === 'seed') {
        ctx.beginPath(); ctx.ellipse(0, 0, f.r * 0.65, f.r * 1.2, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(0, 0, f.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath(); ctx.arc(-f.r * 0.25, -f.r * 0.25, f.r * 0.28, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // 5. White pneumatic steam puffs shooting out sideways!
    for (const s of steam) {
      ctx.fillStyle = `rgba(255, 255, 255, ${clamp(s.life * 1.2, 0, 0.72)})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }

    // 6. Hydraulic Press Piston & Cylinder!
    drawHydraulicPiston(ctx, w, h, safe, cx, anvilY);

    juice.draw(ctx);
    ctx.restore();

    // 7. Juicy screen-lens splats for watermelon/pudding!
    for (const sp of splats) {
      ctx.fillStyle = sp.col;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.beginPath(); ctx.arc(sp.x - sp.r * 0.25, sp.y - sp.r * 0.25, sp.r * 0.25, 0, Math.PI * 2); ctx.fill();
    }

    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 8. ULTRA-MINIMAL FLOATING HEADER / RESULT!
    if (phase === 'crush') {
      fillFittedText(ctx, `${tonnage.toLocaleString()} T`, cx, safe.top + 80, 220, 48, {
        weight: 900,
        color: '#FEF08A',
        strokeColor: 'rgba(15, 23, 42, 0.78)',
        strokeWidth: 6,
      });
    } else if (phase === 'result' && outcome) {
      const topY = safe.top + 82;
      fillFittedText(ctx, outcome.val, cx, topY, w - 36, 48, {
        weight: 900,
        color: outcome.col,
        strokeColor: 'rgba(15, 23, 42, 0.78)',
        strokeWidth: 6,
      });
      fillFittedText(ctx, outcome.tag, cx, topY + 38, w - 36, 17, {
        weight: 900,
        color: '#FFFFFF',
        strokeColor: 'rgba(15, 23, 42, 0.74)',
        strokeWidth: 3.5,
      });
    } else if (phase === 'ready') {
      fillFittedText(ctx, obj.name, cx, safe.top + 76, w - 40, 24, {
        weight: 900,
        color: '#FFFFFF',
        strokeColor: 'rgba(15, 23, 42, 0.68)',
        strokeWidth: 4.5,
      });
    }

    // Tactile Heavy Red Industrial Press Button / Green Refresh Circle (Detail only)
    const btnCy = opts.btnCy ?? (safe.bottom - 52);
    if (!isFeed) {
      if (phase === 'ready') {
        const hot = powerNorm >= 0.78;
        ctx.save();
        ctx.shadowColor = hot ? 'rgba(250, 204, 21, 0.75)' : 'rgba(239, 68, 68, 0.55)';
        ctx.shadowBlur = hot ? 26 : 18;
        ctx.fillStyle = hot ? '#F59E0B' : '#DC2626';
        ctx.beginPath(); ctx.arc(cx, btnCy, hot ? 37 : 34, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.6; ctx.stroke();
        ctx.restore();
        fillFittedText(ctx, '压爆', cx, btnCy + 1, 56, 22, { weight: 900, color: '#FFFFFF' });
      } else if (phase === 'result' && phaseT >= 0.42) {
        ctx.save();
        ctx.shadowColor = 'rgba(16, 185, 129, 0.55)';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#10B981';
        ctx.beginPath(); ctx.arc(cx, btnCy, 32, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        drawRefreshIcon(ctx, cx, btnCy, 13, '#FFFFFF', 3.4);
      }
    }

    return layout;
  }

  startRound();

  return {
    audio,
    update,
    draw,
    triggerTap,
    reset() { roundNum = 0; startRound(); },
    getState() { return { phase, phaseT, roundNum, obj: obj.id, tonnage, outcome }; },
  };
}
