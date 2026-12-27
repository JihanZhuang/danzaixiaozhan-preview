/**
 * 《悬崖飞车 · 绝壁极限急刹》
 * Vibrant Makoto Shinkai / Ghibli animated coastal cliff racing experience:
 * - TRUE 60fps 3D perspective scrolling highway rushing straight toward a jagged broken cliff drop!
 * - Animated supercar hood, LED RPM shift bar, swinging mirror charm, & dynamic weather (Sunny / Turbo / Rainy)
 * - Hilarious animated skits on EVERY outcome:
 *   1) Cliff-edge teeter + swooping anime Seagull landing on hood!
 *   2) Razor-brink Seagull-Tip comedy plunge!
 *   3) Airborne splash -> Underwater luminous coral reef where windshield wipers swipe as a chubby animated
 *      Pufferfish swims right up to your glass & puffs up on every wiper swipe!
 *   4) Early brake -> Speedy little cartoon Tortoise overtakes your supercar!
 */
import { roundRectPath, fillFittedText, createJuice } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';
import { drawRefreshIcon } from '../../shared/onetap-icons.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const CONDITIONS = [
  { id: 'sunset', speed: 29, decel: 54, rain: false },
  { id: 'turbo',  speed: 35, decel: 60, rain: false },
  { id: 'rain',   speed: 31, decel: 44, rain: true  },
];

