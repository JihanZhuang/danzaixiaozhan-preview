/**
 * Shared physics & dramatic coastal cliff-drop engine for 《悬崖急刹：0.1 毫米绝命刹停》.
 * Strictly 1-tap braking toward crumbling cliff edges (ocean cliff / sunset canyon / snowy mountain).
 * Brake late -> burst through barrier, fly airborne tumbling into the abyss with huge splash!
 */
import {
  roundRectPath, fillFittedText, drawBadge, createJuice,
} from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const CLIFF_STAGES = [
  {
    id: 'ocean',
    name: '☀️ 绝壁海崖公路',
    roadCol: '#334155',
    abyss1: '#0284C7',
    abyss2: '#0EA5E9',
    abyss3: '#38BDF8',
    rockCol: '#78716C',
    grip: 1.0,
    roadLabel: '☀️ 晴天海崖 · 抓地力标准',
    fallTitle: '🌊 坠入万丈太平洋！',
    fallVal: '坠崖 288 米',
    fallJoke: '喜提海景潜水车！还好海豚把你顶回岸边了！',
  },
  {
    id: 'canyon',
    name: '🌅 落日断桥大峡谷',
    roadCol: '#292524',
    abyss1: '#7C2D12',
    abyss2: '#EA580C',
    abyss3: '#FDBA74',
    rockCol: '#9A3412',
    grip: 0.85,
    roadLabel: '💨 峡谷沙尘路 · 刹车距离变长！',
    fallTitle: '🏜️ 飞跃断桥坠入峡谷！',
    fallVal: '坠崖 520 米',
    fallJoke: '在空中划出完美抛物线，峡谷回声响了三分钟！',
  },
  {
    id: 'snow',
    name: '❄️ 雪山悬崖冰封路',
    roadCol: '#1E293B',
    abyss1: '#1E3A8A',
    abyss2: '#3B82F6',
    abyss3: '#BAE6FD',
    rockCol: '#CBD5E1',
    grip: 0.72,
    roadLabel: '🧊 结冰悬崖路 · 极易打滑冲出！',
    fallTitle: '❄️ 滑出雪山飞进云海！',
    fallVal: '坠崖 888 米',
    fallJoke: '冰面根本刹不住！直接解锁高山滑雪新姿势！',
  },
];

