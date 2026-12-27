/**
 * 《冰可乐火山：空降曼妥思 99.9%》
 * 100% Ice Cola fused with viral physics surprises:
 * - Mid-pour parachuting Mentos mint candy triggering explosive delayed carbonation!
 * - Mid-pour giant crystal ice brick triggering Archimedes splash displacement!
 * - High-pressure shaken cola dispenser trembling under PSI!
 * - Win at 97.5%–99.9%: Crowned Rubber Duck pops up surfing the bulging surface-tension dome!
 * - Spill > 100%: 3-Meter Cola Volcano Geyser blasts the soda nozzle away & splatters dripping
 *   cola droplets right onto the phone screen glass!!
 */
import {
  drawCachedBg, roundRectPath, fillFittedText, drawBadge, createJuice,
} from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const COLA_EVENTS = [
  {
    id: 'mentos',
    name: '🍬 空降曼妥思冰可乐',
    pourRate: 0.34,
    foamLag: 0.195,
    triggerAt: 0.32,
    tip: '小心！半路会空降一颗曼妥思，气泡将狂暴喷涌！',
    spillHead: '🌋 曼妥思火山大爆发！喷飞龙头！',
    spillSub: '喷了 3.8 米高！快拿纸擦擦你的手机屏幕吧哈哈哈！',
  },
  {
    id: 'icebrick',
    name: '🧊 砸入巨型冰砖冰可乐',
    pourRate: 0.37,
    foamLag: 0.145,
    triggerAt: 0.42,
    tip: '高空坠落巨型方冰！落水瞬间液面猛涨 +15%！',
    spillHead: '💦 巨冰砸出十米浪花！洒满一桌！',
    spillSub: '阿基米德笑着给你点了个赞：忘记算冰块排水量了吧！',
  },
  {
    id: 'shaken',
    name: '⚡ 狂摇10秒高压冰可乐',
    pourRate: 0.46,
    foamLag: 0.175,
    triggerAt: 0.28,
    tip: '刚剧烈摇晃十秒！气压爆表关阀后泡沫疯狂蹿升！',
    spillHead: '💥 高压可乐喷泉直冲天花板！',
    spillSub: '谁让你摇了十秒才开阀的！满屏可乐水滴滑落中！',
  },
];

