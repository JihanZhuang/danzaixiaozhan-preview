/**
 * Shared physics & highway-chase renderer for 《别撞豪车：0.1 毫米极限急刹》.
 * Strictly 1-tap braking with real tire inertia, skid marks, smoke, bullet-time close-up & repair bill!
 */
import {
  roundRectPath, fillFittedText, drawBadge, createJuice,
} from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const TARGETS = [
  {
    id: 'bugatti',
    name: '¥5000万 定制超跑',
    body1: '#DC2626',
    body2: '#7F1D1D',
    accent: '#FEF08A',
    bill: '¥3,880,000',
    crashJoke: '碳纤维后扩散器报废 · 保险公司已把您拉黑！',
    grip: 1.0,
    roadLabel: '☀️ 晴天高速 · 抓地力极佳',
  },
  {
    id: 'rolls',
    name: '¥3800万 黄金劳斯莱斯',
    body1: '#D97706',
    body2: '#78350F',
    accent: '#FEF3C7',
    bill: '¥2,460,000',
    crashJoke: '手工金漆擦伤 3 厘米 · 车主微笑递来收款码！',
    grip: 0.84,
    roadLabel: '🌧️ 雨后微湿 · 刹车距离变长！',
  },
  {
    id: 'porcelain',
    name: '满车古董青花瓷货车',
    body1: '#1D4ED8',
    body2: '#1E3A8A',
    accent: '#93C5FD',
    bill: '¥6,660,000',
    crashJoke: '叮铃哐啷碎一地 · 博物馆馆长连夜报警！',
    grip: 0.92,
    roadLabel: '🌤️ 城郊快速路 · 严禁追尾',
  },
  {
    id: 'cliff',
    name: '万丈悬崖警戒线',
    body1: '#F59E0B',
    body2: '#111827',
    accent: '#EF4444',
    bill: '全车落海',
    crashJoke: '连人带车冲下海湾 · 还好海豚把你顶回来了！',
    grip: 0.76,
    roadLabel: '❄️ 沿海湿滑悬崖 · 极易打滑！',
  },
];

