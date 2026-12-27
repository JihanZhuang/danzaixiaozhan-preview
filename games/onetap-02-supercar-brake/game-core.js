/**
 * Studio-grade coastal cliff-drop braking engine for 《悬崖急刹：0.1 毫米绝命刹停》.
 * Strictly 1-tap braking toward crumbling cliff edges (ocean cliff / sunset canyon / snowy mountain).
 * Sculpted supercar, painted 50M/30M/10M distance markers, brake sparks, bullet-time caliper,
 * and parabolic tumbling cliff-plunge physics with massive splash plume!
 */
import {
  roundRectPath, fillFittedText, drawBadge, createJuice,
} from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const CLIFF_STAGES = [
  {
    id: 'ocean',
    name: '☀️ 绝壁海崖公路',
    roadCol1: '#1E293B',
    roadCol2: '#334155',
    verge1: '#15803D',
    verge2: '#166534',
    abyss1: '#075985',
    abyss2: '#0284C7',
    abyss3: '#38BDF8',
    rockTop: '#78716C',
    rockDark: '#44403C',
    grip: 1.0,
    roadLabel: '☀️ 晴天海崖 · 抓地力标准',
    fallTitle: '🌊 坠入万丈太平洋！',
    fallVal: '坠崖 288 米',
    fallJoke: '喜提海景潜水超跑！还好海豚把你顶回岸边了！',
  },
  {
    id: 'canyon',
    name: '🌅 落日断桥大峡谷',
    roadCol1: '#292524',
    roadCol2: '#44403C',
    verge1: '#9A3412',
    verge2: '#7C2D12',
    abyss1: '#450A0A',
    abyss2: '#C2410C',
    abyss3: '#FDBA74',
    rockTop: '#B45309',
    rockDark: '#7C2D12',
    grip: 0.85,
    roadLabel: '💨 峡谷沙尘路 · 刹车距离变长！',
    fallTitle: '🏜️ 飞跃断桥坠入峡谷！',
    fallVal: '坠崖 520 米',
    fallJoke: '在空中划出完美抛物线，峡谷回声响了三分钟！',
  },
  {
    id: 'snow',
    name: '❄️ 雪山绝壁冰封路',
    roadCol1: '#1E293B',
    roadCol2: '#334155',
    verge1: '#E2E8F0',
    verge2: '#CBD5E1',
    abyss1: '#0F172A',
    abyss2: '#1D4ED8',
    abyss3: '#BAE6FD',
    rockTop: '#94A3B8',
    rockDark: '#475569',
    grip: 0.72,
    roadLabel: '🧊 结冰悬崖路 · 极易打滑冲出！',
    fallTitle: '❄️ 滑出雪山飞进云海！',
    fallVal: '坠崖 888 米',
    fallJoke: '冰面根本刹不住！直接解锁高山滑雪新姿势！',
  },
];