export function createPourFullCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'pour_fizz', 'splash_spill', 'jade_jackpot', 'slowmo_whoosh',
    'ouch_bonk', 'scale_beep', 'base:pop', 'base:rocket', 'base:boing', 'base:click',
  ]);
  const juice = createJuice();

  let t = 0;
  let roundNum = 0;
  let mode = COLA_EVENTS[0];
  let phase = 'pouring'; // 'pouring' | 'settling' | 'result'
  let phaseT = 0;

  let liquidLevel = 0.08;
  let foamThickness = 0.035;
  let residualSurge = 0;
  let streamTop = 0.0;
  let fizzTimer = 0;
  let leverRecoil = 0;
  let lastBeepMark = 0;

  // Mid-pour surprise drop-in prop (Mentos or Giant Ice Brick!)
  let dropSpawned = false;
  let dropLanded = false;
  let dropY = -40;
  let dropXOff = -28;
  let dropVy = 0;
  let mentosFizzActive = false;

  // Volcanic eruption / screen splatter & surfing duck reward!
  let eruptionActive = false;
  let eruptionH = 0;
  let nozzleFlyY = 0;
  let nozzleFlyRot = 0;
  let duckPop = 0;

  let bestPct = 0;
  let perfectStreak = 0;
  let outcome = null;

  const bubbles = [];
  const spills = [];
  const screenDrops = []; // Cola drops splattered right onto phone screen glass!
  const droplets = [];
  const iceCubes = [
    { u: -0.35, rot: -0.26, sz: 21, phase: 0.2 },
    { u: 0.04, rot: 0.19, sz: 24, phase: 1.5 },
    { u: 0.34, rot: -0.15, sz: 20, phase: 2.8 },
  ];

  for (let i = 0; i < 16; i++) {
    droplets.push({ u: -0.78 + Math.random() * 1.56, v: 0.12 + Math.random() * 0.78, r: 1.6 + Math.random() * 2.3, vy: 0.008 + Math.random() * 0.014 });
  }

  function startRound() {
    roundNum++;
    mode = COLA_EVENTS[(roundNum - 1) % COLA_EVENTS.length];
    phase = 'pouring';
    phaseT = 0;
    liquidLevel = 0.07;
    foamThickness = 0.035;
    residualSurge = 0;
    streamTop = 0;
    fizzTimer = 0;
    leverRecoil = 0;
    lastBeepMark = 0;
    dropSpawned = false;
    dropLanded = false;
    dropY = -60;
    dropXOff = -24;
    dropVy = 0;
    mentosFizzActive = false;
    eruptionActive = false;
    eruptionH = 0;
    nozzleFlyY = 0;
    nozzleFlyRot = 0;
    duckPop = 0;
    outcome = null;
    bubbles.length = 0;
    spills.length = 0;
    screenDrops.length = 0;
  }

  function emitSpillDrops(cx, rimY, rimHalfW, count = 12) {
    for (let i = 0; i < count; i++) {
      if (spills.length >= 60) break;
      const side = i % 2 === 0 ? -1 : 1;
      spills.push({
        x: cx + side * (Math.random() * rimHalfW),
        y: rimY,
        vx: side * (30 + Math.random() * 130),
        vy: -140 - Math.random() * 240,
        r: 4 + Math.random() * 6,
        col: Math.random() < 0.55 ? '#FEF3C7' : '#7C2D12',
        life: 1.1 + Math.random() * 0.5,
      });
    }
  }

  function splatterPhoneScreen(w, h) {
    screenDrops.length = 0;
    for (let i = 0; i < 24; i++) {
      screenDrops.push({
        x: 22 + Math.random() * (w - 44),
        y: 64 + Math.random() * (h - 140),
        r: 6 + Math.random() * 13,
        vy: 14 + Math.random() * 28,
        col: i % 3 === 0 ? 'rgba(254, 243, 199, 0.72)' : 'rgba(124, 45, 18, 0.58)',
        streak: 0,
      });
    }
  }

  function finalizeResult(spilled, layout) {
    phase = 'result';
    phaseT = 0;
    const totalPct = Number(((liquidLevel + foamThickness) * 100).toFixed(1));

    if (spilled) {
      perfectStreak = 0;
      eruptionActive = true;
      audio.play('base:rocket', 0.88, 1.04);
      audio.play('splash_spill', 0.92, 0.96);
      juice.punch(12, 1, 0, 0.02);
      if (layout) {
        emitSpillDrops(layout.cx, layout.rimY, layout.topHalfW, 24);
        splatterPhoneScreen(layout.w, layout.h);
      }
      outcome = {
        kind: 'spill',
        pct: totalPct,
        headline: mode.spillHead,
        bigValue: `喷爆 +${Math.max(0.4, (totalPct - 100)).toFixed(1)}%`,
        sub: mode.spillSub,
        bg: 'rgba(153, 27, 27, 0.95)',
        border: '#F87171',
        valCol: '#FEF08A',
      };
      return;
    }

    if (!isFeed && totalPct > bestPct) bestPct = totalPct;

    if (totalPct >= 97.0) {
      perfectStreak++;
      duckPop = 1.0;
      audio.play('jade_jackpot', 0.94, 1.08);
      setTimeout(() => audio.play('base:boing', 0.75, 1.25), 140);
      outcome = {
        kind: 'god',
        pct: totalPct,
        headline: '🦆 徒手镇压可乐火山！小黄鸭冲浪封神！',
        bigValue: `${Math.min(99.9, totalPct).toFixed(1)}% 物理奇迹`,
        sub: '泡沫高高鼓出杯口却一滴未洒！皇冠小黄鸭稳坐穹顶！',
        bg: 'rgba(15, 23, 42, 0.96)',
        border: '#FACC15',
        valCol: '#FEF08A',
      };
    } else if (totalPct >= 89.5) {
      perfectStreak++;
      audio.play('jade_jackpot', 0.78, 1.02);
      outcome = {
        kind: 'great',
        pct: totalPct,
        headline: '🥤 冰爽好手艺！成功压住曼妥思！',
        bigValue: `${totalPct.toFixed(1)}% 险胜`,
        sub: '差一点点就能召唤「皇冠冲浪小黄鸭」！再晚 0.08 秒！',
        bg: 'rgba(6, 78, 59, 0.95)',
        border: '#34D399',
        valCol: '#A7F3D0',
      };
    } else if (totalPct >= 70.0) {
      perfectStreak = 0;
      audio.play('base:click', 0.72, 1.12);
      outcome = {
        kind: 'ok',
        pct: totalPct,
        headline: '🤏 怂了！还没喂饱曼妥思呢！',
        bigValue: `${totalPct.toFixed(1)}% 保守派`,
        sub: '胆子大点！冲进 97% 以上触发张力穹顶召唤小黄鸭！',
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
        headline: '🤣 关太快啦！杯底才刚湿了一点！',
        bigValue: `${totalPct.toFixed(1)}% 迷你口`,
        sub: '等曼妥思掉进杯子里气泡暴涨再踩刹车更刺激！',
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
      const mentosBoost = mentosFizzActive ? 1.24 : 1.0;
      residualSurge = mode.foamLag * mentosBoost * (0.88 + Math.random() * 0.22);
      audio.play('base:click', 0.78, 1.24);
      audio.play('slowmo_whoosh', 0.62, 1.12);
      return true;
    }
    if (phase === 'result' && phaseT >= 0.44) {
      audio.play('base:click', 0.58, 1.12);
      startRound();
      return true;
    }
    return false;
  }

  function update(dt, layout) {
    const step = Math.min(dt, 0.05);
    t += step;
    juice.update(step);
    if (leverRecoil > 0) leverRecoil = Math.max(0, leverRecoil - step * 6);
    if (duckPop > 0) duckPop = Math.max(0, duckPop - step * 3.5);

    for (const d of droplets) {
      d.v += d.vy * step;
      if (d.v > 0.92) { d.v = 0.1 + Math.random() * 0.2; d.u = -0.78 + Math.random() * 1.56; }
    }

    // Screen cola droplets slowly sliding down the phone screen glass after volcano eruption!
    for (const sd of screenDrops) {
      sd.y += sd.vy * step;
      sd.streak = Math.min(34, sd.streak + sd.vy * step * 0.65);
    }

    // Crazy extra carbonation bubbles when Mentos is fizzing at bottom of glass!
    const bubbleChance = mentosFizzActive ? 0.98 : (phase === 'pouring' ? 0.90 : 0.45);
    if (bubbles.length < 95 && Math.random() < bubbleChance) {
      bubbles.push({
        u: mentosFizzActive ? (-0.28 + (Math.random() - 0.5) * 0.36) : ((Math.random() - 0.5) * 0.84),
        v: mentosFizzActive ? (0.04 + Math.random() * 0.08) : (Math.random() * Math.max(0.05, liquidLevel - 0.02)),
        r: (mentosFizzActive ? 2.4 : 1.5) + Math.random() * 3.4,
        vy: (mentosFizzActive ? 0.52 : 0.26) + Math.random() * 0.40,
      });
    }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.v += b.vy * step;
      if (b.v >= liquidLevel) bubbles.splice(i, 1);
    }

    for (let i = spills.length - 1; i >= 0; i--) {
      const sp = spills[i];
      sp.x += sp.vx * step; sp.y += sp.vy * step; sp.vy += 460 * step; sp.life -= step;
      if (sp.life <= 0) spills.splice(i, 1);
    }

    // Mid-pour surprise drop-in kinematics (Mentos or Giant Ice Brick!)
    if (dropSpawned && !dropLanded && layout) {
      const liqY = layout.glassBotY - Math.min(1, liquidLevel) * layout.glassH;
      dropVy += (mode.id === 'mentos' ? 190 : 520) * step;
      dropY += dropVy * step;
      if (dropY >= liqY) {
        dropLanded = true;
        audio.play('base:pop', 0.88, mode.id === 'mentos' ? 1.25 : 0.82);
        juice.punch(5.5, 0, 1, 0);
        if (mode.id === 'mentos') {
          mentosFizzActive = true;
          foamThickness += 0.065; // Instant Mentos foam burst!
        } else if (mode.id === 'icebrick') {
          liquidLevel += 0.145; // Instant Archimedes ice-brick jump!
          emitSpillDrops(layout.cx, liqY, layout.topHalfW * 0.5, 8);
        }
      }
    }

    if (eruptionActive) {
      eruptionH = Math.min(460, eruptionH + step * 1150);
      nozzleFlyY -= step * 520;
      nozzleFlyRot += step * 8.5;
    }

    if (phase === 'pouring') {
      phaseT += step;
      fizzTimer += step;
      if (!isFeed && fizzTimer >= 0.48) {
        fizzTimer = 0;
        audio.play('pour_fizz', 0.54, 0.96 + liquidLevel * 0.35);
      }

      // Spawn the surprise mid-pour Mentos / Giant Ice Brick right on cue!
      if (!dropSpawned && (mode.id === 'mentos' || mode.id === 'icebrick') && liquidLevel >= mode.triggerAt) {
        dropSpawned = true;
        dropY = layout ? layout.nozzleY - 40 : 120;
        dropVy = mode.id === 'mentos' ? 70 : 140;
      }

      const mentosMul = mentosFizzActive ? 1.32 : 1.0;
      liquidLevel += mode.pourRate * step;
      foamThickness = Math.min(0.32, foamThickness + mode.pourRate * 0.24 * mentosMul * step);

      const total = liquidLevel + foamThickness;
      if (!isFeed) {
        const mark = total >= 0.86 ? 3 : total >= 0.72 ? 2 : total >= 0.58 ? 1 : 0;
        if (mark > lastBeepMark) {
          lastBeepMark = mark;
          audio.play('scale_beep', 0.34, 0.95 + mark * 0.15);
        }
      }

      if (total >= 1.005) {
        if (isFeed) startRound();
        else finalizeResult(true, layout);
      }
    } else if (phase === 'settling') {
      phaseT += step;
      if (streamTop < 1.0) streamTop = Math.min(1.0, streamTop + step * 3.8);

      const surgeRate = residualSurge * Math.min(1, step * 3.0);
      residualSurge -= surgeRate;
      liquidLevel += surgeRate * 0.38;
      foamThickness += surgeRate * 0.62;

      const total = liquidLevel + foamThickness;
      if (total > 1.002) {
        finalizeResult(true, layout);
      } else if (phaseT >= 0.90 && residualSurge < 0.004) {
        if (layout && total >= 0.970) {
          juice.burst(layout.cx, layout.rimY, 40, ['#FACC15', '#FEF08A', '#FFFFFF', '#F87171'], 230, 5.2);
        }
        finalizeResult(false, layout);
      }
    } else if (phase === 'result') {
      phaseT += step;
    }
  }

  function drawBeveledIceCube(ctx, x, y, sz, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const ig = ctx.createLinearGradient(-sz * 0.5, -sz * 0.5, sz * 0.5, sz * 0.5);
    ig.addColorStop(0, 'rgba(255, 255, 255, 0.62)');
    ig.addColorStop(0.5, 'rgba(224, 242, 254, 0.30)');
    ig.addColorStop(1, 'rgba(254, 215, 170, 0.22)');
    ctx.fillStyle = ig;
    roundRectPath(ctx, -sz * 0.5, -sz * 0.5, sz, sz, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    roundRectPath(ctx, -sz * 0.34, -sz * 0.34, sz * 0.34, sz * 0.16, 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSurfingCrownDuck(ctx, x, y) {
    ctx.save();
    const sc = 1 + duckPop * 0.45;
    const bob = Math.sin(t * 7) * 2.5;
    ctx.translate(x, y + bob);
    ctx.scale(sc, sc);
    // Cute Yellow Rubber Duck body & head
    ctx.fillStyle = '#FACC15';
    ctx.beginPath(); ctx.ellipse(0, -10, 18, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10, -24, 11, 0, Math.PI * 2); ctx.fill();
    // Orange beak
    ctx.fillStyle = '#F97316';
    ctx.beginPath(); ctx.ellipse(21, -23, 6, 3.5, 0.1, 0, Math.PI * 2); ctx.fill();
    // Cool eye
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.arc(14, -26, 2.2, 0, Math.PI * 2); ctx.fill();
    // Tiny Golden Crown!
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(3, -34); ctx.lineTo(5, -43); ctx.lineTo(10, -37); ctx.lineTo(15, -43); ctx.lineTo(17, -34);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const glassBotY = opts.glassBotY ?? (safe.bottom - 128);
    const glassH = Math.min(266, Math.max(198, h * 0.35));
    const rimY = glassBotY - glassH;
    const topHalfW = Math.min(82, w * 0.215);
    const botHalfW = topHalfW * 0.72;
    const nozzleY = rimY - 78;
    const layout = { cx, rimY, glassBotY, glassH, topHalfW, botHalfW, nozzleY, w, h };

    // 1. Warm Retro Diner Café Backdrop + Checkerboard Strip + Counter
    drawCachedBg(ctx, w, h, '#FFF5F5', '#FFE4E6', '#FFFBEB');
    const sunG = ctx.createRadialGradient(cx, rimY + 30, 12, cx, rimY + 30, w * 0.68);
    sunG.addColorStop(0, 'rgba(255, 255, 255, 0.90)');
    sunG.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sunG;
    ctx.fillRect(0, 0, w, h);

    const counterY = glassBotY + 12;
    for (let x = 0; x < w; x += 22) {
      ctx.fillStyle = Math.floor(x / 22) % 2 === 0 ? 'rgba(220, 38, 38, 0.16)' : 'rgba(255, 255, 255, 0.5)';
      ctx.fillRect(x, counterY - 12, 22, 12);
    }

    const cg = ctx.createLinearGradient(0, counterY, 0, h);
    cg.addColorStop(0, '#991B1B');
    cg.addColorStop(0.18, '#7F1D1D');
    cg.addColorStop(1, '#450A0A');
    ctx.fillStyle = cg;
    ctx.fillRect(0, counterY, w, h - counterY);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(0, counterY, w, 4);

    // Vintage red-white coaster mat
    ctx.fillStyle = 'rgba(254, 242, 242, 0.92)';
    ctx.beginPath(); ctx.ellipse(cx, glassBotY + 9, botHalfW + 24, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#DC2626'; ctx.lineWidth = 2; ctx.stroke();

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 2. Retro Red-Chrome Soda Fountain Dispenser (trembles on Shaken mode; BLASTS OFF on Volcano Eruption!)
    ctx.save();
    const shakeX = (mode.id === 'shaken' && phase === 'pouring') ? Math.sin(t * 58) * 3.5 : 0;
    ctx.translate(cx + shakeX, nozzleY + nozzleFlyY);
    ctx.rotate(nozzleFlyRot);
    const chG = ctx.createLinearGradient(-16, 0, 16, 0);
    chG.addColorStop(0, '#94A3B8'); chG.addColorStop(0.45, '#F8FAFC'); chG.addColorStop(1, '#64748B');
    ctx.fillStyle = chG;
    roundRectPath(ctx, -14, -40, 28, 20, 5); ctx.fill();
    const hdG = ctx.createLinearGradient(-32, -26, 32, 6);
    hdG.addColorStop(0, '#EF4444'); hdG.addColorStop(0.5, '#DC2626'); hdG.addColorStop(1, '#991B1B');
    ctx.fillStyle = hdG;
    roundRectPath(ctx, -32, -26, 64, 32, 10); ctx.fill();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-22, -9); ctx.bezierCurveTo(-8, -17, 8, -2, 22, -11); ctx.stroke();
    ctx.fillStyle = chG;
    roundRectPath(ctx, -13, 4, 26, 17, 5); ctx.fill();
    ctx.save();
    ctx.translate(28, -10);
    ctx.rotate(phase === 'pouring' ? -0.44 : (0.34 + leverRecoil * 0.25));
    ctx.fillStyle = phase === 'pouring' ? '#10B981' : '#F8FAFC';
    roundRectPath(ctx, 0, -5, 36, 10, 5); ctx.fill();
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
    ctx.restore();

    // 3. Parachuting Surprise MENTOS / GIANT ICE BRICK dropping into glass mid-pour!!
    if (dropSpawned && !dropLanded) {
      const dx = cx + dropXOff;
      ctx.save();
      ctx.translate(dx, dropY);
      if (mode.id === 'mentos') {
        // Tiny red parachute + gleaming white Mentos pill!
        ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(-14, -26); ctx.lineTo(-4, -5); ctx.moveTo(14, -26); ctx.lineTo(4, -5); ctx.stroke();
        ctx.fillStyle = '#EF4444';
        ctx.beginPath(); ctx.arc(0, -26, 16, Math.PI, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.ellipse(0, 0, 12, 7.5, 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 2; ctx.stroke();
        fillFittedText(ctx, '🍬 曼妥思来啦!', 0, -48, 92, 11.5, { weight: 900, color: '#DC2626', strokeColor: '#FFFFFF', strokeWidth: 3 });
      } else {
        drawBeveledIceCube(ctx, 0, 0, 38, t * 4);
        fillFittedText(ctx, '🧊 巨冰空降!', 0, -34, 86, 11.5, { weight: 900, color: '#0284C7', strokeColor: '#FFFFFF', strokeWidth: 3 });
      }
      ctx.restore();
    }

    const clipGlassPath = () => {
      ctx.beginPath();
      ctx.moveTo(cx - topHalfW, rimY);
      ctx.lineTo(cx + topHalfW, rimY);
      ctx.lineTo(cx + botHalfW, glassBotY);
      ctx.lineTo(cx - botHalfW, glassBotY);
      ctx.closePath();
    };

    clipGlassPath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
    ctx.fill();

    // 4. Falling Aerated Cola Pour Stream
    const totalLvl = Math.min(1.06, liquidLevel + foamThickness);
    const topSurfY = glassBotY - Math.min(1.0, totalLvl) * glassH;
    if ((phase === 'pouring' || (phase === 'settling' && streamTop < 0.99)) && !eruptionActive) {
      const sStartY = nozzleY + 20 + streamTop * Math.max(0, topSurfY - (nozzleY + 20));
      const wobble = Math.sin(t * 36) * 1.4;
      ctx.fillStyle = '#431407';
      ctx.beginPath();
      ctx.moveTo(cx - 6.5, sStartY); ctx.lineTo(cx + 6.5, sStartY);
      ctx.lineTo(cx + 5 + wobble, topSurfY + 8); ctx.lineTo(cx - 5 + wobble, topSurfY + 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.44)';
      ctx.fillRect(cx - 3.5, sStartY, 2, Math.max(0, topSurfY - sStartY));
    }

    // 5. Clipped Backlit Ruby-Caramel Cola + Floating Ice + Sunken Mentos Fizz + Creamy Foam!
    ctx.save();
    clipGlassPath();
    ctx.clip();

    const liqY = glassBotY - Math.min(1.0, liquidLevel) * glassH;
    const foamY = glassBotY - Math.min(1.0, totalLvl) * glassH;

    const lg = ctx.createLinearGradient(cx - topHalfW, liqY, cx + topHalfW, glassBotY);
    lg.addColorStop(0, '#7C2D12'); lg.addColorStop(0.22, '#431407'); lg.addColorStop(0.55, '#270B03'); lg.addColorStop(0.85, '#431407'); lg.addColorStop(1, '#9A3412');
    ctx.fillStyle = lg;
    ctx.fillRect(cx - topHalfW - 4, liqY, topHalfW * 2 + 8, glassBotY - liqY + 4);

    // Sunken glowing white Mentos tablet furiously fizzing at bottom of cup!
    if (mentosFizzActive) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.ellipse(cx + dropXOff * 0.7, glassBotY - 18, 12, 7, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 2; ctx.stroke();
    }

    // Buoyant Ice Cubes (+ Giant Ice Brick if dropped!)
    if (liquidLevel > 0.14) {
      const liqHalfW = botHalfW + (topHalfW - botHalfW) * Math.min(1, liquidLevel);
      for (const ic of iceCubes) {
        const bob = Math.sin(t * (phase === 'pouring' ? 7.4 : 2.8) + ic.phase) * (phase === 'pouring' ? 4.2 : 2.0);
        drawBeveledIceCube(ctx, cx + ic.u * (liqHalfW - 14), Math.min(glassBotY - 18, liqY + 15 + bob), ic.sz, ic.rot);
      }
      if (dropLanded && mode.id === 'icebrick') {
        drawBeveledIceCube(ctx, cx - 12, Math.min(glassBotY - 26, liqY + 26 + Math.sin(t * 5) * 3), 36, 0.18);
      }
    }

    // Creamy Fizzy Cola Foam Head
    const fg = ctx.createLinearGradient(0, foamY, 0, liqY + 5);
    fg.addColorStop(0, '#FFFBEB'); fg.addColorStop(0.65, '#FEF3C7'); fg.addColorStop(1, '#D97706');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(cx - topHalfW - 4, liqY + 3);
    ctx.lineTo(cx - topHalfW - 4, foamY);
    for (let x = cx - topHalfW; x <= cx + topHalfW + 12; x += 14) {
      ctx.lineTo(x, foamY + Math.sin(x * 0.12 + t * 11) * (mentosFizzActive ? 3.8 : 2.0));
    }
    ctx.lineTo(cx + topHalfW + 4, liqY + 3);
    ctx.closePath(); ctx.fill();

    for (const b of bubbles) {
      const by = glassBotY - b.v * glassH;
      const halfAtV = botHalfW + (topHalfW - botHalfW) * b.v;
      ctx.fillStyle = 'rgba(254, 243, 199, 0.78)';
      ctx.beginPath(); ctx.arc(cx + b.u * (halfAtV - 7), by, b.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // 6. 3-METER COLA VOLCANO GEYSER BLASTING UPWARD ON OVERFLOW!!
    if (eruptionActive) {
      const gTop = Math.max(0, rimY - eruptionH);
      const gg = ctx.createLinearGradient(cx - 26, rimY, cx + 26, rimY);
      gg.addColorStop(0, '#FEF3C7'); gg.addColorStop(0.5, '#9A3412'); gg.addColorStop(1, '#FEF3C7');
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.moveTo(cx - 28, rimY + 6);
      ctx.lineTo(cx + 28, rimY + 6);
      ctx.lineTo(cx + 16 + Math.sin(t * 26) * 5, gTop);
      ctx.lineTo(cx - 16 + Math.sin(t * 26) * 5, gTop);
      ctx.closePath(); ctx.fill();
      // Giant foam plume top
      ctx.fillStyle = '#FFFBEB';
      for (let p = -2; p <= 2; p++) {
        ctx.beginPath();
        ctx.arc(cx + p * 18, gTop + 14 + Math.abs(p) * 8, 22 - Math.abs(p) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Side foam waterfalls
      ctx.fillStyle = 'rgba(254, 243, 199, 0.92)';
      const spillH = Math.min(glassH * 0.78, phaseT * 260);
      roundRectPath(ctx, cx - topHalfW - 11, rimY, 13, spillH, 6); ctx.fill();
      roundRectPath(ctx, cx + topHalfW - 2, rimY, 13, spillH * 0.88, 6); ctx.fill();
    }

    // 7. Surface-Tension Meniscus Dome + CROWNED SURFING RUBBER DUCK ON 97%–99.9%!!
    if (!eruptionActive && totalLvl >= 0.945 && totalLvl <= 1.002) {
      const domeH = Math.min(14, (totalLvl - 0.94) * 210);
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.moveTo(cx - topHalfW + 2, rimY);
      ctx.quadraticCurveTo(cx, rimY - domeH * 1.9, cx + topHalfW - 2, rimY);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.94)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(cx - 24, rimY - domeH * 0.72); ctx.quadraticCurveTo(cx, rimY - domeH * 1.1, cx + 18, rimY - domeH * 0.78); ctx.stroke();

      if (phase === 'result' && outcome?.kind === 'god') {
        drawSurfingCrownDuck(ctx, cx, rimY - domeH * 0.85);
      }
    }

    // 8. Crystal Glass Outline, Specular Glints & Condensation Droplets
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.fillRect(cx - botHalfW + 3, glassBotY - 12, botHalfW * 2 - 6, 10);
    clipGlassPath();
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.78)'; ctx.lineWidth = 3.2; ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.74)'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - topHalfW + 12, rimY + 14); ctx.lineTo(cx - botHalfW + 10, glassBotY - 16); ctx.stroke();

    for (const d of droplets) {
      const dy = rimY + d.v * glassH;
      const halfAtD = topHalfW + (botHalfW - topHalfW) * d.v;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.beginPath(); ctx.arc(cx + d.u * (halfAtD - 4), dy, d.r, 0, Math.PI * 2); ctx.fill();
    }

    // Danger rim & live % readout
    const dangerPulse = totalLvl > 0.78 ? (0.65 + Math.sin(t * 20) * 0.35) : 1;
    ctx.strokeStyle = `rgba(220, 38, 38, ${dangerPulse.toFixed(2)})`;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(cx - topHalfW - 14, rimY); ctx.lineTo(cx + topHalfW + 14, rimY); ctx.stroke();
    ctx.setLineDash([]);
    fillFittedText(ctx, '100% 爆!', cx + topHalfW + 40, rimY, 58, 12.2, { weight: 900, color: '#DC2626' });

    const livePct = Math.min(109.9, totalLvl * 100).toFixed(1);
    fillFittedText(ctx, `${livePct}%`, cx, glassBotY - glassH * 0.45, topHalfW * 1.55, 31, {
      weight: 900,
      color: totalLvl > 0.999 ? '#F87171' : (totalLvl >= 0.96 ? '#FACC15' : '#FFFFFF'),
      strokeColor: '#1E1B18',
      strokeWidth: 4.5,
    });

    for (const sp of spills) {
      ctx.fillStyle = sp.col;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); ctx.fill();
    }

    juice.draw(ctx);
    ctx.restore();

    // 9. DRIPPING COLA SPLATTERS ON THE PHONE SCREEN GLASS AFTER VOLCANO BLAST!!
    if (screenDrops.length > 0) {
      for (const sd of screenDrops) {
        ctx.fillStyle = sd.col;
        if (sd.streak > 2) {
          roundRectPath(ctx, sd.x - sd.r * 0.42, sd.y - sd.streak, sd.r * 0.84, sd.streak, sd.r * 0.4);
          ctx.fill();
        }
        ctx.beginPath(); ctx.arc(sd.x, sd.y, sd.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath(); ctx.arc(sd.x - sd.r * 0.28, sd.y - sd.r * 0.28, sd.r * 0.28, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 10. Mode Tip Pill on Counter
    drawBadge(ctx, cx, glassBotY + 42, `${mode.name} · ${mode.tip}`, {
      bg: 'rgba(127, 29, 29, 0.92)',
      color: '#FEF3C7',
      border: '#F87171',
      fontSize: 11.2,
      h: 26,
      padX: 10,
    });

    // 11. Result Banner cleanly at top
    if (phase === 'result' && outcome) {
      const cardW = Math.min(w - 28, 340);
      const cardY = safe.top + 52;
      ctx.fillStyle = outcome.bg;
      roundRectPath(ctx, cx - cardW * 0.5, cardY, cardW, 108, 16);
      ctx.fill();
      ctx.strokeStyle = outcome.border;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      fillFittedText(ctx, outcome.headline, cx, cardY + 24, cardW - 20, 15.8, { weight: 900, color: '#FFFFFF' });
      fillFittedText(ctx, outcome.bigValue, cx, cardY + 59, cardW - 20, 32, {
        weight: 900,
        color: outcome.valCol,
        strokeColor: '#0F172A',
        strokeWidth: 4.5,
      });
      fillFittedText(ctx, outcome.sub, cx, cardY + 90, cardW - 20, 11.8, { weight: 800, color: '#F1F5F9' });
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