export function createSupercarBrakeCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'tire_screech', 'car_crash', 'jade_jackpot', 'slowmo_whoosh', 'ouch_bonk', 'base:click',
  ]);
  const juice = createJuice();

  let t = 0;
  let roundNum = 0;
  let phase = 'driving'; // 'driving' | 'braking' | 'result'
  let phaseT = 0;
  let target = TARGETS[0];
  let bestMm = null;
  let streak = 0;

  // World coordinate system: target rear bumper sits at worldY = 0; player car front starts at worldY = 560 -> drives toward 0!
  // 1 pixel of gap = 1.5 mm at close range (non-linear dramatic readability: <= 140px = mm/cm!)
  let carDist = 560; // distance in logical px from player front bumper to target rear bumper
  let speed = 320;   // px/sec
  let maxSpeed = 320;
  let decel = 310;
  let roadScroll = 0;
  let slowMo = 1.0;
  let slowMoPlayed = false;
  let camZoom = 1.0;
  let outcome = null;

  const skids = []; // { d0, d1 } in carDist coordinates
  const smoke = [];
  const debris = [];

  function startRound() {
    roundNum++;
    target = TARGETS[(roundNum - 1) % TARGETS.length];
    phase = 'driving';
    phaseT = 0;
    carDist = isFeed ? 470 : (500 + Math.random() * 65);
    maxSpeed = isFeed ? 295 : Math.min(440, 315 + (roundNum - 1) * 14);
    speed = maxSpeed;
    // Deceleration calibrated so braking takes ~1.15–1.55s of pure suspense!
    decel = (245 + Math.random() * 25) * target.grip;
    slowMo = 1.0;
    slowMoPlayed = false;
    camZoom = 1.0;
    outcome = null;
    skids.length = 0;
    smoke.length = 0;
    debris.length = 0;
  }

  function emitSmoke(x, y, count = 2) {
    for (let i = 0; i < count; i++) {
      if (smoke.length >= 36) break;
      smoke.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 32,
        vy: 35 + Math.random() * 55,
        r: 6 + Math.random() * 7,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.70,
      });
    }
  }

  function emitCrashDebris(x, y) {
    const cols = ['#EF4444', '#FEF08A', '#38BDF8', '#E2E8F0', '#1E293B'];
    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 240;
      debris.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        rot: Math.random() * 6.28,
        vrot: (Math.random() - 0.5) * 14,
        w: 5 + Math.random() * 8,
        h: 3 + Math.random() * 5,
        col: cols[i % cols.length],
        life: 0.8 + Math.random() * 0.5,
      });
    }
  }

  function finalizeResult(crashed) {
    phase = 'result';
    phaseT = 0;
    slowMo = 1.0;
    if (crashed) {
      streak = 0;
      audio.play('car_crash', 0.90, 1.0);
      juice.punch(11, 0, -1, 0.03);
      outcome = {
        kind: 'crash',
        mm: 0,
        headline: target.id === 'cliff' ? '🌊 直接飞下悬崖！' : '💥 咣当！追尾豪车！',
        bigValue: target.bill,
        sub: target.crashJoke,
        bg: 'rgba(127, 29, 29, 0.96)',
        border: '#F87171',
        valCol: '#FEF08A',
      };
      return;
    }

    // Convert remaining pixel gap into exciting physical distance
    // <= 25px -> 0.05mm..25.0mm; larger -> cm / m
    const mm = Math.max(0.03, Number((carDist * 0.65).toFixed(2)));
    if (!isFeed && (bestMm === null || mm < bestMm)) bestMm = mm;

    if (mm <= 8.0) {
      streak++;
      audio.play('jade_jackpot', 0.88, 1.08);
      juice.punch(6, 0, -1, 0);
      outcome = {
        kind: 'god',
        mm,
        headline: '👑 贴脸神刹 · 秋名山脚神!',
        bigValue: `${mm.toFixed(2)} mm`,
        sub: '差一根头发丝就赔穿！车主隔窗竖起大拇指！',
        bg: 'rgba(6, 78, 59, 0.95)',
        border: '#34D399',
        valCol: '#FEF08A',
      };
    } else if (mm <= 38.0) {
      streak++;
      audio.play('jade_jackpot', 0.72, 0.96);
      outcome = {
        kind: 'great',
        mm,
        headline: '⚡ 惊险极限刹停!',
        bigValue: `${mm.toFixed(1)} mm`,
        sub: '心跳飙到 180！再晚踩 0.04 秒就破神级纪录！',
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
        headline: '🛡️ 稳稳停住（有点保守）',
        bigValue: `${(mm / 10).toFixed(1)} cm`,
        sub: '安全第一！敢不敢晚一点再踩刹车挑战 1 毫米？',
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
        headline: '🐢 刹太早啦！后车狂按喇叭',
        bigValue: `${(mm / 100).toFixed(2)} 米`,
        sub: '距离前车还能塞进两辆公交车，再大胆点！',
        bg: 'rgba(120, 53, 15, 0.94)',
        border: '#F59E0B',
        valCol: '#FDE68A',
      };
    }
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

    // Particles
    for (let i = smoke.length - 1; i >= 0; i--) {
      const s = smoke[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.r += 24 * dt;
      s.life -= dt;
      if (s.life <= 0) smoke.splice(i, 1);
    }
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 320 * dt;
      d.rot += d.vrot * dt;
      d.life -= dt;
      if (d.life <= 0) debris.splice(i, 1);
    }

    if (phase === 'driving') {
      carDist -= speed * dt;
      roadScroll += speed * dt * 1.15;
      // In Feed idle loop, loop smoothly if user hasn't tapped yet so it never auto-crashes before tap!
      if (isFeed && carDist < 120) {
        carDist = 470;
      } else if (!isFeed && carDist <= 0) {
        carDist = 0;
        if (layout) emitCrashDebris(layout.cx, layout.targetRearY);
        finalizeResult(true);
      }
    } else if (phase === 'braking') {
      phaseT += dt;
      // Bullet-time close-up right when skidding into the dramatic <68px zone!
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
        const carFrontY = layout.targetRearY + carDist * layout.pxPerDist;
        emitSmoke(layout.cx - 22, carFrontY + 62, 1);
        emitSmoke(layout.cx + 22, carFrontY + 62, 1);
      }

      if (carDist <= 0) {
        carDist = 0;
        speed = 0;
        if (layout) emitCrashDebris(layout.cx, layout.targetRearY);
        finalizeResult(true);
      } else if (speed <= 0.5) {
        speed = 0;
        finalizeResult(false);
      }
    } else if (phase === 'result') {
      phaseT += dt;
      const goalZoom = outcome && (outcome.kind === 'god' || outcome.kind === 'great') ? 1.42 : 1.04;
      camZoom += (goalZoom - camZoom) * Math.min(1, dt * 5);
    }
  }

  function drawTargetObstacle(ctx, cx, rearY) {
    if (target.id === 'cliff') {
      // Sunlit ocean abyss beyond cliff edge!
      const seaGrad = ctx.createLinearGradient(0, rearY - 170, 0, rearY);
      seaGrad.addColorStop(0, '#0284C7');
      seaGrad.addColorStop(0.6, '#0EA5E9');
      seaGrad.addColorStop(1, '#38BDF8');
      ctx.fillStyle = seaGrad;
      ctx.fillRect(cx - 190, rearY - 170, 380, 170);
      // White ocean wave crests
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const wy = rearY - 140 + i * 32;
        const wx = cx - 90 + Math.sin(t * 2 + i) * 18;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + 45, wy - 6, wx + 90, wy);
        ctx.stroke();
      }
      // Yellow-black hazard cliff barrier bar at rearY
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(cx - 125, rearY - 14, 250, 14);
      ctx.fillStyle = '#111827';
      for (let sx = cx - 125; sx < cx + 125; sx += 26) {
        ctx.beginPath();
        ctx.moveTo(sx, rearY - 14);
        ctx.lineTo(sx + 13, rearY - 14);
        ctx.lineTo(sx + 5, rearY);
        ctx.lineTo(sx - 8, rearY);
        ctx.closePath();
        ctx.fill();
      }
      drawBadge(ctx, cx, rearY - 38, '⚠️ 前方万丈悬崖 · 严禁越线!', {
        bg: 'rgba(185, 28, 28, 0.94)',
        color: '#FEF08A',
        border: '#FACC15',
        fontSize: 12.2,
        h: 26,
        padX: 12,
      });
      return;
    }

    // Sleek Top-Down Hypercar / Luxury Vehicle with rear bumper right at `rearY`!
    const cw = target.id === 'porcelain' ? 92 : 84;
    const ch = target.id === 'porcelain' ? 128 : 118;
    const topY = rearY - ch;

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.40)';
    roundRectPath(ctx, cx - cw * 0.5 + 5, topY + 7, cw, ch, 20);
    ctx.fill();

    // Car body gradient
    const bg = ctx.createLinearGradient(cx - cw * 0.5, topY, cx + cw * 0.5, rearY);
    bg.addColorStop(0, target.body1);
    bg.addColorStop(0.5, target.body1);
    bg.addColorStop(1, target.body2);
    ctx.fillStyle = bg;
    roundRectPath(ctx, cx - cw * 0.5, topY, cw, ch, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    if (target.id === 'porcelain') {
      // Open cargo bed loaded with delicate glowing blue-and-white porcelain vases!
      ctx.fillStyle = '#0F172A';
      roundRectPath(ctx, cx - 36, topY + 26, 72, 84, 8);
      ctx.fill();
      const vasePos = [[-16, 48], [16, 48], [0, 72], [-18, 92], [18, 92]];
      for (const [vx, vy] of vasePos) {
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(cx + vx, topY + vy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#2563EB';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(cx + vx, topY + vy, 6, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      // Windshield & rear carbon engine bay louvers
      ctx.fillStyle = '#0F172A';
      roundRectPath(ctx, cx - 28, topY + 28, 56, 32, 10);
      ctx.fill();
      ctx.fillStyle = '#1E293B';
      roundRectPath(ctx, cx - 24, topY + 68, 48, 30, 8);
      ctx.fill();
      // Racing twin stripes
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(cx - 7, topY + 4, 5, ch - 12);
      ctx.fillRect(cx + 2, topY + 4, 5, ch - 12);
      // Carbon rear spoiler wing
      ctx.fillStyle = '#0F172A';
      roundRectPath(ctx, cx - cw * 0.5 - 4, rearY - 16, cw + 8, 9, 4);
      ctx.fill();
    }

    // Bright pulsing crimson LED brake taillights right on the rear edge!
    const brakeGlow = 0.72 + Math.sin(t * 14) * 0.28;
    ctx.fillStyle = `rgba(239, 68, 68, ${(brakeGlow * 0.45).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(cx - 24, rearY + 3, 18, 9, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 24, rearY + 3, 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FF2A55';
    roundRectPath(ctx, cx - 34, rearY - 5, 24, 5, 2);
    ctx.fill();
    roundRectPath(ctx, cx + 10, rearY - 5, 24, 5, 2);
    ctx.fill();

    // Price tag badge right on roof!
    drawBadge(ctx, cx, topY - 12, `💎 ${target.name}`, {
      bg: 'rgba(15, 23, 42, 0.92)',
      color: '#FEF08A',
      border: '#F59E0B',
      fontSize: 12,
      h: 24,
      padX: 10,
    });
  }

  function drawPlayerCar(ctx, cx, frontY) {
    const cw = 76;
    const ch = 112;
    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.40)';
    roundRectPath(ctx, cx - cw * 0.5 + 5, frontY + 6, cw, ch, 18);
    ctx.fill();

    // Bright cyan-white player sports coupe
    const g = ctx.createLinearGradient(cx - cw * 0.5, frontY, cx + cw * 0.5, frontY + ch);
    g.addColorStop(0, '#38BDF8');
    g.addColorStop(0.5, '#0284C7');
    g.addColorStop(1, '#0369A1');
    ctx.fillStyle = g;
    roundRectPath(ctx, cx - cw * 0.5, frontY, cw, ch, 18);
    ctx.fill();
    ctx.strokeStyle = '#BAE6FD';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Hood highlight & dark panoramic windshield
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    roundRectPath(ctx, cx - 22, frontY + 8, 44, 24, 8);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    roundRectPath(ctx, cx - 26, frontY + 34, 52, 28, 9);
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    roundRectPath(ctx, cx - 22, frontY + 72, 44, 20, 6);
    ctx.fill();

    // Bright LED headlights facing forward
    ctx.fillStyle = '#FEF9C3';
    roundRectPath(ctx, cx - 30, frontY + 1, 16, 5, 2);
    ctx.fill();
    roundRectPath(ctx, cx + 14, frontY + 1, 16, 5, 2);
    ctx.fill();

    // Bright red brake lights when braking!
    if (phase === 'braking') {
      ctx.fillStyle = '#FF1E42';
      roundRectPath(ctx, cx - 30, frontY + ch - 6, 20, 6, 2);
      ctx.fill();
      roundRectPath(ctx, cx + 10, frontY + ch - 6, 20, 6, 2);
      ctx.fill();
    }
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const targetRearY = opts.targetRearY ?? (safe.top + 196);
    const pxPerDist = 0.72;
    const layout = { cx, targetRearY, pxPerDist };
    const roadW = Math.min(w - 56, 268);

    // Bright coastal daylight grassy / sunlit shoulders
    ctx.fillStyle = '#0EA5E9';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    juice.applyShake(ctx, w, h);

    // Camera zoom centered right on the dramatic gap (`targetRearY`) during slow-mo / result!
    if (camZoom > 1.005) {
      ctx.translate(cx, targetRearY + 14);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-cx, -(targetRearY + 14));
    }

    // Coastal concrete shoulder + asphalt highway
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(cx - roadW * 0.5 - 16, -200, roadW + 32, h + 400);
    ctx.fillStyle = target.grip < 0.86 ? '#1E293B' : '#334155';
    ctx.fillRect(cx - roadW * 0.5, -200, roadW, h + 400);

    // Red-white racing curb stripes on road edges
    const stripeH = 26;
    const scrollOff = roadScroll % (stripeH * 2);
    for (let sy = -200 + scrollOff; sy < h + 200; sy += stripeH) {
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
    ctx.moveTo(cx - roadW * 0.25, -200);
    ctx.lineTo(cx - roadW * 0.25, h + 200);
    ctx.moveTo(cx + roadW * 0.25, -200);
    ctx.lineTo(cx + roadW * 0.25, h + 200);
    ctx.stroke();
    ctx.setLineDash([]);

    // Black tire skid marks behind locked tires!
    for (let i = 0; i < skids.length; i++) {
      const sk = skids[i];
      const y0 = targetRearY + sk.startDist * pxPerDist + 76;
      const y1 = targetRearY + sk.endDist * pxPerDist + 76;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(cx - 24, y0);
      ctx.lineTo(cx - 24, y1);
      ctx.moveTo(cx + 24, y0);
      ctx.lineTo(cx + 24, y1);
      ctx.stroke();
    }

    // Target obstacle / hypercar at top!
    drawTargetObstacle(ctx, cx, targetRearY);

    // Player sports coupe rushing upward!
    const playerFrontY = targetRearY + carDist * pxPerDist;
    drawPlayerCar(ctx, cx, playerFrontY);

    // Smoke puffs
    for (let i = 0; i < smoke.length; i++) {
      const s = smoke[i];
      ctx.fillStyle = `rgba(241, 245, 249, ${(Math.max(0, s.life / s.maxLife) * 0.65).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crash debris shards
    for (let i = 0; i < debris.length; i++) {
      const d = debris[i];
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.fillStyle = d.col;
      ctx.fillRect(-d.w * 0.5, -d.h * 0.5, d.w, d.h);
      ctx.restore();
    }

    // Laser Vernier Caliper Measurement Bracket when safely stopped!
    if (phase === 'result' && outcome && outcome.kind !== 'crash') {
      const gapPx = Math.max(2, playerFrontY - targetRearY);
      const rx = cx + 48;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(cx + 28, targetRearY);
      ctx.lineTo(rx + 8, targetRearY);
      ctx.moveTo(cx + 28, playerFrontY);
      ctx.lineTo(rx + 8, playerFrontY);
      ctx.moveTo(rx + 2, targetRearY);
      ctx.lineTo(rx + 2, playerFrontY);
      ctx.stroke();
      drawBadge(ctx, rx + 42, targetRearY + gapPx * 0.5, outcome.bigValue, {
        bg: 'rgba(15, 23, 42, 0.95)',
        color: '#FEF08A',
        border: '#FACC15',
        fontSize: 11.5,
        h: 22,
        padX: 7,
      });
    }

    juice.draw(ctx);
    ctx.restore();

    // Speedometer + Surface Friction Pill during driving/braking
    if (phase === 'driving' || phase === 'braking') {
      const kmh = Math.round((speed / 320) * 210);
      drawBadge(ctx, cx, safe.top + 60, `${target.roadLabel} · ${kmh} km/h`, {
        bg: phase === 'braking' ? 'rgba(185, 28, 28, 0.92)' : 'rgba(15, 23, 42, 0.88)',
        color: phase === 'braking' ? '#FEF08A' : '#E0F2FE',
        border: phase === 'braking' ? '#F87171' : '#38BDF8',
        fontSize: 12,
        h: 26,
        padX: 12,
      });
    }

    // Result Banner (Repair Bill or God-Brake Celebration!)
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
