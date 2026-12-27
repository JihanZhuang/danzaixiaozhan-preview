/**
 * Studio-grade fluid-inertia & surface-tension engine for 《一滴别撒：99.9% 冰可乐满杯》.
 * 100% Ice Cola ONLY: retro red-chrome soda fountain, buoyant beveled ice cubes,
 * cold condensation water droplets, backlit ruby-caramel cola, carbonated fizz & surface-tension dome!
 */
import {
  drawCachedBg, roundRectPath, fillFittedText, drawBadge, createJuice,
} from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const COLA_MODES = [
  {
    name: '🥤 经典冰爽可乐',
    pourRate: 0.36,
    foamLag: 0.145,
    tip: '关阀后可乐气泡还会猛涨一截，提前预判！',
  },
  {
    name: '🧊 加冰双倍气可乐',
    pourRate: 0.42,
    foamLag: 0.175,
    tip: '刚摇过的高气可乐！滞后泡沫冲顶超猛！',
  },
  {
    name: '⚡ 极速喷射冰可乐',
    pourRate: 0.48,
    foamLag: 0.165,
    tip: '龙头开最大！看准时机一指刹停冲 99.9%！',
  },
];

export function createPourFullCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'pour_fizz', 'splash_spill', 'jade_jackpot', 'slowmo_whoosh',
    'ouch_bonk', 'scale_beep', 'base:click',
  ]);
  const juice = createJuice();

  let t = 0;
  let roundNum = 0;
  let mode = COLA_MODES[0];
  let phase = 'pouring'; // 'pouring' | 'settling' | 'result'
  let phaseT = 0;

  let liquidLevel = 0.08;
  let foamThickness = 0.04;
  let residualSurge = 0;
  let streamTop = 0.0;
  let fizzTimer = 0;
  let leverRecoil = 0;
  let lastBeepMark = 0;

  let bestPct = 0;
  let perfectStreak = 0;
  let outcome = null;

  const bubbles = [];
  const spills = [];
  const droplets = [];
  const iceCubes = [
    { u: -0.36, rot: -0.26, sz: 22, phase: 0.2 },
    { u: -0.06, rot: 0.19, sz: 25, phase: 1.5 },
    { u: 0.24, rot: -0.15, sz: 23, phase: 2.8 },
    { u: 0.42, rot: 0.31, sz: 18, phase: 4.1 },
  ];

  // Realistic chilled condensation droplets beading on glass exterior
  for (let i = 0; i < 18; i++) {
    droplets.push({
      u: -0.78 + Math.random() * 1.56,
      v: 0.12 + Math.random() * 0.78,
      r: 1.6 + Math.random() * 2.4,
      vy: 0.008 + Math.random() * 0.014,
    });
  }

  function startRound() {
    roundNum++;
    mode = COLA_MODES[(roundNum - 1) % COLA_MODES.length];
    phase = 'pouring';
    phaseT = 0;
    liquidLevel = 0.06;
    foamThickness = 0.035;
    residualSurge = 0;
    streamTop = 0;
    fizzTimer = 0;
    leverRecoil = 0;
    lastBeepMark = 0;
    outcome = null;
    bubbles.length = 0;
    spills.length = 0;
  }

  function emitSpillDrops(cx, rimY, rimHalfW, count = 7) {
    for (let i = 0; i < count; i++) {
      if (spills.length >= 48) break;
      const side = i % 2 === 0 ? -1 : 1;
      spills.push({
        x: cx + side * (rimHalfW + 1 + Math.random() * 6),
        y: rimY + Math.random() * 6,
        vx: side * (16 + Math.random() * 50),
        vy: -16 + Math.random() * 38,
        r: 3.5 + Math.random() * 4.8,
        col: Math.random() < 0.58 ? '#FEF3C7' : '#7C2D12',
        life: 0.95 + Math.random() * 0.48,
      });
    }
  }

  function finalizeResult(spilled) {
    phase = 'result';
    phaseT = 0;
    const totalPct = Number(((liquidLevel + foamThickness) * 100).toFixed(1));

    if (spilled) {
      perfectStreak = 0;
      audio.play('splash_spill', 0.88, 1.0);
      juice.punch(8, 1, 0, 0);
      outcome = {
        kind: 'spill',
        pct: totalPct,
        headline: '💦 哗啦！冰可乐泡沫溢满桌子！',
        bigValue: `溢出 +${Math.max(0.2, (totalPct - 100)).toFixed(1)}%`,
        sub: '关阀太晚啦！气泡冲顶直接爆破表面张力！',
        bg: 'rgba(153, 27, 27, 0.95)',
        border: '#F87171',
        valCol: '#FEF08A',
      };
      return;
    }

    if (!isFeed && totalPct > bestPct) bestPct = totalPct;

    if (totalPct >= 97.5) {
      perfectStreak++;
      audio.play('jade_jackpot', 0.92, 1.08);
      outcome = {
        kind: 'god',
        pct: totalPct,
        headline: '👑 表面张力封神！冰爽零失误！',
        bigValue: `${Math.min(99.9, totalPct).toFixed(1)}% 完美满杯`,
        sub: '可乐泡沫鼓出杯口却滴水未洒！强迫症极度舒适！',
        bg: 'rgba(15, 23, 42, 0.96)',
        border: '#FACC15',
        valCol: '#FEF08A',
      };
    } else if (totalPct >= 90.0) {
      perfectStreak++;
      audio.play('jade_jackpot', 0.76, 1.0);
      outcome = {
        kind: 'great',
        pct: totalPct,
        headline: '🥤 冰爽好手艺！差一点点封神！',
        bigValue: `${totalPct.toFixed(1)}% 满杯`,
        sub: '可乐店金牌调饮师！敢不敢再晚 0.1 秒冲 99.9%？',
        bg: 'rgba(6, 78, 59, 0.95)',
        border: '#34D399',
        valCol: '#A7F3D0',
      };
    } else if (totalPct >= 72.0) {
      perfectStreak = 0;
      audio.play('base:click', 0.72, 1.12);
      outcome = {
        kind: 'ok',
        pct: totalPct,
        headline: '🤏 倒太保守了！还有好大一截空位！',
        bigValue: `${totalPct.toFixed(1)}% 半满`,
        sub: '客人盯着你的杯口看了三秒：老板给加满冰可乐啊！',
        bg: 'rgba(30, 58, 138, 0.94)',
        border: '#60A5FA',
        valCol: '#DBEAFE',
      };
    } else {
      perfectStreak = 0;
      audio.play('ouch_bonk', 0.76, 1.02);
      outcome = {
        kind: 'tiny',
        pct: totalPct,
        headline: '🤣 这才刚润湿杯底吧？！',
        bigValue: `${totalPct.toFixed(1)}% 迷你口`,
        sub: '关阀太快啦！放心让冰可乐再冲一会儿！',
        bg: 'rgba(120, 53, 15, 0.94)',
        border: '#FBBF24',
        valCol: '#FEF3C7',
      };
    }
  }

  function triggerTap() {
    audio.unlock();
    if (phase === 'pouring') {
      phase = 'settling';
      phaseT = 0;
      streamTop = 0.01;
      leverRecoil = 1.0;
      residualSurge = mode.foamLag * (0.86 + Math.random() * 0.24);
      audio.play('base:click', 0.78, 1.24);
      audio.play('slowmo_whoosh', 0.62, 1.12);
      return true;
    }
    if (phase === 'result' && phaseT >= 0.42) {
      audio.play('base:click', 0.55, 1.12);
      startRound();
      return true;
    }
    return false;
  }

  function update(dt, layout) {
    t += dt;
    juice.update(dt);
    if (leverRecoil > 0) leverRecoil = Math.max(0, leverRecoil - dt * 6);

    // Chilled glass condensation droplets slowly trickling down
    for (const d of droplets) {
      d.v += d.vy * dt;
      if (d.v > 0.92) {
        d.v = 0.1 + Math.random() * 0.2;
        d.u = -0.78 + Math.random() * 1.56;
      }
    }

    // Fizzy carbonation bubbles rising through the cola
    if (phase === 'pouring' || phase === 'settling' || (phase === 'result' && Math.random() < 0.42)) {
      if (bubbles.length < 75 && Math.random() < (phase === 'pouring' ? 0.92 : 0.5)) {
        bubbles.push({
          u: (Math.random() - 0.5) * 0.84,
          v: Math.random() * Math.max(0.05, liquidLevel - 0.02),
          r: 1.5 + Math.random() * 3.4,
          vy: 0.24 + Math.random() * 0.40,
        });
      }
    }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.v += b.vy * dt;
      if (b.v >= liquidLevel) bubbles.splice(i, 1);
    }

    for (let i = spills.length - 1; i >= 0; i--) {
      const sp = spills[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 450 * dt;
      sp.life -= dt;
      if (sp.life <= 0) spills.splice(i, 1);
    }

    if (phase === 'pouring') {
      phaseT += dt;
      fizzTimer += dt;
      if (!isFeed && fizzTimer >= 0.52) {
        fizzTimer = 0;
        audio.play('pour_fizz', 0.54, 0.96 + liquidLevel * 0.30);
      }

      const speedMul = 0.92 + Math.sin(t * 2.4) * 0.08;
      liquidLevel += mode.pourRate * speedMul * dt;
      foamThickness = Math.min(0.24, foamThickness + mode.pourRate * 0.22 * dt);

      // Rhythmic audio tension ticks as cola nears the red 100% danger rim!
      const total = liquidLevel + foamThickness;
      if (!isFeed) {
        const mark = total >= 0.86 ? 3 : total >= 0.74 ? 2 : total >= 0.60 ? 1 : 0;
        if (mark > lastBeepMark) {
          lastBeepMark = mark;
          audio.play('scale_beep', 0.34, 0.95 + mark * 0.14);
        }
      }

      if (total >= 1.005) {
        if (isFeed) startRound();
        else {
          if (layout) emitSpillDrops(layout.cx, layout.rimY, layout.topHalfW, 18);
          finalizeResult(true);
        }
      }
    } else if (phase === 'settling') {
      phaseT += dt;
      if (streamTop < 1.0) streamTop = Math.min(1.0, streamTop + dt * 3.8);

      const surgeRate = residualSurge * Math.min(1, dt * 3.1);
      residualSurge -= surgeRate;
      liquidLevel += surgeRate * 0.42;
      foamThickness += surgeRate * 0.58;

      const total = liquidLevel + foamThickness;
      if (total > 1.002) {
        if (layout) emitSpillDrops(layout.cx, layout.rimY, layout.topHalfW, 18);
        finalizeResult(true);
      } else if (phaseT >= 0.92 && residualSurge < 0.004) {
        if (layout && total >= 0.975) {
          juice.burst(layout.cx, layout.rimY, 36, ['#FACC15', '#FEF08A', '#FFFFFF', '#F87171'], 220, 5.2);
        }
        finalizeResult(false);
      }
    } else if (phase === 'result') {
      phaseT += dt;
    }
  }

  function drawBeveledIceCube(ctx, x, y, sz, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    // Frosted translucent body
    const ig = ctx.createLinearGradient(-sz * 0.5, -sz * 0.5, sz * 0.5, sz * 0.5);
    ig.addColorStop(0, 'rgba(255, 255, 255, 0.58)');
    ig.addColorStop(0.5, 'rgba(224, 242, 254, 0.28)');
    ig.addColorStop(1, 'rgba(254, 215, 170, 0.22)');
    ctx.fillStyle = ig;
    roundRectPath(ctx, -sz * 0.5, -sz * 0.5, sz, sz, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Internal icy glint facet
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    roundRectPath(ctx, -sz * 0.34, -sz * 0.34, sz * 0.34, sz * 0.16, 2);
    ctx.fill();
    ctx.restore();
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const glassBotY = opts.glassBotY ?? (safe.bottom - 128);
    const glassH = Math.min(266, Math.max(198, h * 0.35));
    const rimY = glassBotY - glassH;
    const topHalfW = Math.min(82, w * 0.215);
    const botHalfW = topHalfW * 0.72;
    const nozzleY = rimY - 76;
    const layout = { cx, rimY, glassBotY, glassH, topHalfW, botHalfW };

    // 1. Warm Retro Diner Café Backdrop + Soft Sunbeam Glow
    drawCachedBg(ctx, w, h, '#FFF5F5', '#FFE4E6', '#FFFBEB');
    const sunG = ctx.createRadialGradient(cx, rimY + 30, 12, cx, rimY + 30, w * 0.68);
    sunG.addColorStop(0, 'rgba(255, 255, 255, 0.90)');
    sunG.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sunG;
    ctx.fillRect(0, 0, w, h);

    // Subtle retro diner checkerboard strip above mahogany bar counter
    const counterY = glassBotY + 12;
    for (let x = 0; x < w; x += 22) {
      const idx = Math.floor(x / 22);
      ctx.fillStyle = idx % 2 === 0 ? 'rgba(220, 38, 38, 0.16)' : 'rgba(255, 255, 255, 0.5)';
      ctx.fillRect(x, counterY - 12, 22, 12);
    }

    // Rich Mahogany Café Counter + Coaster Mat
    const cg = ctx.createLinearGradient(0, counterY, 0, h);
    cg.addColorStop(0, '#991B1B');
    cg.addColorStop(0.16, '#7F1D1D');
    cg.addColorStop(1, '#450A0A');
    ctx.fillStyle = cg;
    ctx.fillRect(0, counterY, w, h - counterY);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(0, counterY, w, 4);

    // Crisp vintage circular coaster under glass
    ctx.fillStyle = 'rgba(254, 242, 242, 0.92)';
    ctx.beginPath();
    ctx.ellipse(cx, glassBotY + 9, botHalfW + 24, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 2. Retro Red-Chrome Ice Cola Dispenser Head!
    ctx.save();
    // Chrome neck mount
    const chG = ctx.createLinearGradient(cx - 16, 0, cx + 16, 0);
    chG.addColorStop(0, '#94A3B8');
    chG.addColorStop(0.45, '#F8FAFC');
    chG.addColorStop(1, '#64748B');
    ctx.fillStyle = chG;
    roundRectPath(ctx, cx - 14, nozzleY - 40, 28, 20, 5);
    ctx.fill();

    // Red curved soda head housing with classic white wave ribbon
    const hdG = ctx.createLinearGradient(cx - 32, nozzleY - 26, cx + 32, nozzleY + 6);
    hdG.addColorStop(0, '#EF4444');
    hdG.addColorStop(0.5, '#DC2626');
    hdG.addColorStop(1, '#991B1B');
    ctx.fillStyle = hdG;
    roundRectPath(ctx, cx - 32, nozzleY - 26, 64, 32, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Iconic flowing white ribbon curve
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 22, nozzleY - 9);
    ctx.bezierCurveTo(cx - 8, nozzleY - 17, cx + 8, nozzleY - 2, cx + 22, nozzleY - 11);
    ctx.stroke();

    // Metallic chrome nozzle tip
    ctx.fillStyle = chG;
    roundRectPath(ctx, cx - 13, nozzleY + 4, 26, 17, 5);
    ctx.fill();

    // Spring-animated stainless pull handle
    ctx.save();
    ctx.translate(cx + 28, nozzleY - 10);
    const handleAng = phase === 'pouring' ? -0.44 : (0.34 + leverRecoil * 0.25);
    ctx.rotate(handleAng);
    ctx.fillStyle = phase === 'pouring' ? '#10B981' : '#F8FAFC';
    roundRectPath(ctx, 0, -5, 36, 10, 5);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    const clipGlassPath = () => {
      ctx.beginPath();
      ctx.moveTo(cx - topHalfW, rimY);
      ctx.lineTo(cx + topHalfW, rimY);
      ctx.lineTo(cx + botHalfW, glassBotY);
      ctx.lineTo(cx - botHalfW, glassBotY);
      ctx.closePath();
    };

    // 3. Back glass frost tint
    clipGlassPath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.fill();

    // 4. Falling Aerated Cola Pour Stream + Splash Crown!
    const totalLvl = Math.min(1.06, liquidLevel + foamThickness);
    const topSurfY = glassBotY - Math.min(1.0, totalLvl) * glassH;
    if (phase === 'pouring' || (phase === 'settling' && streamTop < 0.99)) {
      const sStartY = nozzleY + 20 + streamTop * Math.max(0, topSurfY - (nozzleY + 20));
      const wobble = Math.sin(t * 34) * 1.4;
      const stG = ctx.createLinearGradient(cx - 7, 0, cx + 7, 0);
      stG.addColorStop(0, '#3B1106');
      stG.addColorStop(0.45, '#9A3412');
      stG.addColorStop(0.75, '#431407');
      stG.addColorStop(1, '#260A03');
      ctx.fillStyle = stG;
      ctx.beginPath();
      ctx.moveTo(cx - 6.5, sStartY);
      ctx.lineTo(cx + 6.5, sStartY);
      ctx.lineTo(cx + 5 + wobble, topSurfY + 8);
      ctx.lineTo(cx - 5 + wobble, topSurfY + 8);
      ctx.closePath();
      ctx.fill();
      // White specular highlight along falling stream
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.fillRect(cx - 3.5, sStartY, 2, Math.max(0, topSurfY - sStartY));

      // Turbulent white foam splash right where stream impacts liquid!
      if (phase === 'pouring') {
        ctx.fillStyle = 'rgba(254, 243, 199, 0.92)';
        for (let s = -2; s <= 2; s++) {
          const sr = 4 + Math.abs(Math.sin(t * 28 + s * 1.4)) * 4;
          ctx.beginPath();
          ctx.arc(cx + s * 6, topSurfY + 2 - Math.abs(Math.cos(t * 24 + s)) * 4, sr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 5. Clipped Backlit Ruby-Caramel Cola + Buoyant Ice Cubes + Fizzy Bubbles + Creamy Foam
    ctx.save();
    clipGlassPath();
    ctx.clip();

    const liqY = glassBotY - Math.min(1.0, liquidLevel) * glassH;
    const foamY = glassBotY - Math.min(1.0, totalLvl) * glassH;

    // Backlit ruby-caramel Ice Cola gradient (rich espresso core + glowing amber edges!)
    const lg = ctx.createLinearGradient(cx - topHalfW, liqY, cx + topHalfW, glassBotY);
    lg.addColorStop(0, '#7C2D12');
    lg.addColorStop(0.22, '#431407');
    lg.addColorStop(0.55, '#270B03');
    lg.addColorStop(0.85, '#431407');
    lg.addColorStop(1, '#9A3412');
    ctx.fillStyle = lg;
    ctx.fillRect(cx - topHalfW - 4, liqY, topHalfW * 2 + 8, glassBotY - liqY + 4);

    // Warm golden backlight glow near bottom center of chilled glass
    const glowG = ctx.createRadialGradient(cx, glassBotY - glassH * 0.25, 8, cx, glassBotY - glassH * 0.25, topHalfW * 0.85);
    glowG.addColorStop(0, 'rgba(217, 119, 6, 0.26)');
    glowG.addColorStop(1, 'rgba(217, 119, 6, 0)');
    ctx.fillStyle = glowG;
    ctx.fillRect(cx - topHalfW, liqY, topHalfW * 2, glassBotY - liqY);

    // 4 Beveled Buoyant Ice Cubes bobbing & tilting at the cola top!
    if (liquidLevel > 0.14) {
      const liqHalfW = botHalfW + (topHalfW - botHalfW) * Math.min(1, liquidLevel);
      for (const ic of iceCubes) {
        const bob = Math.sin(t * (phase === 'pouring' ? 7.2 : 2.8) + ic.phase) * (phase === 'pouring' ? 4.2 : 2.0);
        const ix = cx + ic.u * (liqHalfW - 14);
        const iy = Math.min(glassBotY - 18, liqY + 15 + bob);
        drawBeveledIceCube(ctx, ix, iy, ic.sz, ic.rot + Math.sin(t * 2.5 + ic.phase) * 0.08);
      }
    }

    // Creamy Fizzy Caramel Cola Foam Head with wavy bubble meniscus
    const fg = ctx.createLinearGradient(0, foamY, 0, liqY + 5);
    fg.addColorStop(0, '#FFFBEB');
    fg.addColorStop(0.65, '#FEF3C7');
    fg.addColorStop(1, '#D97706');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(cx - topHalfW - 4, liqY + 3);
    ctx.lineTo(cx - topHalfW - 4, foamY);
    for (let x = cx - topHalfW; x <= cx + topHalfW + 12; x += 14) {
      ctx.lineTo(x, foamY + Math.sin(x * 0.12 + t * 9) * (phase === 'pouring' ? 2.6 : 1.0));
    }
    ctx.lineTo(cx + topHalfW + 4, liqY + 3);
    ctx.closePath();
    ctx.fill();

    // Sparkling Carbonation Bubbles
    for (let i = 0; i < bubbles.length; i++) {
      const b = bubbles[i];
      const by = glassBotY - b.v * glassH;
      const halfAtV = botHalfW + (topHalfW - botHalfW) * b.v;
      const bx = cx + b.u * (halfAtV - 7);
      ctx.fillStyle = 'rgba(254, 243, 199, 0.72)';
      ctx.beginPath();
      ctx.arc(bx, by, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore(); // end glass clip

    // 6. Surface-Tension Meniscus Dome bulging cleanly OVER rim (`95% -> 99.9%`!)
    if (totalLvl >= 0.95 && totalLvl <= 1.002) {
      const domeH = Math.min(13, (totalLvl - 0.945) * 210);
      const dg = ctx.createLinearGradient(0, rimY - domeH, 0, rimY + 2);
      dg.addColorStop(0, '#FFFBEB');
      dg.addColorStop(1, '#FDE68A');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.moveTo(cx - topHalfW + 2, rimY);
      ctx.quadraticCurveTo(cx, rimY - domeH * 1.9, cx + topHalfW - 2, rimY);
      ctx.closePath();
      ctx.fill();

      // Sparkling surface-tension specular highlight on dome peak!
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 24, rimY - domeH * 0.72);
      ctx.quadraticCurveTo(cx, rimY - domeH * 1.1, cx + 18, rimY - domeH * 0.78);
      ctx.stroke();
    }

    // 7. Overflowing Caramel Foam Waterfall on Spill!
    if (outcome?.kind === 'spill') {
      ctx.fillStyle = 'rgba(254, 243, 199, 0.92)';
      const spillH = Math.min(glassH * 0.72, phaseT * 240);
      roundRectPath(ctx, cx - topHalfW - 11, rimY, 13, spillH, 6); ctx.fill();
      roundRectPath(ctx, cx + topHalfW - 2, rimY, 13, spillH * 0.85, 6); ctx.fill();
    }

    // 8. Heavy Crystal Glass Rim, Base Refraction, Specular Glints & Cold Condensation Droplets!
    // Thick crystal glass bottom refraction slab
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.fillRect(cx - botHalfW + 3, glassBotY - 12, botHalfW * 2 - 6, 10);

    clipGlassPath();
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.76)';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Curved specular vertical light streaks on glass
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - topHalfW + 12, rimY + 14);
    ctx.lineTo(cx - botHalfW + 10, glassBotY - 16);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx + topHalfW - 14, rimY + 24);
    ctx.lineTo(cx + botHalfW - 12, glassBotY - 22);
    ctx.stroke();

    // Glistening cold condensation droplets outside glass!
    for (const d of droplets) {
      const dy = rimY + d.v * glassH;
      const halfAtD = topHalfW + (botHalfW - topHalfW) * d.v;
      const dx = cx + d.u * (halfAtD - 4);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.beginPath();
      ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.arc(dx + 0.6, dy + 0.9, d.r * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }

    // 9. Measurement Ticks + Glowing 100% Danger Rim Line
    const dangerPulse = totalLvl > 0.80 ? (0.65 + Math.sin(t * 18) * 0.35) : 1;
    ctx.strokeStyle = `rgba(220, 38, 38, ${dangerPulse.toFixed(2)})`;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(cx - topHalfW - 14, rimY);
    ctx.lineTo(cx + topHalfW + 14, rimY);
    ctx.stroke();
    ctx.setLineDash([]);
    fillFittedText(ctx, '100% 满!', cx + topHalfW + 40, rimY, 56, 12.2, {
      weight: 900,
      color: '#DC2626',
    });

    for (const mk of [0.8, 0.5]) {
      const my = glassBotY - mk * glassH;
      const hw = botHalfW + (topHalfW - botHalfW) * mk;
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.62)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + hw - 10, my);
      ctx.lineTo(cx + hw + 10, my);
      ctx.stroke();
      fillFittedText(ctx, `${Math.round(mk * 100)}%`, cx + hw + 28, my, 36, 11, {
        weight: 800,
        color: '#64748B',
      });
    }

    // Crisp live fill percentage readout centered inside glass
    const livePct = Math.min(109.9, totalLvl * 100).toFixed(1);
    fillFittedText(ctx, `${livePct}%`, cx, glassBotY - glassH * 0.45, topHalfW * 1.55, 31, {
      weight: 900,
      color: totalLvl > 0.999 ? '#F87171' : (totalLvl >= 0.96 ? '#FACC15' : '#FFFFFF'),
      strokeColor: '#1E1B18',
      strokeWidth: 4.5,
    });

    // Flying cola spill droplets
    for (let i = 0; i < spills.length; i++) {
      const sp = spills[i];
      ctx.fillStyle = sp.col;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }

    juice.draw(ctx);
    ctx.restore();

    // 10. Mode Tip Pill on Counter
    drawBadge(ctx, cx, glassBotY + 42, `${mode.name} · ${mode.tip}`, {
      bg: 'rgba(127, 29, 29, 0.92)',
      color: '#FEF3C7',
      border: '#F87171',
      fontSize: 11.4,
      h: 26,
      padX: 11,
    });

    // 11. Result Banner cleanly ABOVE dispenser (never covers tap or glass!)
    if (phase === 'result' && outcome) {
      const cardW = Math.min(w - 30, 336);
      const cardY = safe.top + 52;
      ctx.fillStyle = outcome.bg;
      roundRectPath(ctx, cx - cardW * 0.5, cardY, cardW, 108, 16);
      ctx.fill();
      ctx.strokeStyle = outcome.border;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      fillFittedText(ctx, outcome.headline, cx, cardY + 24, cardW - 22, 16.5, { weight: 900, color: '#FFFFFF' });
      fillFittedText(ctx, outcome.bigValue, cx, cardY + 59, cardW - 22, 33, {
        weight: 900,
        color: outcome.valCol,
        strokeColor: '#0F172A',
        strokeWidth: 4.5,
      });
      fillFittedText(ctx, outcome.sub, cx, cardY + 90, cardW - 22, 12.2, { weight: 800, color: '#F1F5F9' });
    }

    return layout;
  }

  startRound();

  return {
    audio,
    update,
    draw,
    triggerTap,
    reset() {
      roundNum = 0;
      perfectStreak = 0;
      startRound();
    },
    getState() {
      return { phase, phaseT, roundNum, bestPct, perfectStreak, mode, outcome };
    },
  };
}
