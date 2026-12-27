/**
 * 《第一视角：绝壁急刹》
 * Photorealistic first-person driver POV rushing straight down a Big Sur coastal cliff highway!
 * Minimalist HUD speedometer, hanging mirror charm with brake inertia, metallic brake pedal,
 * heart-stopping cliff-lip teeter, and hilarious full-screen underwater plunge where your
 * car windshield wipers sweep back and forth as a real pufferfish stares straight at you!
 */
import { roundRectPath, fillFittedText, createJuice } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';
import { drawRefreshIcon } from '../../shared/onetap-icons.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createSupercarBrakeCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'tire_screech', 'car_crash', 'splash_spill', 'jade_jackpot',
    'slowmo_whoosh', 'ouch_bonk', 'clock_tick', 'base:heartbeat', 'base:boing', 'base:click',
  ]);
  const juice = createJuice();

  const cliffImg = typeof Image !== 'undefined' ? new Image() : null;
  const fishImg = typeof Image !== 'undefined' ? new Image() : null;
  if (cliffImg) cliffImg.src = './assets/cliff_pov.jpg';
  if (fishImg) fishImg.src = './assets/underwater_pov.jpg';

  let t = 0;
  let roundNum = 0;
  let phase = 'driving'; // 'driving' | 'braking' | 'teeter' | 'plunge' | 'underwater' | 'result'
  let phaseT = 0;

  // Progress along highway toward cliff lip: 0.0 (far) -> 1.0 (CLIFF EDGE!)
  let prog = 0;
  let speed = 0.42; // progress units per second
  let decel = 0.72;
  let noseDive = 0;
  let charmSwing = 0;
  let charmVel = 0;
  let splashAlpha = 0;
  let wiperPhase = 0;
  let lastBeepStep = 0;

  let bestMeters = null;
  let outcome = null;

  const smoke = [];
  const bubbles = [];

  for (let i = 0; i < 26; i++) {
    bubbles.push({ x: Math.random(), y: Math.random(), r: 2 + Math.random() * 5.5, vy: 0.14 + Math.random() * 0.24 });
  }

  function startRound() {
    roundNum++;
    phase = 'driving';
    phaseT = 0;
    prog = 0;
    speed = isFeed ? 0.36 : Math.min(0.60, 0.39 + (roundNum - 1) * 0.035 + Math.random() * 0.04);
    decel = 0.72 + Math.random() * 0.10;
    noseDive = 0;
    charmSwing = 0;
    charmVel = 0;
    splashAlpha = 0;
    wiperPhase = 0;
    lastBeepStep = 0;
    outcome = null;
    smoke.length = 0;
  }

  function finalizeSafe() {
    phase = 'result';
    phaseT = 0;
    const remainM = Math.max(0.05, Number(((1.0 - prog) * 32).toFixed(2)));
    if (!isFeed && (bestMeters === null || remainM < bestMeters)) bestMeters = remainM;

    if (remainM <= 1.2) {
      audio.play('jade_jackpot', 0.92, 1.06);
      outcome = { kind: 'god', val: `${remainM.toFixed(2)} m`, tag: '绝命车神', col: '#FACC15' };
    } else if (remainM <= 4.5) {
      audio.play('jade_jackpot', 0.78, 1.0);
      outcome = { kind: 'pro', val: `${remainM.toFixed(1)} m`, tag: '惊险刹住', col: '#34D399' };
    } else {
      audio.play('ouch_bonk', 0.72, 1.05);
      outcome = { kind: 'safe', val: `${remainM.toFixed(1)} m`, tag: '刹太早啦', col: '#60A5FA' };
    }
  }

  function triggerTap() {
    audio.unlock();
    if (phase === 'driving') {
      phase = 'braking';
      phaseT = 0;
      charmVel = 14;
      audio.play('tire_screech', 0.88, 1.0);
      juice.punch(5.5, 0, 1, 0);
      return true;
    }
    if ((phase === 'result' || phase === 'underwater') && phaseT >= 0.45) {
      audio.play('base:click', 0.58, 1.12);
      startRound();
      return true;
    }
    return false;
  }

  function update(dt) {
    const step = Math.min(dt, 0.05);
    t += step;
    juice.update(step);

    // Damped pendulum physics for hanging rearview mirror charm
    const acc = -26 * charmSwing - 3.2 * charmVel;
    charmVel += acc * step;
    charmSwing += charmVel * step;

    if (splashAlpha > 0) splashAlpha = Math.max(0, splashAlpha - step * 1.9);

    for (let i = smoke.length - 1; i >= 0; i--) {
      const s = smoke[i];
      s.x += s.vx * step; s.y += s.vy * step; s.r += 34 * step; s.life -= step;
      if (s.life <= 0) smoke.splice(i, 1);
    }

    for (const b of bubbles) {
      b.y -= b.vy * step;
      if (b.y < -0.05) { b.y = 1.05; b.x = Math.random(); }
    }

    if (phase === 'driving') {
      prog += speed * step;
      noseDive += (0 - noseDive) * Math.min(1, step * 8);
      if (!isFeed) {
        const sStep = prog > 0.78 ? 3 : prog > 0.58 ? 2 : prog > 0.38 ? 1 : 0;
        if (sStep > lastBeepStep) {
          lastBeepStep = sStep;
          audio.play('clock_tick', 0.36, 1.0 + sStep * 0.16);
        }
      }
      if (prog >= 1.0) {
        if (isFeed) startRound();
        else {
          phase = 'plunge';
          phaseT = 0;
          audio.play('car_crash', 0.84, 1.04);
          juice.punch(10, 1, 0, 0.02);
        }
      }
    } else if (phase === 'braking') {
      phaseT += step;
      const slowMo = (prog > 0.85 && prog < 1.0 && speed > 0.05) ? 0.42 : 1.0;
      const effDt = step * slowMo;
      speed = Math.max(0, speed - decel * effDt);
      prog += speed * effDt;
      noseDive += (1.0 - noseDive) * Math.min(1, step * 12);

      if (speed > 0.08 && Math.random() < 0.7) {
        smoke.push({ x: Math.random() < 0.5 ? 0.16 : 0.84, y: 0.82, vx: (Math.random() - 0.5) * 0.16, vy: -0.25 - Math.random() * 0.25, r: 18, life: 0.55 });
      }

      if (prog >= 1.0) {
        phase = 'plunge';
        phaseT = 0;
        audio.play('car_crash', 0.84, 1.06);
        juice.punch(10, 1, 0, 0.02);
      } else if (speed <= 0.005) {
        speed = 0;
        if (prog >= 0.88) {
          phase = 'teeter';
          phaseT = 0;
          audio.play('base:heartbeat', 0.84, 1.0);
        } else {
          finalizeSafe();
        }
      }
    } else if (phase === 'teeter') {
      phaseT += step;
      noseDive = 0.75 + Math.sin(phaseT * 15) * 0.38 * (1 - phaseT / 0.75);
      if (phaseT >= 0.75) {
        noseDive = 0;
        finalizeSafe();
      }
    } else if (phase === 'plunge') {
      phaseT += step;
      prog += 0.85 * step;
      noseDive = Math.min(3.0, noseDive + step * 5.2);
      if (phaseT >= 0.56) {
        phase = 'underwater';
        phaseT = 0;
        splashAlpha = 1.0;
        audio.play('splash_spill', 0.94, 0.92);
        setTimeout(() => audio.play('base:boing', 0.70, 1.15), 260);
        juice.punch(11, 1, 0, 0);
        outcome = { kind: 'fall', val: '海底打卡', tag: '河豚在看你', col: '#7DD3FC' };
      }
    } else if (phase === 'underwater') {
      phaseT += step;
      wiperPhase += step * 3.8;
    } else if (phase === 'result') {
      phaseT += step;
      noseDive *= 0.90;
    }
  }

  function drawCoverFocal(ctx, img, w, h, zoom, fx = 0.5, fy = 0.5, dy = 0, rot = 0) {
    if (!img || !img.complete || img.naturalWidth === 0) {
      ctx.fillStyle = '#0C4A6E';
      ctx.fillRect(0, 0, w, h);
      return;
    }
    ctx.save();
    ctx.translate(w * fx, h * fy + dy);
    ctx.rotate(rot);
    ctx.scale(zoom, zoom);
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * s;
    const dh = img.naturalHeight * s;
    ctx.drawImage(img, -dw * fx, -dh * fy, dw, dh);
    ctx.restore();
  }

  function drawCockpitOverlay(ctx, w, h, safe, isUnderwater) {
    // Sleek minimal dashboard edge + sports steering wheel top arc + hanging mirror charm!
    const vibY = (phase === 'driving' || phase === 'braking') ? Math.sin(t * 52) * 1.4 : 0;

    // Subtle dark cockpit A-pillars framing windshield edges for real driver-seat depth
    ctx.save();
    ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(22, 0); ctx.lineTo(0, h * 0.30); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(w, 0); ctx.lineTo(w - 22, 0); ctx.lineTo(w, h * 0.30); ctx.closePath(); ctx.fill();
    ctx.restore();

    // Hanging Rearview Mirror Tab + Swinging Red Lucky Amulet at Top Center (clean clearance above HUD!)
    ctx.save();
    ctx.translate(w * 0.5, safe.top - 10);
    // Rearview mirror base hint
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    roundRectPath(ctx, -28, -4, 56, 12, 6); ctx.fill();
    ctx.translate(0, 8);
    ctx.rotate(charmSwing * 0.085);
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 12); ctx.stroke();
    ctx.fillStyle = '#EF4444';
    roundRectPath(ctx, -7, 11, 14, 17, 4); ctx.fill();
    ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 1.4; ctx.stroke();
    // Tiny golden tassel
    ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(0, 28); ctx.lineTo(0, 35); ctx.stroke();
    ctx.restore();

    // Moving Windshield Wipers Sweeping Back & Forth Underwater!!
    if (isUnderwater) {
      const ang = -0.25 + Math.sin(wiperPhase) * 0.85;
      ctx.save();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      for (const bx of [w * 0.28, w * 0.74]) {
        ctx.save();
        ctx.translate(bx, h - 18);
        ctx.rotate(ang);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-10, -Math.min(240, h * 0.34)); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // Minimal Luxury Carbon Dashboard Lip at bottom
    const dashY = h - 78 + vibY;
    ctx.fillStyle = '#090D16';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, dashY + 24);
    ctx.quadraticCurveTo(w * 0.5, dashY - 12, w, dashY + 24);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Sleek Sports Steering Wheel Rim Arc on Left Driver Side
    ctx.save();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.arc(w * 0.28, h + 32 + vibY, 108, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    // Red 12-o'clock racing stripe on steering wheel!
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.arc(w * 0.28, h + 32 + vibY, 108, Math.PI * 1.48, Math.PI * 1.52);
    ctx.stroke();
    ctx.restore();

    // Translucent Windshield Glass AR HUD (`218 KM/H` + live cliff distance `12.4 m`)!
    if (phase === 'driving' || phase === 'braking') {
      const kmh = Math.round(speed * 490);
      const remainM = Math.max(0, (1.0 - prog) * 32);
      const urgent = prog > 0.68;
      fillFittedText(ctx, `${kmh}`, w * 0.5, safe.top + 78, 130, 44, {
        weight: 900,
        color: urgent ? '#F87171' : 'rgba(255, 255, 255, 0.95)',
        strokeColor: 'rgba(15, 23, 42, 0.48)',
        strokeWidth: 3.5,
      });
      fillFittedText(ctx, 'KM/H', w * 0.5, safe.top + 106, 70, 11.5, {
        weight: 900,
        color: urgent ? '#FECACA' : 'rgba(255, 255, 255, 0.78)',
      });
      // Sleek minimal distance-to-cliff pill right below KM/H
      ctx.save();
      roundRectPath(ctx, w * 0.5 - 40, safe.top + 116, 80, 22, 11);
      ctx.fillStyle = urgent ? 'rgba(220, 38, 38, 0.72)' : 'rgba(15, 23, 42, 0.44)';
      ctx.fill();
      fillFittedText(ctx, `${remainM.toFixed(1)} m`, w * 0.5, safe.top + 127, 72, 12.5, {
        weight: 900,
        color: urgent ? '#FEF08A' : '#FFFFFF',
      });
      ctx.restore();
    }
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    ctx.save();
    juice.applyShake(ctx, w, h);

    if (phase === 'underwater') {
      // 1. PHOTOREALISTIC UNDERWATER PUFFERFISH STARING RIGHT THROUGH YOUR WINDSHIELD!!
      const sway = Math.sin(t * 2.1) * 5;
      drawCoverFocal(ctx, fishImg, w, h, 1.06 + Math.sin(t * 1.4) * 0.02, 0.5, 0.5, sway, Math.sin(t * 1.2) * 0.015);
      // Underwater aqua glass tint + rising air bubbles
      ctx.fillStyle = 'rgba(14, 165, 233, 0.14)';
      ctx.fillRect(0, 0, w, h);
      for (const b of bubbles) {
        ctx.strokeStyle = 'rgba(255,255,255,0.68)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(b.x * w, b.y * h, b.r, 0, Math.PI * 2); ctx.stroke();
      }
      drawCockpitOverlay(ctx, w, h, safe, true);
    } else {
      // 2. PHOTOREALISTIC BIG SUR COASTAL CLIFF HIGHWAY ZOOMING TOWARD YOUR WINDSHIELD!!
      const zoom = 1.0 + Math.pow(clamp(prog, 0, 1.45), 1.35) * 1.28;
      const divePx = noseDive * 36;
      const vib = (phase === 'driving' || phase === 'braking') ? Math.sin(t * 48) * 1.8 : 0;
      const tilt = phase === 'plunge' ? Math.sin(phaseT * 9) * 0.12 : 0;
      drawCoverFocal(ctx, cliffImg, w, h, zoom, 0.49, 0.61, divePx + vib, tilt);

      // Speed radial wind streaks at high speed!
      if (phase === 'driving' && speed > 0.30) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + 0.25;
          const r0 = 110 + ((t * 420 + i * 55) % 140);
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r0, h * 0.55 + Math.sin(a) * r0);
          ctx.lineTo(cx + Math.cos(a) * (r0 + 54), h * 0.55 + Math.sin(a) * (r0 + 54));
          ctx.stroke();
        }
      }

      // Billowing white tire smoke past hood during hard brake!
      for (const s of smoke) {
        ctx.fillStyle = `rgba(248, 250, 252, ${clamp(s.life * 1.2, 0, 0.65)})`;
        ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2); ctx.fill();
      }

      drawCockpitOverlay(ctx, w, h, safe, false);
    }

    juice.draw(ctx);
    ctx.restore();

    // Blinding White Splash Flash on Ocean Impact
    if (splashAlpha > 0) {
      ctx.fillStyle = `rgba(224, 242, 254, ${splashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // ULTRA-MINIMAL FLOATING RESULT DISPLAY (ZERO HEAVY TEXT BOXES, CLEAN CLEARANCE BELOW CHARM!!)
    if ((phase === 'result' || phase === 'underwater') && outcome) {
      const topY = safe.top + 86;
      fillFittedText(ctx, outcome.val, cx, topY, w - 40, 48, {
        weight: 900,
        color: outcome.col,
        strokeColor: 'rgba(15, 23, 42, 0.78)',
        strokeWidth: 6,
      });
      fillFittedText(ctx, outcome.tag, cx, topY + 38, w - 40, 17, {
        weight: 900,
        color: '#FFFFFF',
        strokeColor: 'rgba(15, 23, 42, 0.72)',
        strokeWidth: 3.5,
      });
    }

    // Realistic Metallic Car Brake Pedal (Detail mode)
    const btnCy = opts.btnCy ?? (safe.bottom - 52);
    if (!isFeed) {
      if (phase === 'driving') {
        ctx.save();
        ctx.shadowColor = 'rgba(239, 68, 68, 0.55)';
        ctx.shadowBlur = 20;
        const pw = 112, ph = 64;
        roundRectPath(ctx, cx - pw * 0.5, btnCy - ph * 0.5, pw, ph, 14);
        const pg = ctx.createLinearGradient(cx, btnCy - ph * 0.5, cx, btnCy + ph * 0.5);
        pg.addColorStop(0, '#EF4444'); pg.addColorStop(1, '#991B1B');
        ctx.fillStyle = pg; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.82)'; ctx.lineWidth = 2.2; ctx.stroke();
        // Ribbed metal grip lines
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        for (let r = -1; r <= 1; r++) ctx.fillRect(cx - 34, btnCy + r * 14 - 2, 68, 3);
        ctx.restore();
        fillFittedText(ctx, '急刹', cx, btnCy + 1, 90, 22, { weight: 900, color: '#FFFFFF', strokeColor: 'rgba(0,0,0,0.35)', strokeWidth: 2 });
      } else if ((phase === 'result' || phase === 'underwater') && phaseT >= 0.45) {
        ctx.save();
        ctx.shadowColor = 'rgba(16, 185, 129, 0.55)';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#10B981';
        ctx.beginPath(); ctx.arc(cx, btnCy, 32, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        drawRefreshIcon(ctx, cx, btnCy, 13, '#FFFFFF', 3.4);
      }
    }

    return { w, h, btnCy };
  }

  startRound();

  return {
    audio,
    update,
    draw,
    triggerTap,
    reset() { roundNum = 0; startRound(); },
    getState() { return { phase, phaseT, roundNum, bestMeters, outcome }; },
  };
}