export function createSupercarBrakeCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'tire_screech', 'car_crash', 'splash_spill', 'jade_jackpot',
    'slowmo_whoosh', 'ouch_bonk', 'clock_tick', 'base:click',
  ]);
  const juice = createJuice();

  let t = 0;
  let roundNum = 0;
  let phase = 'driving'; // 'driving' | 'braking' | 'falling' | 'result'
  let phaseT = 0;
  let stage = CLIFF_STAGES[0];
  let bestMm = null;
  let streak = 0;

  let carDist = 540; // logical px from front bumper to cliff lip (0 = cliff edge!)
  let speed = 275;
  let decel = 225;
  let roadScroll = 0;
  let slowMo = 1.0;
  let slowMoPlayed = false;
  let camZoom = 1.0;
  let outcome = null;
  let lastBeepBand = 99;

  // Cliff fall kinematics
  let fallProg = 0;
  let splashPlayed = false;

  const skids = [];
  const smoke = [];
  const sparks = [];
  const pebbles = [];
  const splinters = [];
  const splashDrops = [];
  const snowFlakes = [];

  for (let i = 0; i < 28; i++) {
    snowFlakes.push({
      x: Math.random(),
      y: Math.random(),
      r: 1.5 + Math.random() * 2.5,
      vy: 30 + Math.random() * 45,
      vx: -12 + Math.random() * 24,
    });
  }

  function startRound() {
    roundNum++;
    stage = CLIFF_STAGES[(roundNum - 1) % CLIFF_STAGES.length];
    phase = 'driving';
    phaseT = 0;
    carDist = isFeed ? 520 : (545 + Math.random() * 55);
    speed = isFeed ? 262 : Math.min(390, 274 + (roundNum - 1) * 14);
    decel = (222 + Math.random() * 22) * stage.grip;
    slowMo = 1.0;
    slowMoPlayed = false;
    camZoom = 1.0;
    fallProg = 0;
    splashPlayed = false;
    lastBeepBand = 99;
    outcome = null;
    skids.length = 0;
    smoke.length = 0;
    sparks.length = 0;
    pebbles.length = 0;
    splinters.length = 0;
    splashDrops.length = 0;
  }

  function emitSmoke(x, y, count = 2) {
    for (let i = 0; i < count; i++) {
      if (smoke.length >= 44) break;
      smoke.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 34,
        vy: 36 + Math.random() * 56,
        r: 7 + Math.random() * 9,
        life: 0.45 + Math.random() * 0.28,
        maxLife: 0.73,
      });
    }
  }

  function emitSparks(x, y, count = 3) {
    for (let i = 0; i < count; i++) {
      if (sparks.length >= 36) break;
      sparks.push({
        x: x + (Math.random() - 0.5) * 8,
        y,
        vx: (Math.random() - 0.5) * 90,
        vy: 60 + Math.random() * 110,
        life: 0.22 + Math.random() * 0.16,
        col: i % 2 === 0 ? '#FEF08A' : '#FB923C',
      });
    }
  }

  function emitPebbles(cx, edgeY, count = 12) {
    for (let i = 0; i < count; i++) {
      if (pebbles.length >= 44) break;
      pebbles.push({
        x: cx + (Math.random() - 0.5) * 84,
        y: edgeY - 2,
        vx: (Math.random() - 0.5) * 76,
        vy: -38 - Math.random() * 95,
        r: 2.5 + Math.random() * 3.8,
        col: i % 2 === 0 ? stage.rockTop : '#FACC15',
        life: 0.9 + Math.random() * 0.5,
      });
    }
  }

  function emitBarrierSplinters(cx, edgeY) {
    for (let i = 0; i < 14; i++) {
      splinters.push({
        x: cx + (Math.random() - 0.5) * 90,
        y: edgeY - 6,
        vx: (Math.random() - 0.5) * 210,
        vy: -130 - Math.random() * 140,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 16,
        w: 12 + Math.random() * 14,
        h: 4 + Math.random() * 3,
        col: i % 2 === 0 ? '#FACC15' : '#111827',
        life: 1.0 + Math.random() * 0.4,
      });
    }
  }

  function emitSplash(cx, y) {
    for (let i = 0; i < 32; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 48 + Math.random() * 165;
      splashDrops.push({
        x: cx,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 3.5 + Math.random() * 6.5,
        col: stage.id === 'ocean' ? (i % 3 === 0 ? '#FFFFFF' : '#BAE6FD') : (stage.id === 'snow' ? '#FFFFFF' : '#FDE68A'),
        life: 0.78 + Math.random() * 0.48,
      });
    }
  }

  function beginFallOffCliff(layout) {
    phase = 'falling';
    phaseT = 0;
    fallProg = 0;
    slowMo = 1.0;
    splashPlayed = false;
    audio.play('car_crash', 0.86, 1.06);
    juice.punch(11, 1, 0, 0.02);
    if (layout) {
      emitPebbles(layout.cx, layout.cliffY, 18);
      emitBarrierSplinters(layout.cx, layout.cliffY);
    }
  }

  function finalizeResult(fell) {
    phase = 'result';
    phaseT = 0;
    slowMo = 1.0;

    if (fell) {
      streak = 0;
      outcome = {
        kind: 'fall',
        mm: -1,
        headline: stage.fallTitle,
        bigValue: stage.fallVal,
        sub: stage.fallJoke,
        bg: 'rgba(127, 29, 29, 0.95)',
        border: '#F87171',
        valCol: '#FEF08A',
      };
      return;
    }

    const mm = Math.max(0.1, Number((carDist * 0.35).toFixed(1)));
    if (!isFeed && (bestMm === null || mm < bestMm)) bestMm = mm;

    if (mm <= 2.5) {
      streak++;
      audio.play('jade_jackpot', 0.92, 1.06);
      outcome = {
        kind: 'god',
        mm,
        headline: '🏆 崖边封神！前轮悬空一半！',
        bigValue: `距坠崖 ${mm} mm`,
        sub: '全网前 0.1% 绝命车神！石子滚下去了车居然稳住了！',
        bg: 'rgba(15, 23, 42, 0.95)',
        border: '#FACC15',
        valCol: '#FEF08A',
      };
    } else if (mm <= 10.0) {
      streak++;
      audio.play('jade_jackpot', 0.78, 1.0);
      outcome = {
        kind: 'pro',
        mm,
        headline: '🔥 心脏骤停！惊险保命刹停！',
        bigValue: `距坠崖 ${mm} mm`,
        sub: '差半个车头就飞进深渊了！这手速太顶！',
        bg: 'rgba(6, 78, 59, 0.95)',
        border: '#34D399',
        valCol: '#A7F3D0',
      };
    } else if (mm <= 32.0) {
      streak++;
      audio.play('base:click', 0.72, 1.18);
      outcome = {
        kind: 'safe',
        mm,
        headline: '😎 安全停稳 · 还能更极限！',
        bigValue: `距坠崖 ${mm} mm`,
        sub: '留了点安全余量，敢不敢再晚 0.1 秒踩刹车？',
        bg: 'rgba(30, 58, 138, 0.94)',
        border: '#60A5FA',
        valCol: '#DBEAFE',
      };
    } else {
      streak = 0;
      audio.play('ouch_bonk', 0.72, 1.05);
      outcome = {
        kind: 'coward',
        mm,
        headline: '🐢 怂了！离悬崖还有二里地呢！',
        bigValue: `距坠崖 ${Math.round(mm)} mm`,
        sub: '哈哈刹太早啦！再晚半秒冲进 1 毫米俱乐部！',
        bg: 'rgba(71, 85, 105, 0.94)',
        border: '#CBD5E1',
        valCol: '#F8FAFC',
      };
    }
  }

  function triggerTap() {
    audio.unlock();
    if (phase === 'driving') {
      phase = 'braking';
      phaseT = 0;
      audio.play('tire_screech', 0.88, 1.0);
      juice.punch(5.5, 0, 1, 0);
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

    for (const sf of snowFlakes) {
      sf.y += (sf.vy * dt) / 700;
      sf.x += (sf.vx * dt) / 400;
      if (sf.y > 1.02) { sf.y = -0.02; sf.x = Math.random(); }
      if (sf.x < -0.05) sf.x = 1.05;
      if (sf.x > 1.05) sf.x = -0.05;
    }

    for (let i = smoke.length - 1; i >= 0; i--) {
      const s = smoke[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.r += 22 * dt;
      s.life -= dt;
      if (s.life <= 0) smoke.splice(i, 1);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt;
      if (sp.life <= 0) sparks.splice(i, 1);
    }
    for (let i = pebbles.length - 1; i >= 0; i--) {
      const p = pebbles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= 55 * dt;
      p.life -= dt;
      if (p.life <= 0) pebbles.splice(i, 1);
    }
    for (let i = splinters.length - 1; i >= 0; i--) {
      const sp = splinters[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 120 * dt;
      sp.rot += sp.vrot * dt;
      sp.life -= dt;
      if (sp.life <= 0) splinters.splice(i, 1);
    }
    for (let i = splashDrops.length - 1; i >= 0; i--) {
      const d = splashDrops[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 0.96;
      d.vy *= 0.96;
      d.life -= dt;
      if (d.life <= 0) splashDrops.splice(i, 1);
    }

    if (phase === 'driving') {
      carDist -= speed * dt;
      roadScroll += speed * dt;

      // Rhythmic proximity radar ticks as car screams toward the cliff edge!
      if (!isFeed) {
        const band = carDist < 110 ? 1 : carDist < 220 ? 2 : carDist < 340 ? 3 : 99;
        if (band < lastBeepBand) {
          lastBeepBand = band;
          audio.play('clock_tick', 0.42, 0.95 + (4 - band) * 0.16);
        }
      }

      if (carDist <= 0) {
        carDist = 0;
        if (isFeed) startRound();
        else beginFallOffCliff(layout);
      }
    } else if (phase === 'braking') {
      phaseT += dt;
      if (carDist < 72 && carDist > 0 && speed > 18) {
        slowMo = 0.25;
        camZoom += (1.22 - camZoom) * Math.min(1, dt * 6.5);
        if (!slowMoPlayed) {
          slowMoPlayed = true;
          audio.play('slowmo_whoosh', 0.80, 1.0);
        }
      } else {
        slowMo = 1.0;
        camZoom += (1.0 - camZoom) * Math.min(1, dt * 4);
      }

      const effDt = dt * slowMo;
      speed = Math.max(0, speed - decel * effDt);
      carDist -= speed * effDt;
      roadScroll += speed * effDt;

      if (layout) {
        const carY = layout.cliffY + carDist + 48;
        if (speed > 20) {
          skids.push({ x1: layout.cx - 21, x2: layout.cx + 21, y: carY + 26 });
          if (skids.length > 72) skids.shift();
          if (Math.random() < 0.72) {
            emitSmoke(layout.cx - 21, carY + 30, 1);
            emitSmoke(layout.cx + 21, carY + 30, 1);
            if (speed > 90) {
              emitSparks(layout.cx - 22, carY + 24, 1);
              emitSparks(layout.cx + 22, carY + 24, 1);
            }
          }
        }
      }

      if (carDist <= 0) {
        carDist = 0;
        beginFallOffCliff(layout);
      } else if (speed <= 0.6) {
        speed = 0;
        if (layout && carDist <= 18) {
          emitPebbles(layout.cx, layout.cliffY, 10);
          juice.burst(layout.cx, layout.cliffY, 34, ['#FACC15', '#34D399', '#FFFFFF', '#38BDF8'], 230, 5);
        }
        finalizeResult(false);
      }
    } else if (phase === 'falling') {
      phaseT += dt;
      camZoom += (1.0 - camZoom) * Math.min(1, dt * 5);
      fallProg = Math.min(1, phaseT / 1.15);
      if (fallProg >= 0.78 && !splashPlayed) {
        splashPlayed = true;
        audio.play('splash_spill', 0.90, 0.92);
        juice.punch(9, 1, 0, 0);
        if (layout) emitSplash(layout.cx, layout.cliffY - 122);
      }
      if (phaseT >= 1.38) {
        finalizeResult(true);
      }
    } else if (phase === 'result') {
      phaseT += dt;
      camZoom += (1.0 - camZoom) * Math.min(1, dt * 3.5);
    }
  }

  function drawAbyssVista(ctx, w, cliffY) {
    // Rich scenic ocean / grand canyon / alpine vista beyond the cliff lip!
    const ag = ctx.createLinearGradient(0, 0, 0, cliffY);
    ag.addColorStop(0, stage.abyss1);
    ag.addColorStop(0.55, stage.abyss2);
    ag.addColorStop(1, stage.abyss3);
    ctx.fillStyle = ag;
    ctx.fillRect(0, 0, w, cliffY + 8);

    if (stage.id === 'ocean') {
      // Distant sunlit island & tiny lighthouse silhouette on upper horizon
      ctx.fillStyle = 'rgba(7, 89, 133, 0.45)';
      ctx.beginPath();
      ctx.moveTo(w * 0.58, 72);
      ctx.quadraticCurveTo(w * 0.76, 46, w * 0.96, 72);
      ctx.closePath();
      ctx.fill();
      // Shimmering sunlight glints on open ocean swells
      for (let i = 0; i < 8; i++) {
        const wy = 48 + i * 24;
        const wx = ((i * 73 + t * (16 + i * 2)) % (w + 90)) - 45;
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.24 + Math.sin(t * 2.4 + i) * 0.12).toFixed(3)})`;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(wx - 24, wy);
        ctx.quadraticCurveTo(wx, wy - 4, wx + 24, wy);
        ctx.stroke();
      }
      // Frothy white coastal surf crashing against cliff base!
      const surfWave = Math.sin(t * 3.1) * 4;
      ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
      ctx.beginPath();
      ctx.moveTo(0, cliffY);
      for (let x = 0; x <= w + 20; x += 24) {
        ctx.lineTo(x, cliffY - 12 - Math.abs(Math.sin(x * 0.04 + t * 2.5)) * 11 + surfWave);
      }
      ctx.lineTo(w, cliffY);
      ctx.closePath();
      ctx.fill();

      // Soaring white coastal seagulls
      ctx.strokeStyle = 'rgba(255,255,255,0.82)';
      ctx.lineWidth = 2;
      for (let g = 0; g < 2; g++) {
        const gx = ((t * (26 + g * 12) + g * 180) % (w + 60)) - 30;
        const gy = 82 + g * 44 + Math.sin(t * 4 + g) * 5;
        const flap = Math.sin(t * 7 + g * 2) * 4;
        ctx.beginPath();
        ctx.moveTo(gx - 9, gy + flap);
        ctx.quadraticCurveTo(gx - 4, gy - 4, gx, gy);
        ctx.quadraticCurveTo(gx + 4, gy - 4, gx + 9, gy + flap);
        ctx.stroke();
      }
    } else if (stage.id === 'canyon') {
      // Glowing sunset sun & deep terraced red-rock canyon walls
      ctx.fillStyle = 'rgba(254, 240, 138, 0.52)';
      ctx.beginPath();
      ctx.arc(w * 0.5, 52, 54, 0, Math.PI * 2);
      ctx.fill();
      for (let tier = 0; tier < 4; tier++) {
        const ty = 80 + tier * 38;
        ctx.fillStyle = `rgba(124, 45, 18, ${(0.22 + tier * 0.14).toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(0, ty);
        ctx.lineTo(w * (0.28 - tier * 0.03), ty + 16);
        ctx.lineTo(w * (0.14 - tier * 0.02), cliffY);
        ctx.lineTo(0, cliffY);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(w, ty);
        ctx.lineTo(w * (0.72 + tier * 0.03), ty + 16);
        ctx.lineTo(w * (0.86 + tier * 0.02), cliffY);
        ctx.lineTo(w, cliffY);
        ctx.closePath();
        ctx.fill();
      }
      // Canyon chasm mist
      const mg = ctx.createLinearGradient(0, cliffY - 75, 0, cliffY);
      mg.addColorStop(0, 'rgba(253, 186, 116, 0)');
      mg.addColorStop(1, 'rgba(254, 215, 170, 0.34)');
      ctx.fillStyle = mg;
      ctx.fillRect(0, cliffY - 75, w, 75);
    } else {
      // Snowy jagged alpine ridges in misty clouds
      ctx.fillStyle = 'rgba(224, 242, 254, 0.25)';
      ctx.beginPath();
      ctx.moveTo(0, 130);
      ctx.lineTo(w * 0.22, 68);
      ctx.lineTo(w * 0.45, 115);
      ctx.lineTo(w * 0.72, 56);
      ctx.lineTo(w, 122);
      ctx.lineTo(w, cliffY);
      ctx.lineTo(0, cliffY);
      ctx.closePath();
      ctx.fill();
      // Drifting sea-of-clouds
      for (let c = 0; c < 4; c++) {
        const cxCloud = ((c * 120 + t * 14) % (w + 140)) - 70;
        const cyCloud = 128 + (c % 2) * 38;
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.ellipse(cxCloud, cyCloud, 72, 18, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Concentric splash ripple rings in abyss after car splashes down!
    if ((phase === 'falling' && splashPlayed) || (phase === 'result' && outcome?.kind === 'fall')) {
      const rippleR = 20 + ((t * 58) % 68);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, cliffY - 122, rippleR, rippleR * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
      const rippleR2 = 12 + (((t + 0.5) * 58) % 68);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, cliffY - 122, rippleR2, rippleR2 * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawSculptedSupercar(ctx, x, y, braking, scale = 1, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    // Subtle headlight beams onto dark tarmac while driving/braking
    if (scale > 0.85) {
      const hlg = ctx.createLinearGradient(0, -48, 0, -148);
      hlg.addColorStop(0, 'rgba(254, 249, 195, 0.32)');
      hlg.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = hlg;
      ctx.beginPath();
      ctx.moveTo(-24, -44); ctx.lineTo(-42, -148); ctx.lineTo(-8, -148); ctx.lineTo(-10, -44);
      ctx.moveTo(10, -44); ctx.lineTo(8, -148); ctx.lineTo(42, -148); ctx.lineTo(24, -44);
      ctx.closePath();
      ctx.fill();
    }

    // Grounded ambient occlusion shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
    roundRectPath(ctx, -31, -46, 66, 98, 20);
    ctx.fill();

    // Sculpted rear diffuser & tires peeking cleanly
    ctx.fillStyle = '#090D16';
    roundRectPath(ctx, -32, -32, 8, 22, 3); ctx.fill();
    roundRectPath(ctx, 24, -32, 8, 22, 3); ctx.fill();
    roundRectPath(ctx, -32, 16, 8, 24, 3); ctx.fill();
    roundRectPath(ctx, 24, 16, 8, 24, 3); ctx.fill();

    // Aerodynamic Ferrari-Red Supercar Body with metallic gradient
    const bg = ctx.createLinearGradient(-30, -48, 30, 48);
    bg.addColorStop(0, '#FF4D6D');
    bg.addColorStop(0.35, '#E11D48');
    bg.addColorStop(0.75, '#BE123C');
    bg.addColorStop(1, '#881337');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(-20, -48);
    ctx.quadraticCurveTo(0, -54, 20, -48);
    ctx.quadraticCurveTo(30, -34, 29, 0);
    ctx.quadraticCurveTo(31, 32, 24, 46);
    ctx.quadraticCurveTo(0, 50, -24, 46);
    ctx.quadraticCurveTo(-31, 32, -29, 0);
    ctx.quadraticCurveTo(-30, -34, -20, -48);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Twin racing hood stripes & glossy paint highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.fillRect(-5.5, -49, 4, 96);
    ctx.fillRect(1.5, -49, 4, 96);

    // Sculpted front hood air intake vents
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    roundRectPath(ctx, -17, -36, 10, 8, 3); ctx.fill();
    roundRectPath(ctx, 7, -36, 10, 8, 3); ctx.fill();

    // Smoked glass panoramic cockpit canopy + diagonal reflection!
    const cg = ctx.createLinearGradient(-18, -22, 18, 12);
    cg.addColorStop(0, '#0F172A');
    cg.addColorStop(0.5, '#1E293B');
    cg.addColorStop(1, '#020617');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(-18, -16);
    ctx.quadraticCurveTo(0, -24, 18, -16);
    ctx.lineTo(15, 18);
    ctx.quadraticCurveTo(0, 22, -15, 18);
    ctx.closePath();
    ctx.fill();
    // Crisp specular glass streak across windshield
    ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.beginPath();
    ctx.moveTo(-14, -14); ctx.lineTo(-2, -18); ctx.lineTo(-10, -2); ctx.lineTo(-16, -2);
    ctx.closePath();
    ctx.fill();

    // Carbon-fiber GT rear wing spoiler
    ctx.fillStyle = '#0F172A';
    roundRectPath(ctx, -28, 35, 56, 7, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Razor-sharp LED Headlights
    ctx.fillStyle = '#FEF9C3';
    roundRectPath(ctx, -23, -47, 13, 5, 2.5); ctx.fill();
    roundRectPath(ctx, 10, -47, 13, 5, 2.5); ctx.fill();

    // Blazing Volumetric Crimson Brake Taillights!
    if (braking) {
      ctx.fillStyle = '#FF0033';
      roundRectPath(ctx, -24, 42, 14, 5, 2); ctx.fill();
      roundRectPath(ctx, 10, 42, 14, 5, 2); ctx.fill();
      // Volumetric red brake bloom behind car!
      const blg = ctx.createRadialGradient(-17, 46, 2, -17, 54, 24);
      blg.addColorStop(0, 'rgba(255, 20, 60, 0.85)');
      blg.addColorStop(1, 'rgba(255, 20, 60, 0)');
      ctx.fillStyle = blg;
      ctx.beginPath(); ctx.arc(-17, 52, 24, 0, Math.PI * 2); ctx.fill();

      const blg2 = ctx.createRadialGradient(17, 46, 2, 17, 54, 24);
      blg2.addColorStop(0, 'rgba(255, 20, 60, 0.85)');
      blg2.addColorStop(1, 'rgba(255, 20, 60, 0)');
      ctx.fillStyle = blg2;
      ctx.beginPath(); ctx.arc(17, 52, 24, 0, Math.PI * 2); ctx.fill();
    } else if (phase === 'driving') {
      // Subtle exhaust flame flicker at 200 km/h!
      const fl = 6 + Math.sin(t * 48) * 4;
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.moveTo(-9, 48); ctx.lineTo(-6, 48 + fl); ctx.lineTo(-3, 48);
      ctx.moveTo(3, 48); ctx.lineTo(6, 48 + fl); ctx.lineTo(9, 48);
      ctx.fill();
    }

    ctx.restore();
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const cliffY = opts.cliffY ?? (safe.top + 230);
    const roadW = Math.min(264, w * 0.72);
    const roadL = cx - roadW * 0.5;
    const roadR = cx + roadW * 0.5;
    const layout = { cx, cliffY, roadW };

    ctx.save();
    juice.applyShake(ctx, w, h);

    if (camZoom > 1.005) {
      ctx.translate(cx, cliffY + 18);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-cx, -(cliffY + 18));
    }

    // 1. Scenic Abyss Vista beyond cliff edge
    drawAbyssVista(ctx, w, cliffY);

    // 2. Coastal Verge + Flying Trees / Bollards on Left & Right!
    const vg = ctx.createLinearGradient(0, cliffY, 0, h);
    vg.addColorStop(0, stage.verge1);
    vg.addColorStop(1, stage.verge2);
    ctx.fillStyle = vg;
    ctx.fillRect(0, cliffY, w, h - cliffY);

    // Scrolling roadside scenic trees/rocks rushing past for blazing speed sensation!
    const treeSpan = 88;
    const treeOff = roadScroll % treeSpan;
    for (let y = cliffY + 28 + treeOff; y < h + 40; y += treeSpan) {
      for (const side of [-1, 1]) {
        const tx = side < 0 ? roadL - 26 : roadR + 26;
        if (stage.id === 'ocean') {
          ctx.fillStyle = 'rgba(20, 83, 45, 0.85)';
          ctx.beginPath(); ctx.arc(tx, y, 14, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(34, 197, 94, 0.75)';
          ctx.beginPath(); ctx.arc(tx - 3, y - 3, 9, 0, Math.PI * 2); ctx.fill();
        } else if (stage.id === 'canyon') {
          ctx.fillStyle = '#7C2D12';
          ctx.beginPath(); ctx.ellipse(tx, y, 13, 9, 0.2, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = '#94A3B8';
          ctx.beginPath(); ctx.arc(tx, y, 11, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath(); ctx.arc(tx - 2, y - 3, 8, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    // 3. Textured Asphalt Highway + F1 Red-White Curbing
    const rg = ctx.createLinearGradient(roadL, 0, roadR, 0);
    rg.addColorStop(0, stage.roadCol1);
    rg.addColorStop(0.5, stage.roadCol2);
    rg.addColorStop(1, stage.roadCol1);
    ctx.fillStyle = rg;
    ctx.fillRect(roadL, cliffY, roadW, h - cliffY);

    // Ice sheen highlights on Snow stage
    if (stage.id === 'snow') {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx - 26, cliffY + 120, 44, 18, -0.2, 0, Math.PI * 2);
      ctx.ellipse(cx + 32, cliffY + 260, 52, 22, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }

    const curbH = 26;
    const curbOff = roadScroll % (curbH * 2);
    for (let y = cliffY - curbH * 2 + curbOff; y < h + curbH; y += curbH) {
      if (y < cliffY) continue;
      const idx = Math.floor((y - curbOff) / curbH);
      ctx.fillStyle = idx % 2 === 0 ? '#EF4444' : '#F8FAFC';
      ctx.fillRect(roadL - 9, y, 9, curbH);
      ctx.fillRect(roadR, y, 9, curbH);
    }

    // Center & side lane dashes
    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    const dashStep = 56;
    const dashOff = roadScroll % dashStep;
    for (let y = cliffY + 12 + dashOff; y < h + 40; y += dashStep) {
      ctx.fillRect(cx - roadW * 0.25, y, 3.5, 26);
      ctx.fillRect(cx + roadW * 0.25 - 3.5, y, 3.5, 26);
    }

    // Painted Road Distance Countdown Markers (`10M` / `30M` / `50M`) — HUGE spatial & rhythmic readability!!
    const marks = [
      { dist: 72, label: '⚠️ 10M', col: 'rgba(248, 113, 113, 0.88)' },
      { dist: 196, label: '30M', col: 'rgba(250, 204, 21, 0.65)' },
      { dist: 332, label: '50M', col: 'rgba(255, 255, 255, 0.42)' },
    ];
    for (const m of marks) {
      const my = cliffY + m.dist;
      if (my < h - 40) {
        ctx.strokeStyle = m.col;
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(roadL + 14, my);
        ctx.lineTo(roadR - 14, my);
        ctx.stroke();
        ctx.setLineDash([]);
        fillFittedText(ctx, m.label, roadL + 36, my - 11, 58, 11.5, {
          weight: 900,
          color: m.col,
        });
      }
    }

    // 4. Jagged 3D Layered Rocky Cliff Lip + Hazard Barrier
    ctx.fillStyle = stage.rockDark;
    ctx.beginPath();
    ctx.moveTo(0, cliffY + 14);
    for (let x = 0; x <= w + 24; x += 26) {
      const jag = Math.sin(x * 0.14) * 5 + Math.cos(x * 0.31) * 4;
      ctx.lineTo(x, cliffY - 12 + jag);
    }
    ctx.lineTo(w, cliffY + 14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = stage.rockTop;
    ctx.beginPath();
    ctx.moveTo(0, cliffY + 6);
    for (let x = 0; x <= w + 24; x += 26) {
      const jag = Math.sin(x * 0.14 + 0.4) * 4 + Math.cos(x * 0.27) * 3;
      ctx.lineTo(x, cliffY - 8 + jag);
    }
    ctx.lineTo(w, cliffY + 6);
    ctx.closePath();
    ctx.fill();

    // Red laser cliff-edge hairline
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.92)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(roadL, cliffY + 2);
    ctx.lineTo(roadR, cliffY + 2);
    ctx.stroke();

    // Yellow-black hazard barrier (intact vs smashed open on cliff plunge!)
    const barBroken = phase === 'falling' || (phase === 'result' && outcome?.kind === 'fall');
    if (!barBroken) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(roadL - 4, cliffY - 16, roadW + 8, 12);
      ctx.clip();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(roadL - 4, cliffY - 16, roadW + 8, 12);
      ctx.fillStyle = '#111827';
      for (let x = roadL - 20; x < roadR + 24; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, cliffY - 4);
        ctx.lineTo(x + 11, cliffY - 4);
        ctx.lineTo(x + 18, cliffY - 16);
        ctx.lineTo(x + 7, cliffY - 16);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else {
      ctx.fillStyle = '#FACC15';
      ctx.save();
      ctx.translate(roadL, cliffY - 10);
      ctx.rotate(0.68);
      ctx.fillRect(-4, -5, 84, 10);
      ctx.restore();
      ctx.save();
      ctx.translate(roadR, cliffY - 10);
      ctx.rotate(-0.68);
      ctx.fillRect(-80, -5, 84, 10);
      ctx.restore();
    }

    // Cliff danger sign above edge
    drawBadge(ctx, cx, cliffY - 34, `⚠️ ${stage.name} · 越线即坠崖!`, {
      bg: 'rgba(185, 28, 28, 0.92)',
      color: '#FEF08A',
      border: '#FACC15',
      fontSize: 11.8,
      h: 25,
      padX: 11,
    });

    // 5. Tire Skid Marks
    if (skids.length > 1) {
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.72)';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < skids.length; i++) {
        if (i === 0) ctx.moveTo(skids[i].x1, skids[i].y);
        else ctx.lineTo(skids[i].x1, skids[i].y);
      }
      ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < skids.length; i++) {
        if (i === 0) ctx.moveTo(skids[i].x2, skids[i].y);
        else ctx.lineTo(skids[i].x2, skids[i].y);
      }
      ctx.stroke();
    }

    // 6. Supercar (on road OR tumbling airborne off the cliff into the abyss!)
    if (phase === 'falling') {
      const fy = cliffY + 16 - fallProg * 142;
      const fScale = Math.max(0.18, 1.0 - fallProg * 0.78);
      const fRot = fallProg * 4.9;
      if (fallProg < 0.85) {
        drawSculptedSupercar(ctx, cx + Math.sin(fallProg * 6) * 14, fy, true, fScale, fRot);
      }
    } else if (!(phase === 'result' && outcome?.kind === 'fall')) {
      const playerY = cliffY + carDist + 48;
      drawSculptedSupercar(ctx, cx, playerY, phase === 'braking' || phase === 'result');
    }

    // 7. Tire Smoke, Brake Sparks, Crumbling Pebbles, Barrier Splinters & Water Splash
    for (let i = 0; i < smoke.length; i++) {
      const s = smoke[i];
      ctx.fillStyle = `rgba(241, 245, 249, ${Math.max(0, s.life / s.maxLife) * 0.78})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      ctx.fillStyle = sp.col;
      ctx.fillRect(sp.x, sp.y, 3, 7);
    }
    for (let i = 0; i < pebbles.length; i++) {
      const p = pebbles[i];
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < splinters.length; i++) {
      const sp = splinters[i];
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(sp.rot);
      ctx.fillStyle = sp.col;
      ctx.fillRect(-sp.w * 0.5, -sp.h * 0.5, sp.w, sp.h);
      ctx.restore();
    }
    for (let i = 0; i < splashDrops.length; i++) {
      const d = splashDrops[i];
      ctx.fillStyle = d.col;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Snow flurries on snow cliff stage
    if (stage.id === 'snow') {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (const sf of snowFlakes) {
        ctx.beginPath();
        ctx.arc(sf.x * w, sf.y * h, sf.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 8. Laser Vernier Caliper on Safe Cliff-Edge Stop!
    if ((phase === 'braking' && slowMo < 0.5) || (phase === 'result' && outcome?.kind !== 'fall')) {
      const bumperY = cliffY + carDist;
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(cx + 42, cliffY);
      ctx.lineTo(cx + 42, bumperY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(cx + 35, cliffY); ctx.lineTo(cx + 49, cliffY);
      ctx.moveTo(cx + 35, bumperY); ctx.lineTo(cx + 49, bumperY);
      ctx.stroke();

      const liveMm = Math.max(0.1, carDist * 0.35).toFixed(1);
      drawBadge(ctx, Math.min(w - 56, cx + 88), (cliffY + bumperY) * 0.5, `${liveMm}mm`, {
        bg: '#0F172A',
        color: '#FEF08A',
        border: '#FACC15',
        fontSize: 12.5,
        h: 24,
        padX: 9,
      });
    }

    // 9. Peripheral Speed Lines while driving fast!
    if (phase === 'driving' && speed > 220) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const sx = i < 4 ? (8 + i * 10) : (w - 8 - (i - 4) * 10);
        const sy = ((t * 780 + i * 113) % h);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy + 52);
        ctx.stroke();
      }
    }

    juice.draw(ctx);
    ctx.restore();

    // 10. Live Speedometer + Road Grip Pill during driving
    if (!isFeed && phase === 'driving') {
      const kmh = Math.round(speed * 0.72);
      const urgent = carDist < 155;
      drawBadge(ctx, cx, safe.top + 56, `${stage.roadLabel} · ${kmh} km/h`, {
        bg: urgent ? 'rgba(185, 28, 28, 0.92)' : 'rgba(15, 23, 42, 0.88)',
        color: urgent ? '#FEF08A' : '#E0F2FE',
        border: urgent ? '#FACC15' : '#38BDF8',
        fontSize: 11.8,
        h: 26,
        padX: 11,
      });
    }

    // 11. Result Banner cleanly below cliff area
    if (phase === 'result' && outcome) {
      const cardW = Math.min(w - 30, 338);
      const cardY = safe.bottom - 188;
      ctx.fillStyle = outcome.bg;
      roundRectPath(ctx, cx - cardW * 0.5, cardY, cardW, 114, 16);
      ctx.fill();
      ctx.strokeStyle = outcome.border;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      fillFittedText(ctx, outcome.headline, cx, cardY + 25, cardW - 22, 16.5, { weight: 900, color: '#FFFFFF' });
      fillFittedText(ctx, outcome.bigValue, cx, cardY + 62, cardW - 22, 34, {
        weight: 900,
        color: outcome.valCol,
        strokeColor: '#0F172A',
        strokeWidth: 4.5,
      });
      fillFittedText(ctx, outcome.sub, cx, cardY + 95, cardW - 22, 12.2, { weight: 800, color: '#F1F5F9' });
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
      streak = 0;
      startRound();
    },
    getState() {
      return { phase, phaseT, roundNum, bestMm, streak, stage, outcome };
    },
  };
}