export function createSupercarBrakeCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'tire_screech', 'car_crash', 'splash_spill', 'jade_jackpot', 'slowmo_whoosh', 'ouch_bonk', 'base:click',
  ]);
  const juice = createJuice();

  let t = 0;
  let roundNum = 0;
  let phase = 'driving'; // 'driving' | 'braking' | 'falling' | 'result'
  let phaseT = 0;
  let stage = CLIFF_STAGES[0];
  let bestMm = null;
  let streak = 0;

  let carDist = 520; // distance in logical px from player front bumper to cliff lip (0 = cliff edge!)
  let speed = 320;
  let decel = 250;
  let roadScroll = 0;
  let slowMo = 1.0;
  let slowMoPlayed = false;
  let camZoom = 1.0;
  let outcome = null;

  // Cliff fall kinematics
  let fallProg = 0; // 0..1 airborne tumble into abyss
  let splashPlayed = false;

  const skids = [];
  const smoke = [];
  const pebbles = [];
  const splashDrops = [];

  function startRound() {
    roundNum++;
    stage = CLIFF_STAGES[(roundNum - 1) % CLIFF_STAGES.length];
    phase = 'driving';
    phaseT = 0;
    carDist = isFeed ? 520 : (540 + Math.random() * 55);
    speed = isFeed ? 265 : Math.min(395, 275 + (roundNum - 1) * 14);
    decel = (220 + Math.random() * 22) * stage.grip;
    slowMo = 1.0;
    slowMoPlayed = false;
    camZoom = 1.0;
    fallProg = 0;
    splashPlayed = false;
    outcome = null;
    skids.length = 0;
    smoke.length = 0;
    pebbles.length = 0;
    splashDrops.length = 0;
  }

  function emitSmoke(x, y, count = 2) {
    for (let i = 0; i < count; i++) {
      if (smoke.length >= 36) break;
      smoke.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 30,
        vy: 34 + Math.random() * 52,
        r: 6 + Math.random() * 7,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.70,
      });
    }
  }

  function emitPebbles(cx, edgeY, count = 10) {
    for (let i = 0; i < count; i++) {
      if (pebbles.length >= 36) break;
      pebbles.push({
        x: cx + (Math.random() - 0.5) * 76,
        y: edgeY - 2,
        vx: (Math.random() - 0.5) * 70,
        vy: -35 - Math.random() * 90,
        r: 2.5 + Math.random() * 3.5,
        col: i % 2 === 0 ? stage.rockCol : '#FACC15',
        life: 0.9 + Math.random() * 0.5,
      });
    }
  }

  function emitSplash(cx, y) {
    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 145;
      splashDrops.push({
        x: cx,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 3 + Math.random() * 6,
        col: stage.id === 'ocean' ? '#E0F2FE' : (stage.id === 'snow' ? '#FFFFFF' : '#FDE68A'),
        life: 0.75 + Math.random() * 0.45,
      });
    }
  }

  function beginFallOffCliff(layout) {
    phase = 'falling';
    phaseT = 0;
    fallProg = 0;
    slowMo = 1.0;
    splashPlayed = false;
    audio.play('car_crash', 0.85, 1.08);
    juice.punch(9, 0, -1, 0.02);
    if (layout) emitPebbles(layout.cx, layout.cliffY, 18);
  }

  function finalizeSafeStop(layout) {
    phase = 'result';
    phaseT = 0;
    slowMo = 1.0;
    const mm = Math.max(0.03, Number((carDist * 0.65).toFixed(2)));
    if (!isFeed && (bestMm === null || mm < bestMm)) bestMm = mm;

    if (mm <= 8.0) {
      streak++;
      audio.play('jade_jackpot', 0.90, 1.08);
      juice.punch(5.5, 0, -1, 0);
      if (layout) emitPebbles(layout.cx, layout.cliffY, 12);
      outcome = {
        kind: 'god',
        mm,
        headline: '👑 绝命崖神 · 车头半悬海风里！',
        bigValue: `${mm.toFixed(2)} mm`,
        sub: '石子都滚下海了！差一根头发丝就飞进太平洋！',
        bg: 'rgba(6, 78, 59, 0.95)',
        border: '#34D399',
        valCol: '#FEF08A',
      };
    } else if (mm <= 38.0) {
      streak++;
      audio.play('jade_jackpot', 0.74, 0.96);
      outcome = {
        kind: 'great',
        mm,
        headline: '⚡ 悬崖边极限刹停！',
        bigValue: `${mm.toFixed(1)} mm`,
        sub: '腿都吓软了！再晚踩 0.04 秒就能破神级纪录！',
        bg: 'rgba(12, 74, 110, 0.95)',
        border: '#38BDF8',
        valCol: '#BAE6FD',
      };
    } else if (mm <= 110.0) {
      streak++;
      audio.play('base:click', 0.65, 1.0);
      outcome = {
        kind: 'safe',
        mm,
        headline: '🛡️ 稳稳停住（离悬崖还远）',
        bigValue: `${(mm / 10).toFixed(1)} cm`,
        sub: '保命第一！敢不敢冲到崖边 1 毫米再刹停？',
        bg: 'rgba(30, 41, 59, 0.94)',
        border: '#94A3B8',
        valCol: '#F8FAFC',
      };
    } else {
      streak = 0;
      audio.play('ouch_bonk', 0.78, 1.0);
      outcome = {
        kind: 'early',
        mm,
        headline: '🐢 刹太早啦！连海风都没闻到',
        bigValue: `${(mm / 100).toFixed(2)} 米`,
        sub: '离崖边还差十万八千里，胆子再放大一点！',
        bg: 'rgba(120, 53, 15, 0.94)',
        border: '#F59E0B',
        valCol: '#FDE68A',
      };
    }
  }

  function finalizeCliffFall() {
    phase = 'result';
    phaseT = 0;
    streak = 0;
    outcome = {
      kind: 'fall',
      mm: 0,
      headline: stage.fallTitle,
      bigValue: stage.fallVal,
      sub: stage.fallJoke,
      bg: 'rgba(127, 29, 29, 0.96)',
      border: '#F87171',
      valCol: '#FEF08A',
    };
  }

  function triggerTap() {
    audio.unlock();
    if (phase === 'driving') {
      phase = 'braking';
      phaseT = 0;
      skids.push({ startDist: carDist, endDist: carDist });
      audio.play('tire_screech', 0.80, 1.04);
      juice.punch(3.2, 0, 1, 0);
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

    for (let i = smoke.length - 1; i >= 0; i--) {
      const s = smoke[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.r += 24 * dt;
      s.life -= dt;
      if (s.life <= 0) smoke.splice(i, 1);
    }
    for (let i = pebbles.length - 1; i >= 0; i--) {
      const p = pebbles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) pebbles.splice(i, 1);
    }
    for (let i = splashDrops.length - 1; i >= 0; i--) {
      const s = splashDrops[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) splashDrops.splice(i, 1);
    }

    if (phase === 'driving') {
      carDist -= speed * dt;
      roadScroll += speed * dt * 1.15;
      if (isFeed && carDist < 110) {
        carDist = 460;
      } else if (!isFeed && carDist <= 0) {
        carDist = 0;
        beginFallOffCliff(layout);
      }
    } else if (phase === 'braking') {
      phaseT += dt;
      if (carDist < 68 && speed > 18) {
        slowMo += (0.28 - slowMo) * Math.min(1, dt * 10);
        camZoom += (1.36 - camZoom) * Math.min(1, dt * 6);
        if (!slowMoPlayed) {
          slowMoPlayed = true;
          audio.play('slowmo_whoosh', 0.72, 1.0);
        }
      } else {
        slowMo += (1.0 - slowMo) * Math.min(1, dt * 6);
        camZoom += (1.08 - camZoom) * Math.min(1, dt * 4);
      }
      const sdt = dt * slowMo;
      speed = Math.max(0, speed - decel * sdt);
      carDist -= speed * sdt;
      roadScroll += speed * sdt * 1.15;

      if (skids.length > 0) skids[skids.length - 1].endDist = Math.max(0, carDist);
      if (layout && speed > 22 && Math.random() < 0.75) {
        const carFrontY = layout.cliffY + carDist * layout.pxPerDist;
        emitSmoke(layout.cx - 22, carFrontY + 62, 1);
        emitSmoke(layout.cx + 22, carFrontY + 62, 1);
      }

      if (carDist <= 0) {
        carDist = 0;
        beginFallOffCliff(layout);
      } else if (speed <= 0.5) {
        speed = 0;
        finalizeSafeStop(layout);
      }
    } else if (phase === 'falling') {
      phaseT += dt;
      camZoom += (1.0 - camZoom) * Math.min(1, dt * 5);
      fallProg = Math.min(1, phaseT / 0.88);
      if (fallProg >= 0.82 && !splashPlayed) {
        splashPlayed = true;
        audio.play('splash_spill', 0.90, 0.92);
        juice.punch(7, 0, 1, 0);
        if (layout) emitSplash(layout.cx, layout.cliffY - 118);
      }
      if (phaseT >= 0.96) {
        finalizeCliffFall();
      }
    } else if (phase === 'result') {
      phaseT += dt;
      const goalZoom = outcome && (outcome.kind === 'god' || outcome.kind === 'great') ? 1.42 : 1.02;
      camZoom += (goalZoom - camZoom) * Math.min(1, dt * 5);
    }
  }

  function drawAbyssAndCliffEdge(ctx, w, cx, cliffY, roadW) {
    // Deep sunlit abyss above `cliffY`!
    const ag = ctx.createLinearGradient(0, -80, 0, cliffY);
    ag.addColorStop(0, stage.abyss1);
    ag.addColorStop(0.58, stage.abyss2);
    ag.addColorStop(1, stage.abyss3);
    ctx.fillStyle = ag;
    ctx.fillRect(-100, -120, w + 200, cliffY + 120);

    // Animated waves / drifting canyon clouds deep below!
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 6; i++) {
      const wy = cliffY - 26 - i * 32;
      const wx = cx - 140 + ((i * 63 + t * 18) % 210);
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 32, wy - 7, wx + 64, wy);
      ctx.stroke();
    }

    // Jagged rocky cliff rim drop-off lip right along `cliffY`
    ctx.fillStyle = stage.rockCol;
    ctx.beginPath();
    ctx.moveTo(-80, cliffY + 18);
    for (let x = -80; x <= w + 80; x += 28) {
      const jag = Math.sin(x * 0.09) * 5;
      ctx.lineTo(x, cliffY - 4 + jag);
    }
    ctx.lineTo(w + 80, cliffY + 24);
    ctx.closePath();
    ctx.fill();

    // Yellow-black hazard cliff barrier bar (snaps in half when car bursts off!)
    const barW = roadW + 18;
    const barY = cliffY - 12;
    if (phase === 'falling' || (phase === 'result' && outcome && outcome.kind === 'fall')) {
      // Shattered barrier halves bent outward!
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(cx + side * (barW * 0.5), barY + 6);
        ctx.rotate(side * -0.58);
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(side < 0 ? 0 : -barW * 0.34, -6, barW * 0.34, 12);
        ctx.restore();
      }
    } else {
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(cx - barW * 0.5, barY, barW, 12);
      ctx.fillStyle = '#111827';
      for (let sx = cx - barW * 0.5; sx < cx + barW * 0.5; sx += 24) {
        ctx.beginPath();
        ctx.moveTo(sx, barY);
        ctx.lineTo(sx + 12, barY);
        ctx.lineTo(sx + 5, barY + 12);
        ctx.lineTo(sx - 7, barY + 12);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Warning sign floating cleanly above cliff lip
    drawBadge(ctx, cx, cliffY - 34, `⚠️ ${stage.name} · 越线即坠崖!`, {
      bg: 'rgba(185, 28, 28, 0.94)',
      color: '#FEF08A',
      border: '#FACC15',
      fontSize: 12,
      h: 26,
      padX: 12,
    });
  }

  function drawPlayerCar(ctx, cx, frontY, opts = {}) {
    const cw = 76;
    const ch = 112;
    ctx.save();
    ctx.translate(cx, frontY + ch * 0.5);
    if (opts.scale) ctx.scale(opts.scale, opts.scale);
    if (opts.rot) ctx.rotate(opts.rot);
    if (opts.alpha != null) ctx.globalAlpha = opts.alpha;

    const x = -cw * 0.5;
    const y = -ch * 0.5;

    if (!opts.airborne) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      roundRectPath(ctx, x + 5, y + 6, cw, ch, 18);
      ctx.fill();
    }

    // Bright sporty crimson-orange coupe
    const g = ctx.createLinearGradient(x, y, x + cw, y + ch);
    g.addColorStop(0, '#FB7185');
    g.addColorStop(0.45, '#E11D48');
    g.addColorStop(1, '#9F1239');
    ctx.fillStyle = g;
    roundRectPath(ctx, x, y, cw, ch, 18);
    ctx.fill();
    ctx.strokeStyle = '#FECDD3';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Racing stripes & panoramic roof
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(-6, y + 4, 4, ch - 8);
    ctx.fillRect(2, y + 4, 4, ch - 8);
    ctx.fillStyle = '#0F172A';
    roundRectPath(ctx, -26, y + 32, 52, 30, 9);
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    roundRectPath(ctx, -22, y + 70, 44, 22, 6);
    ctx.fill();

    // Headlights
    ctx.fillStyle = '#FEF9C3';
    roundRectPath(ctx, -30, y + 1, 16, 5, 2);
    ctx.fill();
    roundRectPath(ctx, 14, y + 1, 16, 5, 2);
    ctx.fill();

    // Brake lights when braking
    if (phase === 'braking') {
      ctx.fillStyle = '#FEF08A';
      roundRectPath(ctx, -30, y + ch - 6, 20, 6, 2);
      ctx.fill();
      roundRectPath(ctx, 10, y + ch - 6, 20, 6, 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const cliffY = opts.cliffY ?? (safe.top + 228);
    const pxPerDist = 0.72;
    const layout = { cx, cliffY, pxPerDist };
    const roadW = Math.min(w - 56, 268);

    // Coastal grassy / rocky shoulder fill below cliff
    ctx.fillStyle = stage.id === 'snow' ? '#E2E8F0' : (stage.id === 'canyon' ? '#B45309' : '#16A34A');
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    juice.applyShake(ctx, w, h);

    if (camZoom > 1.005) {
      ctx.translate(cx, cliffY + 12);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-cx, -(cliffY + 12));
    }

    // Highway deck ending cleanly right at `cliffY`!
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(cx - roadW * 0.5 - 14, cliffY, roadW + 28, h - cliffY + 200);
    ctx.fillStyle = stage.roadCol;
    ctx.fillRect(cx - roadW * 0.5, cliffY, roadW, h - cliffY + 200);

    // Red-white racing curb stripes below cliffY
    const stripeH = 26;
    const scrollOff = roadScroll % (stripeH * 2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, cliffY, w, h - cliffY + 200);
    ctx.clip();
    for (let sy = cliffY - stripeH * 2 + scrollOff; sy < h + 200; sy += stripeH) {
      const isRed = Math.floor((sy - scrollOff) / stripeH) % 2 === 0;
      ctx.fillStyle = isRed ? '#EF4444' : '#F8FAFC';
      ctx.fillRect(cx - roadW * 0.5 - 8, sy, 8, stripeH);
      ctx.fillRect(cx + roadW * 0.5, sy, 8, stripeH);
    }

    // Rushing dashed lane lines
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([28, 28]);
    ctx.lineDashOffset = -roadScroll;
    ctx.beginPath();
    ctx.moveTo(cx - roadW * 0.25, cliffY);
    ctx.lineTo(cx - roadW * 0.25, h + 200);
    ctx.moveTo(cx + roadW * 0.25, cliffY);
    ctx.lineTo(cx + roadW * 0.25, h + 200);
    ctx.stroke();
    ctx.setLineDash([]);

    // Tire skid marks on highway
    for (let i = 0; i < skids.length; i++) {
      const sk = skids[i];
      const y0 = cliffY + sk.startDist * pxPerDist + 76;
      const y1 = cliffY + sk.endDist * pxPerDist + 76;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(cx - 24, y0);
      ctx.lineTo(cx - 24, y1);
      ctx.moveTo(cx + 24, y0);
      ctx.lineTo(cx + 24, y1);
      ctx.stroke();
    }
    ctx.restore();

    // Abyss + Cliff Lip + Barrier above `cliffY`!
    drawAbyssAndCliffEdge(ctx, w, cx, cliffY, roadW);

    // Player Car (either on highway OR tumbling airborne down into the ocean abyss!)
    if (phase === 'falling') {
      const p = fallProg;
      const flyY = cliffY - p * 145;
      const scale = Math.max(0.18, 1 - p * 0.78);
      const rot = p * 5.2;
      const alpha = p > 0.85 ? Math.max(0, 1 - (p - 0.85) / 0.15) : 1;
      drawPlayerCar(ctx, cx + Math.sin(p * 4) * 16, flyY - 56, { scale, rot, alpha, airborne: true });
    } else if (!(phase === 'result' && outcome && outcome.kind === 'fall')) {
      const playerFrontY = cliffY + carDist * pxPerDist;
      drawPlayerCar(ctx, cx, playerFrontY);

      // Laser Vernier Caliper Measurement Bracket when safely stopped!
      if (phase === 'result' && outcome && outcome.kind !== 'fall') {
        const gapPx = Math.max(2, playerFrontY - cliffY);
        const rx = cx + 48;
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(cx + 28, cliffY);
        ctx.lineTo(rx + 8, cliffY);
        ctx.moveTo(cx + 28, playerFrontY);
        ctx.lineTo(rx + 8, playerFrontY);
        ctx.moveTo(rx + 2, cliffY);
        ctx.lineTo(rx + 2, playerFrontY);
        ctx.stroke();
        drawBadge(ctx, rx + 42, cliffY + gapPx * 0.5, outcome.bigValue, {
          bg: 'rgba(15, 23, 42, 0.95)',
          color: '#FEF08A',
          border: '#FACC15',
          fontSize: 11.5,
          h: 22,
          padX: 7,
        });
      }
    } else {
      // Expanding concentric ocean splash rings where the car plunged into the abyss!
      const ringR = 16 + ((t * 36) % 44);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cliffY - 118, ringR, ringR * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Smoke puffs, pebbles & ocean splash drops
    for (let i = 0; i < smoke.length; i++) {
      const s = smoke[i];
      ctx.fillStyle = `rgba(241, 245, 249, ${(Math.max(0, s.life / s.maxLife) * 0.65).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < pebbles.length; i++) {
      const p = pebbles[i];
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < splashDrops.length; i++) {
      const s = splashDrops[i];
      ctx.fillStyle = s.col;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    juice.draw(ctx);
    ctx.restore();

    // Speedometer + Surface Friction Pill during driving/braking
    if (phase === 'driving' || phase === 'braking') {
      const kmh = Math.round((speed / 320) * 210);
      drawBadge(ctx, cx, safe.top + 60, `${stage.roadLabel} · ${kmh} km/h`, {
        bg: phase === 'braking' ? 'rgba(185, 28, 28, 0.92)' : 'rgba(15, 23, 42, 0.88)',
        color: phase === 'braking' ? '#FEF08A' : '#E0F2FE',
        border: phase === 'braking' ? '#F87171' : '#38BDF8',
        fontSize: 12,
        h: 26,
        padX: 12,
      });
    }

    // Result Banner
    if (phase === 'result' && outcome) {
      const cardW = Math.min(w - 30, 336);
      const cardY = safe.bottom - 190;
      ctx.fillStyle = outcome.bg;
      roundRectPath(ctx, cx - cardW * 0.5, cardY, cardW, 114, 16);
      ctx.fill();
      ctx.strokeStyle = outcome.border;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      fillFittedText(ctx, outcome.headline, cx, cardY + 25, cardW - 22, 16, {
        weight: 900,
        color: '#FFFFFF',
      });
      fillFittedText(ctx, outcome.bigValue, cx, cardY + 62, cardW - 22, 31, {
        weight: 900,
        color: outcome.valCol,
        strokeColor: '#0F172A',
        strokeWidth: 4,
      });
      fillFittedText(ctx, outcome.sub, cx, cardY + 94, cardW - 22, 12.2, {
        weight: 800,
        color: '#F1F5F9',
      });
    }

    return layout;
  }

  startRound();

  return {
    audio,
    getState: () => ({ phase, phaseT, roundNum, bestMm, streak, outcome }),
    triggerTap,
    update,
    draw,
    reset: () => {
      roundNum = 0;
      bestMm = null;
      streak = 0;
      startRound();
    },
  };
}