export function createSupercarBrakeCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'tire_screech', 'car_crash', 'splash_spill', 'jade_jackpot',
    'slowmo_whoosh', 'ouch_bonk', 'clock_tick', 'base:heartbeat', 'base:boing', 'base:click',
  ]);
  const juice = createJuice();

  const cliffImg = typeof Image !== 'undefined' ? new Image() : null;
  const reefImg = typeof Image !== 'undefined' ? new Image() : null;
  const fishImg = typeof Image !== 'undefined' ? new Image() : null;
  if (cliffImg) cliffImg.src = './assets/cliff_pov.jpg';
  if (reefImg) reefImg.src = './assets/underwater_pov.jpg';
  if (fishImg) fishImg.src = './assets/pufferfish.png';

  let t = 0;
  let roundNum = 0;
  let cond = CONDITIONS[0];
  let phase = 'driving'; // 'driving' | 'braking' | 'teeter' | 'plunge' | 'underwater' | 'result'
  let phaseT = 0;

  // True physical distance to the broken cliff edge in meters!
  const START_DIST = 62;
  let distM = START_DIST; // counts down to 0.0m (CLIFF EDGE!)
  let roadScroll = 0;
  let speedMps = 29;
  let decelMps2 = 54;

  let noseDive = 0;
  let charmSwing = 0;
  let charmVel = 0;
  let hitStop = 0;
  let splashAlpha = 0;
  let wiperPhase = 0;
  let lastBeepStep = 0;

  // Comedy skit actors
  let seagullActive = false;
  let seagullT = 0;
  let seagullTipDoom = false; // true = seagull's weight tips car off cliff!
  let tortoiseActive = false;
  let tortoiseZ = 0;
  let fishApproach = 0; // 0 (offscreen right) -> 1 (nose pressed to windshield!)
  let fishPuff = 0;
  let lastWiperSign = 1;

  let bestMeters = null;
  let outcome = null;

  const smoke = [];
  const bubbles = [];
  const rainDrops = [];
  const pebbles = [];

  for (let i = 0; i < 30; i++) {
    bubbles.push({ x: Math.random(), y: Math.random(), r: 2 + Math.random() * 5.5, vy: 0.14 + Math.random() * 0.25, sway: Math.random() * 6 });
  }
  for (let i = 0; i < 36; i++) {
    rainDrops.push({ x: Math.random(), y: Math.random(), len: 14 + Math.random() * 18, spd: 1.5 + Math.random() * 0.9 });
  }

  function startRound() {
    roundNum++;
    cond = isFeed ? CONDITIONS[0] : CONDITIONS[(roundNum - 1) % CONDITIONS.length];
    phase = 'driving';
    phaseT = 0;
    distM = START_DIST;
    roadScroll = 0;
    speedMps = isFeed ? 24 : (cond.speed + Math.random() * 3.5);
    decelMps2 = cond.decel + Math.random() * 4;
    noseDive = 0;
    charmSwing = 0;
    charmVel = 0;
    hitStop = 0;
    splashAlpha = 0;
    wiperPhase = 0;
    lastBeepStep = 0;
    seagullActive = false;
    seagullT = 0;
    seagullTipDoom = false;
    tortoiseActive = false;
    tortoiseZ = 0;
    fishApproach = 0;
    fishPuff = 0;
    outcome = null;
    smoke.length = 0;
    pebbles.length = 0;
  }

  function enterPlunge(bySeagull = false) {
    phase = 'plunge';
    phaseT = 0;
    audio.play(bySeagull ? 'base:boing' : 'car_crash', 0.88, bySeagull ? 0.92 : 1.04);
    juice.punch(11, 1, 0, 0.02);
    outcome = bySeagull
      ? { kind: 'fall', val: '海鸥压翻!', tag: '河豚在海底等你', col: '#7DD3FC' }
      : { kind: 'fall', val: '海底打卡', tag: '河豚在看你', col: '#7DD3FC' };
  }

  function finalizeSafe() {
    phase = 'result';
    phaseT = 0;
    const remainM = Math.max(0.05, Number(distM.toFixed(2)));
    if (!isFeed && (bestMeters === null || remainM < bestMeters)) bestMeters = remainM;

    if (remainM <= 1.6) {
      audio.play('jade_jackpot', 0.94, 1.06);
      outcome = { kind: 'god', val: `${remainM.toFixed(2)} m`, tag: '绝命车神', col: '#FACC15' };
      juice.burst(195, 280, 34, ['#FACC15', '#FEF08A', '#FFFFFF', '#FB7185'], 240, 4.8);
    } else if (remainM <= 5.5) {
      audio.play('jade_jackpot', 0.78, 1.0);
      outcome = { kind: 'pro', val: `${remainM.toFixed(1)} m`, tag: '惊险刹住', col: '#34D399' };
    } else {
      audio.play('ouch_bonk', 0.72, 1.05);
      tortoiseActive = true;
      tortoiseZ = 0.08;
      outcome = { kind: 'safe', val: `${remainM.toFixed(1)} m`, tag: '乌龟都超你了', col: '#93C5FD' };
    }
  }

  function triggerTap() {
    audio.unlock();
    if (phase === 'driving') {
      phase = 'braking';
      phaseT = 0;
      hitStop = 0.055;
      charmVel = 16;
      audio.play('tire_screech', 0.90, 1.02);
      juice.punch(6, 0, 1, 0);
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

    if (hitStop > 0) {
      hitStop -= step;
      return;
    }

    // Rearview mirror red charm spring pendulum physics
    const acc = -28 * charmSwing - 3.0 * charmVel;
    charmVel += acc * step;
    charmSwing += charmVel * step;

    if (splashAlpha > 0) splashAlpha = Math.max(0, splashAlpha - step * 1.8);
    if (fishPuff > 0) fishPuff = Math.max(0, fishPuff - step * 2.4);

    if (cond.rain) {
      for (const rd of rainDrops) {
        rd.y += rd.spd * step;
        rd.x -= rd.spd * 0.16 * step;
        if (rd.y > 1.05) { rd.y = -0.05; rd.x = Math.random() * 1.15; }
      }
    }
    for (let i = smoke.length - 1; i >= 0; i--) {
      const s = smoke[i];
      s.x += s.vx * step; s.y += s.vy * step; s.r += 42 * step; s.life -= step;
      if (s.life <= 0) smoke.splice(i, 1);
    }
    for (let i = pebbles.length - 1; i >= 0; i--) {
      const pb = pebbles[i];
      pb.x += pb.vx * step; pb.y += pb.vy * step; pb.vy += 420 * step; pb.life -= step;
      if (pb.life <= 0) pebbles.splice(i, 1);
    }
    for (const b of bubbles) {
      b.y -= b.vy * step;
      if (b.y < -0.05) { b.y = 1.05; b.x = Math.random(); }
    }

    if (phase === 'driving') {
      distM -= speedMps * step;
      roadScroll += speedMps * step;
      noseDive += (0 - noseDive) * Math.min(1, step * 8);

      if (!isFeed) {
        const sStep = distM < 14 ? 3 : distM < 26 ? 2 : distM < 40 ? 1 : 0;
        if (sStep > lastBeepStep) {
          lastBeepStep = sStep;
          audio.play('clock_tick', 0.38, 1.0 + sStep * 0.16);
        }
      }
      if (distM <= 0) {
        if (isFeed) startRound();
        else enterPlunge(false);
      }
    } else if (phase === 'braking') {
      phaseT += step;
      // Dramatic slow-mo when sliding right onto the cliff lip!
      const slowMo = (distM < 8.0 && distM > -1.8 && speedMps > 3) ? 0.48 : 1.0;
      const effDt = step * slowMo;
      speedMps = Math.max(0, speedMps - decelMps2 * effDt);
      distM -= speedMps * effDt;
      roadScroll += speedMps * effDt;
      noseDive += (1.0 - noseDive) * Math.min(1, step * 12);

      if (speedMps > 4 && Math.random() < 0.78) {
        smoke.push({
          x: Math.random() < 0.5 ? 0.14 : 0.86,
          y: 0.78,
          vx: (Math.random() - 0.5) * 0.24,
          vy: -0.26 - Math.random() * 0.22,
          r: 14,
          life: 0.52,
        });
      }

      if (distM <= -2.4) {
        enterPlunge(false);
      } else if (speedMps <= 0.2) {
        speedMps = 0;
        if (distM <= 2.4) {
          // CLIFF-EDGE TEETER + SEAGULL LANDING SKIT!!
          phase = 'teeter';
          phaseT = 0;
          seagullActive = true;
          seagullT = 0;
          seagullTipDoom = distM <= 0; // Stopped between 0 and -2.4m -> Seagull tips you over!
          audio.play('base:heartbeat', 0.85, 1.0);
          for (let p = 0; p < 12; p++) {
            pebbles.push({ x: 0.3 + Math.random() * 0.4, y: 0.66, vx: (Math.random() - 0.5) * 80, vy: 20 + Math.random() * 60, r: 2.5 + Math.random() * 3, life: 0.9 });
          }
        } else {
          finalizeSafe();
        }
      }
    } else if (phase === 'teeter') {
      phaseT += step;
      seagullT += step;
      // Car teeters nervously over cliff, then seagull lands at 0.55s!
      if (phaseT < 0.55) {
        noseDive = 0.7 + Math.sin(phaseT * 14) * 0.32;
      } else {
        if (phaseT - step < 0.55) {
          audio.play('base:boing', 0.55, 1.38);
          juice.punch(4.5, 0, 1, 0);
        }
        noseDive = seagullTipDoom ? (0.9 + (phaseT - 0.55) * 3.8) : (0.95 - (phaseT - 0.55) * 1.4);
      }
      if (phaseT >= 0.98) {
        if (seagullTipDoom) enterPlunge(true);
        else {
          noseDive = 0;
          finalizeSafe();
        }
      }
    } else if (phase === 'plunge') {
      phaseT += step;
      noseDive = Math.min(3.2, noseDive + step * 5.6);
      if (phaseT >= 0.54) {
        phase = 'underwater';
        phaseT = 0;
        splashAlpha = 1.0;
        fishApproach = 0;
        wiperPhase = 0;
        audio.play('splash_spill', 0.94, 0.92);
        setTimeout(() => audio.play('base:boing', 0.72, 1.15), 320);
        juice.punch(11, 1, 0, 0);
        if (!outcome) outcome = { kind: 'fall', val: '海底打卡', tag: '河豚在看你', col: '#7DD3FC' };
      }
    } else if (phase === 'underwater') {
      phaseT += step;
      wiperPhase += step * 3.8;
      fishApproach = Math.min(1, fishApproach + step * 1.75);
      // Every time windshield wipers sweep across center, Pufferfish puffs up indignantly!
      const s = Math.sin(wiperPhase) >= 0 ? 1 : -1;
      if (s !== lastWiperSign && fishApproach > 0.75) {
        lastWiperSign = s;
        fishPuff = 1.0;
        audio.play('base:pop', 0.34, 1.2 + Math.random() * 0.15);
      }
    } else if (phase === 'result') {
      phaseT += step;
      noseDive *= 0.88;
      if (tortoiseActive) {
        tortoiseZ = Math.min(1.15, tortoiseZ + step * 0.42);
      }
    }
  }

  function drawCover(ctx, img, w, h, zoom = 1.0, dy = 0, rot = 0) {
    if (!img || !img.complete || img.naturalWidth === 0) {
      ctx.fillStyle = '#0C4A6E';
      ctx.fillRect(0, 0, w, h);
      return;
    }
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5 + dy);
    ctx.rotate(rot);
    ctx.scale(zoom, zoom);
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * s;
    const dh = img.naturalHeight * s;
    ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
    ctx.restore();
  }

  function draw3DCliffHighway(ctx, w, h) {
    const cx = w * 0.5;
    // Perspective projection horizon shifts slightly with noseDive!
    const horY = h * 0.46 - noseDive * 28;
    const roadBotY = h;
    const camH = 1.45;
    const focal = h * 0.46;

    // Distance from camera to cliff lip (`>= 0` in front of hood!)
    const cliffZ = Math.max(0.8, distM * 0.42 + 2.2);
    const nearZ = 1.25;
    const farZ = Math.min(48, cliffZ);

    const projY = (z) => horY + (camH * focal) / z;
    const projHalfW = (z) => (3.05 * focal) / z;

    // 1. Vibrant asphalt road surface clipped to `[nearZ .. farZ]`!
    const yFar = projY(farZ);
    const yNear = Math.max(roadBotY, projY(nearZ));
    const hwFar = projHalfW(farZ);
    const hwNear = projHalfW(nearZ);

    // Subtle cliff rock shoulder skirt under road edges
    ctx.fillStyle = '#57534E';
    ctx.beginPath();
    ctx.moveTo(cx - hwFar * 1.24, yFar);
    ctx.lineTo(cx + hwFar * 1.24, yFar);
    ctx.lineTo(cx + hwNear * 1.24, yNear);
    ctx.lineTo(cx - hwNear * 1.24, yNear);
    ctx.closePath();
    ctx.fill();

    // Sunlit warm-slate asphalt gradient
    const rg = ctx.createLinearGradient(0, yFar, 0, yNear);
    rg.addColorStop(0, cond.rain ? '#1E293B' : '#334155');
    rg.addColorStop(0.55, cond.rain ? '#0F172A' : '#1E293B');
    rg.addColorStop(1, '#0F172A');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(cx - hwFar, yFar);
    ctx.lineTo(cx + hwFar, yFar);
    ctx.lineTo(cx + hwNear, yNear);
    ctx.lineTo(cx - hwNear, yNear);
    ctx.closePath();
    ctx.fill();

    // 2. TRUE 60FPS SCROLLING BANDS, RED-WHITE CURBS & CENTER LANE DASHES!
    const segStep = 1.6;
    const scrollOff = roadScroll % (segStep * 2);
    for (let z0 = nearZ; z0 < farZ; z0 += segStep) {
      const z1 = Math.min(farZ, z0 + segStep);
      const bandIdx = Math.floor((z0 + roadScroll) / segStep);
      const isAlt = bandIdx % 2 === 0;

      const y0 = projY(z0);
      const y1 = projY(z1);
      const w0 = projHalfW(z0);
      const w1 = projHalfW(z1);

      // Subtle alternating road texture strip for crisp motion speed feel
      if (isAlt) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
        ctx.beginPath();
        ctx.moveTo(cx - w1, y1); ctx.lineTo(cx + w1, y1);
        ctx.lineTo(cx + w0, y0); ctx.lineTo(cx - w0, y0);
        ctx.closePath(); ctx.fill();
      }

      // Red & white coastal racing curb stripes on both sides
      const cw0 = w0 * 0.085, cw1 = w1 * 0.085;
      ctx.fillStyle = isAlt ? '#EF4444' : '#F8FAFC';
      // Left curb
      ctx.beginPath();
      ctx.moveTo(cx - w1, y1); ctx.lineTo(cx - w1 + cw1, y1);
      ctx.lineTo(cx - w0 + cw0, y0); ctx.lineTo(cx - w0, y0);
      ctx.closePath(); ctx.fill();
      // Right curb
      ctx.beginPath();
      ctx.moveTo(cx + w1 - cw1, y1); ctx.lineTo(cx + w1, y1);
      ctx.lineTo(cx + w0, y0); ctx.lineTo(cx + w0 - cw0, y0);
      ctx.closePath(); ctx.fill();

      // Golden highway center dashes flying straight beneath you!
      if (isAlt) {
        const dw0 = Math.max(1.5, w0 * 0.035);
        const dw1 = Math.max(0.8, w1 * 0.035);
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.moveTo(cx - dw1, y1); ctx.lineTo(cx + dw1, y1);
        ctx.lineTo(cx + dw0, y0); ctx.lineTo(cx - dw0, y0);
        ctx.closePath(); ctx.fill();
      }

      // Guardrail posts whizzing past both flanks!
      if (bandIdx % 3 === 0) {
        const postH = (0.9 * focal) / z0;
        const pw = Math.max(2, (0.14 * focal) / z0);
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(cx - w0 * 1.10 - pw * 0.5, y0 - postH, pw, postH);
        ctx.fillRect(cx + w0 * 1.10 - pw * 0.5, y0 - postH, pw, postH);
        ctx.fillStyle = '#F97316';
        ctx.fillRect(cx - w0 * 1.10 - pw * 0.5, y0 - postH, pw, postH * 0.25);
        ctx.fillRect(cx + w0 * 1.10 - pw * 0.5, y0 - postH, pw, postH * 0.25);
      }
    }

    // 3. JAGGED BROKEN CLIFF EDGE + BLINKING CAUTION BARRICADE RUSHING TOWARD YOU!!
    if (cliffZ < 36) {
      const cy = projY(cliffZ);
      const chw = projHalfW(cliffZ);
      const barH = Math.max(5, (0.55 * focal) / cliffZ);

      // Broken asphalt lip shadow dropping into abyss
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(cx - chw, cy);
      for (let k = -4; k <= 4; k++) {
        const px = cx + (k / 4) * chw;
        const py = cy + ((k % 2 === 0) ? 0 : barH * 0.42);
        ctx.lineTo(px, py);
      }
      ctx.lineTo(cx + chw, cy + barH * 0.7);
      ctx.lineTo(cx - chw, cy + barH * 0.7);
      ctx.closePath();
      ctx.fill();

      // Glowing yellow-black hazard chevron stripe right along cliff edge!
      const stripes = 8;
      for (let i = 0; i < stripes; i++) {
        const sx0 = cx - chw + (i / stripes) * chw * 2;
        const sw = (chw * 2) / stripes;
        ctx.fillStyle = i % 2 === 0 ? '#FACC15' : '#111827';
        ctx.fillRect(sx0, cy - barH * 0.35, sw + 0.5, barH * 0.38);
      }

      // Twin flashing red warning beacons on left & right of broken cliff edge!
      const blink = Math.sin(t * 16) > 0;
      const coneR = Math.max(3, barH * 0.45);
      for (const side of [-0.78, 0.78]) {
        const bx = cx + side * chw;
        ctx.fillStyle = blink ? '#EF4444' : '#7F1D1D';
        ctx.beginPath(); ctx.arc(bx, cy - barH * 0.65, coneR, 0, Math.PI * 2); ctx.fill();
        if (blink) {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
          ctx.beginPath(); ctx.arc(bx, cy - barH * 0.65, coneR * 2.2, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    // 4. HILARIOUS EARLY-BRAKE SKIT: Cute Speedy Tortoise overtaking your supercar on the right lane!!
    if (tortoiseActive) {
      const tz = Math.max(1.8, 12 - tortoiseZ * 10);
      const ty = projY(tz);
      const thw = projHalfW(tz);
      const tx = cx + thw * 0.46;
      const sc = clamp(4.2 / tz, 0.35, 1.5);
      ctx.save();
      ctx.translate(tx, ty - 10 * sc);
      ctx.scale(sc, sc);
      // Shell
      ctx.fillStyle = '#16A34A';
      ctx.beginPath(); ctx.arc(0, 0, 18, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 2; ctx.stroke();
      // Cute head looking back smugly!
      ctx.fillStyle = '#86EFAC';
      ctx.beginPath(); ctx.arc(-16, -4, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath(); ctx.arc(-18, -6, 2, 0, Math.PI * 2); ctx.fill();
      // Little speed puff behind tortoise!
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.arc(24, -2 + Math.sin(t * 20) * 2, 6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawAnimeSeagull(ctx, cx, hoodY) {
    // Seagull swoops from upper right down onto supercar hood (`0..0.55s`), then sits proudly!
    const land = clamp(seagullT / 0.55, 0, 1);
    const ease = 1 - Math.pow(1 - land, 3);
    const gx = cx + (1 - ease) * 165;
    const gy = hoodY - 12 - (1 - ease) * 185 - Math.sin(ease * Math.PI) * 35;
    const flap = land < 0.98 ? Math.sin(t * 28) * 16 : 0;

    ctx.save();
    ctx.translate(gx, gy);
    // Body
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.ellipse(0, 0, 18, 12, -0.1, 0, Math.PI * 2); ctx.fill();
    // Wings
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-6, -2); ctx.quadraticCurveTo(-24, -18 + flap, -34, -4 + flap); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -2); ctx.quadraticCurveTo(22, -18 + flap, 32, -4 + flap); ctx.stroke();
    // Head + yellow beak + cheeky dot eye
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(-14, -10, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath(); ctx.moveTo(-22, -11); ctx.lineTo(-32, -8); ctx.lineTo(-22, -5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath(); ctx.arc(-16, -12, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawCockpitOverlay(ctx, w, h, safe, isUnderwater) {
    const cx = w * 0.5;
    const vibY = (phase === 'driving' || phase === 'braking') ? Math.sin(t * 52) * 1.5 : 0;

    // 1. Sleek Crimson Anime Supercar Hood visible through bottom windshield!
    const hoodY = h - 122 + vibY + (phase === 'teeter' ? noseDive * 14 : 0);
    if (!isUnderwater) {
      ctx.save();
      const hg = ctx.createLinearGradient(0, hoodY, 0, h - 60);
      hg.addColorStop(0, '#EF4444');
      hg.addColorStop(0.35, '#DC2626');
      hg.addColorStop(1, '#7F1D1D');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.moveTo(w * 0.04, h - 66);
      ctx.quadraticCurveTo(w * 0.22, hoodY - 4, cx, hoodY);
      ctx.quadraticCurveTo(w * 0.78, hoodY - 4, w * 0.96, h - 66);
      ctx.lineTo(w, h); ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      // Gleaming animated golden sunlight reflection gliding across hood!
      const sheenX = ((t * 140) % (w * 1.4)) - w * 0.2;
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w * 0.20, hoodY + 6);
      ctx.quadraticCurveTo(cx, hoodY - 2, w * 0.80, hoodY + 6);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath(); ctx.ellipse(sheenX, hoodY + 26, 48, 8, -0.1, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Swooping Seagull lands right on the supercar hood during cliff-edge teeter!!
      if (seagullActive && (phase === 'teeter' || phase === 'result')) {
        drawAnimeSeagull(ctx, cx, hoodY);
      }
    }

    // 2. Dark Cockpit A-Pillars framing left & right edges
    ctx.save();
    ctx.fillStyle = 'rgba(9, 13, 22, 0.84)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(24, 0); ctx.lineTo(0, h * 0.34); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(w, 0); ctx.lineTo(w - 24, 0); ctx.lineTo(w, h * 0.34); ctx.closePath(); ctx.fill();
    ctx.restore();

    // 3. Rearview Mirror + Swinging Red Gold-Tasseled Amulet (zero overlap with HUD!)
    ctx.save();
    ctx.translate(cx, safe.top - 10);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    roundRectPath(ctx, -28, -4, 56, 12, 6); ctx.fill();
    ctx.translate(0, 8);
    ctx.rotate(charmSwing * 0.085);
    ctx.strokeStyle = '#DC2626'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 11); ctx.stroke();
    ctx.fillStyle = '#EF4444';
    roundRectPath(ctx, -7, 10, 14, 17, 4); ctx.fill();
    ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(0, 27); ctx.lineTo(0, 34); ctx.stroke();
    ctx.restore();

    // 4. Animated Windshield Wipers Sweeping Underwater (Pufferfish reacts to every swipe!!)
    if (isUnderwater) {
      const ang = -0.25 + Math.sin(wiperPhase) * 0.85;
      ctx.save();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.90)';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      for (const bx of [w * 0.28, w * 0.74]) {
        ctx.save();
        ctx.translate(bx, h - 18);
        ctx.rotate(ang);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-10, -Math.min(250, h * 0.36)); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // 5. Carbon Dashboard + Glowing LED RPM Shift Strip + Racing Steering Wheel!
    const dashY = h - 78 + vibY;
    ctx.fillStyle = '#090D16';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, dashY + 24);
    ctx.quadraticCurveTo(cx, dashY - 12, w, dashY + 24);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Glowing LED RPM shift dots along dashboard brow
    if (phase === 'driving' || phase === 'braking') {
      const lit = Math.round(clamp((speedMps / 36) * 8, 0, 8));
      for (let i = 0; i < 8; i++) {
        const dx = cx - 49 + i * 14;
        const dy = dashY + 5;
        ctx.fillStyle = i < lit
          ? (i >= 6 ? '#EF4444' : i >= 4 ? '#FACC15' : '#22C55E')
          : 'rgba(148, 163, 184, 0.22)';
        ctx.beginPath(); ctx.arc(dx, dy, 3.2, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Sports Steering Wheel Rim Arc on Driver Side
    ctx.save();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.arc(w * 0.28, h + 32 + vibY, 108, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.arc(w * 0.28, h + 32 + vibY, 108, Math.PI * 1.48, Math.PI * 1.52);
    ctx.stroke();
    ctx.restore();

    // 6. Clean Translucent AR Speedometer + Live Cliff Distance (`m`)
    if (phase === 'driving' || phase === 'braking') {
      const kmh = Math.round(speedMps * 6.4);
      const urgent = distM < 20;
      fillFittedText(ctx, `${kmh}`, cx, safe.top + 78, 130, 44, {
        weight: 900,
        color: urgent ? '#F87171' : '#FFFFFF',
        strokeColor: 'rgba(15, 23, 42, 0.52)',
        strokeWidth: 4,
      });
      fillFittedText(ctx, 'KM/H', cx, safe.top + 106, 70, 11.5, {
        weight: 900,
        color: urgent ? '#FECACA' : 'rgba(255, 255, 255, 0.80)',
      });
      ctx.save();
      roundRectPath(ctx, cx - 42, safe.top + 116, 84, 22, 11);
      ctx.fillStyle = urgent ? 'rgba(220, 38, 38, 0.80)' : 'rgba(15, 23, 42, 0.48)';
      ctx.fill();
      fillFittedText(ctx, `${Math.max(0, distM).toFixed(1)} m`, cx, safe.top + 127, 74, 12.5, {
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
      // 1. ANIMATED MAKOTO SHINKAI UNDERWATER CORAL REEF + SWIMMING PUFFERFISH SKIT!!
      const sway = Math.sin(t * 2.0) * 5;
      drawCover(ctx, reefImg, w, h, 1.06, sway, Math.sin(t * 1.1) * 0.015);

      // Dancing underwater caustic sunbeams
      ctx.save();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.12)';
      for (let i = 0; i < 4; i++) {
        const bx = w * (0.18 + i * 0.22) + Math.sin(t * 1.4 + i) * 18;
        ctx.beginPath();
        ctx.moveTo(bx - 14, 0); ctx.lineTo(bx + 20, 0);
        ctx.lineTo(bx + 68, h); ctx.lineTo(bx - 42, h);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();

      // Rising crystal bubbles
      for (const b of bubbles) {
        ctx.strokeStyle = 'rgba(255,255,255,0.72)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(b.x * w + Math.sin(t * 3 + b.sway) * 6, b.y * h, b.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // ADORABLE ANIMATED PIXAR/ANIME CHUBBY PUFFERFISH SWIMMING RIGHT UP TO YOUR WINDSHIELD!!
      if (fishImg && fishImg.complete && fishImg.naturalWidth > 0) {
        const ease = 1 - Math.pow(1 - fishApproach, 3);
        const puffScale = 1 + fishPuff * 0.16 + Math.sin(t * 3.4) * 0.025;
        const fw = Math.min(275, w * 0.72) * (0.45 + ease * 0.55) * puffScale;
        const fh = fw * (fishImg.naturalHeight / fishImg.naturalWidth);
        const fx = cx + (1 - ease) * 180 + Math.sin(t * 2.4) * 8;
        const fy = h * 0.52 + Math.cos(t * 3.1) * 10;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(Math.sin(t * 2.6) * 0.06);
        ctx.drawImage(fishImg, -fw * 0.5, -fh * 0.5, fw, fh);
        ctx.restore();
      }

      drawCockpitOverlay(ctx, w, h, safe, true);
    } else {
      // 2. MAKOTO SHINKAI GOLDEN-HOUR CLIFF VISTA + TRUE 60FPS 3D SCROLLING HIGHWAY!
      const plungeTilt = phase === 'plunge' ? Math.sin(phaseT * 10) * 0.14 : 0;
      const skyLift = phase === 'plunge' ? -phaseT * 180 : -noseDive * 18;
      drawCover(ctx, cliffImg, w, h, 1.06, skyLift, plungeTilt);

      // Dynamic 3D perspective road rushing toward cliff drop!
      if (phase !== 'plunge' || phaseT < 0.25) {
        draw3DCliffHighway(ctx, w, h);
      }

      // Falling cliff pebbles during teeter!
      ctx.fillStyle = '#44403C';
      for (const pb of pebbles) {
        ctx.beginPath(); ctx.arc(pb.x * w, pb.y * h, pb.r, 0, Math.PI * 2); ctx.fill();
      }

      // Anime Rainy Weather streaks & speed wind lines!
      if (cond.rain) {
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
        ctx.lineWidth = 1.6;
        for (const rd of rainDrops) {
          ctx.beginPath();
          ctx.moveTo(rd.x * w, rd.y * h);
          ctx.lineTo(rd.x * w - 4, rd.y * h + rd.len);
          ctx.stroke();
        }
      } else if (phase === 'driving' && speedMps > 24) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + 0.25;
          const r0 = 100 + ((t * 440 + i * 55) % 140);
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r0, h * 0.48 + Math.sin(a) * r0);
          ctx.lineTo(cx + Math.cos(a) * (r0 + 52), h * 0.48 + Math.sin(a) * (r0 + 52));
          ctx.stroke();
        }
      }

      // Billowing white tire smoke past supercar hood!
      for (const s of smoke) {
        ctx.fillStyle = `rgba(248, 250, 252, ${clamp(s.life * 1.25, 0, 0.72)})`;
        ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2); ctx.fill();
      }

      drawCockpitOverlay(ctx, w, h, safe, false);
    }

    juice.draw(ctx);
    ctx.restore();

    if (splashAlpha > 0) {
      ctx.fillStyle = `rgba(224, 242, 254, ${splashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // Minimalist Floating Result Display (ZERO heavy boxes!)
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
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.2; ctx.stroke();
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
