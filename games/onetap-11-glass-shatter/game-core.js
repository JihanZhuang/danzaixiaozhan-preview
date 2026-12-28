/**
 * 《一球碎千镜 · 极速碎裂狂潮》
 * Inspired by the pure stress-relief euphoria of Smash Hit × Makoto Shinkai aurora gallery!
 * 12 towering jewel-tinted stained-glass crystal walls line a breathtaking 3D perspective corridor.
 * Tap ONCE -> Gleaming chrome steel orb blasts down the gallery -> Camera chases right behind it ->
 * SHATTERS up to 12 glass panes in a row into hundreds of glittering shards flying past your lens
 * with rising crystalline chimes & slow-mo final rainbow rose-window shatter!
 */
import { roundRectPath, fillFittedText, createJuice } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';
import { drawRefreshIcon } from '../../shared/onetap-icons.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const PANE_HUES = [190, 330, 45, 270, 155, 205, 345, 35, 285, 170, 315, 50];

export function createGlassShatterCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'glass_shatter', 'slowmo_whoosh', 'jade_jackpot', 'base:firework', 'base:pop', 'base:click',
  ]);
  const juice = createJuice();

  const hallImg = typeof Image !== 'undefined' ? new Image() : null;
  if (hallImg) hallImg.src = './assets/crystal_hall.jpg';

  let t = 0;
  let roundNum = 0;
  let phase = 'aim'; // 'aim' | 'rush' | 'result'
  let phaseT = 0;

  let aimPhase = 0;
  let aimX = 0; // -1 .. +1 horizontal offset of chrome orb
  let orbX = 0;
  let orbVx = 0;
  let camZ = 0;
  let orbZ = 1.1;
  let orbSpeed = 12;
  let maxBreak = 12;
  let brokenCount = 0;
  let hitStop = 0;
  let slowMoT = 0;
  let flashAlpha = 0;
  let outcome = null;

  const panes = [];
  const shards = [];

  function buildPanes() {
    panes.length = 0;
    for (let i = 0; i < 12; i++) {
      panes.push({
        idx: i,
        z: 3.2 + i * 2.15,
        hue: PANE_HUES[i % PANE_HUES.length],
        broken: false,
        crackFlash: 0,
        isFinale: i === 11,
      });
    }
  }

  function startRound() {
    roundNum++;
    phase = 'aim';
    phaseT = 0;
    aimPhase = Math.random() * Math.PI * 2;
    aimX = 0;
    orbX = 0;
    orbVx = 0;
    camZ = 0;
    orbZ = 1.1;
    orbSpeed = 12.5;
    maxBreak = 12;
    brokenCount = 0;
    hitStop = 0;
    slowMoT = 0;
    flashAlpha = 0;
    outcome = null;
    shards.length = 0;
    buildPanes();
  }

  function spawnPaneShards(pane, w, h) {
    const cx = w * 0.5;
    const cy = h * 0.48;
    const count = pane.isFinale ? 72 : 34;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 140 + Math.random() * 440;
      const hue = pane.isFinale ? (i * 22) % 360 : (pane.hue + (Math.random() - 0.5) * 28);
      shards.push({
        x: cx + (Math.random() - 0.5) * 160,
        y: cy + (Math.random() - 0.5) * 200,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 60,
        vz: 1.5 + Math.random() * 2.5,
        sz: 9 + Math.random() * 19,
        rot: Math.random() * 6,
        vrot: (Math.random() - 0.5) * 16,
        hue,
        life: 0.95 + Math.random() * 0.55,
      });
    }
  }

  function triggerTap() {
    audio.unlock();
    if (phase === 'aim') {
      phase = 'rush';
      phaseT = 0;
      orbX = aimX;
      const err = Math.abs(aimX);
      // Generous bullseye -> ALL 12 panes shatter! Slight angle still blasts 5–11 panes!
      if (err <= 0.24) {
        maxBreak = 12;
        orbVx = -orbX * 0.15;
        orbSpeed = 14.2;
      } else {
        const f = clamp(1 - (err - 0.24) / 0.76, 0, 1);
        maxBreak = Math.max(5, Math.min(11, Math.round(5 + f * 6)));
        orbVx = (aimX >= 0 ? 1 : -1) * (0.18 + (1 - f) * 0.35);
        orbSpeed = 12.2 + f * 1.5;
      }
      audio.play('slowmo_whoosh', 0.85, 1.15);
      juice.punch(6, 0, 1, 0);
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
    const rawStep = Math.min(dt, 0.05);
    t += rawStep;
    juice.update(rawStep);

    if (hitStop > 0) {
      hitStop -= rawStep;
      return;
    }
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - rawStep * 3.6);
    if (slowMoT > 0) slowMoT = Math.max(0, slowMoT - rawStep);

    const timeScale = slowMoT > 0 ? 0.42 : 1.0;
    const step = rawStep * timeScale;

    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i];
      s.life -= step;
      if (s.life <= 0) { shards.splice(i, 1); continue; }
      s.x += s.vx * step;
      s.y += s.vy * step;
      s.vy += 420 * step;
      s.sz += s.vz * 16 * step;
      s.rot += s.vrot * step;
    }

    if (phase === 'aim') {
      phaseT += rawStep;
      aimPhase += (isFeed ? 2.1 : 2.95) * rawStep;
      aimX = Math.sin(aimPhase) * 0.88;
      if (isFeed && phaseT > 1.7) triggerTap();
    } else if (phase === 'rush') {
      phaseT += step;
      orbZ += orbSpeed * step;
      orbX += orbVx * step;
      // Camera chases smoothly right behind the speeding steel orb!
      camZ = Math.max(0, orbZ - 1.9);

      const w = layout ? layout.w : 390;
      const h = layout ? layout.h : 720;

      for (const p of panes) {
        if (!p.broken && orbZ >= p.z - 0.15) {
          if (brokenCount < maxBreak) {
            p.broken = true;
            brokenCount++;
            spawnPaneShards(p, w, h);
            hitStop = p.isFinale ? 0.065 : 0.022;
            flashAlpha = p.isFinale ? 0.82 : 0.24;
            if (p.isFinale) slowMoT = 0.55;
            if (!isFeed) {
              audio.play('glass_shatter', p.isFinale ? 0.98 : 0.78, 0.86 + brokenCount * 0.068);
            }
            juice.punch(p.isFinale ? 14 : 6.5, 0, 1, 0);
          } else {
            // Orb finishes cleanly after maxBreak panes!
            if (isFeed) {
              startRound();
              return;
            }
            phase = 'result';
            phaseT = 0;
            audio.play('jade_jackpot', 0.82, 1.02);
            outcome = {
              val: `${brokenCount} 面连碎`,
              tag: brokenCount >= 9 ? '差一点全穿!' : '清脆解压!',
              col: '#67E8F9',
            };
            return;
          }
        }
      }

      if (brokenCount >= 12 && orbZ >= panes[11].z + 2.4) {
        if (isFeed) {
          startRound();
          return;
        }
        phase = 'result';
        phaseT = 0;
        audio.play('jade_jackpot', 0.96, 1.06);
        setTimeout(() => audio.play('base:firework', 0.86, 1.04), 160);
        juice.burst(w * 0.5, h * 0.44, 48, ['#FEF08A', '#67E8F9', '#F472B6', '#FFFFFF'], 280, 5);
        outcome = {
          val: '12 面全穿!',
          tag: '碎裂狂潮 · 极度爽感',
          col: '#FACC15',
        };
      }
    } else if (phase === 'result') {
      phaseT += rawStep;
    }
  }

  function drawGlassPane(ctx, p, w, h) {
    const dz = p.z - camZ;
    if (dz <= 0.35 || dz > 20 || p.broken) return;

    const cx = w * 0.5;
    const cy = h * 0.49;
    const scale = 2.65 / dz;
    const pw = Math.min(w * 1.15, w * 0.62 * scale);
    const ph = Math.min(h * 0.95, h * 0.48 * scale);
    const alpha = clamp(1 - (dz - 2.5) / 17, 0.14, 0.90);

    ctx.save();
    ctx.globalAlpha = alpha;
    const x = cx - pw * 0.5;
    const y = cy - ph * 0.5;

    // Translucent jewel-tinted crystal fill!
    const g = ctx.createLinearGradient(x, y, x + pw, y + ph);
    if (p.isFinale) {
      g.addColorStop(0, 'rgba(250, 204, 21, 0.52)');
      g.addColorStop(0.5, 'rgba(244, 114, 182, 0.46)');
      g.addColorStop(1, 'rgba(56, 189, 248, 0.52)');
    } else {
      g.addColorStop(0, `hsla(${p.hue}, 92%, 78%, 0.44)`);
      g.addColorStop(0.5, `hsla(${p.hue}, 88%, 58%, 0.24)`);
      g.addColorStop(1, `hsla(${(p.hue + 28) % 360}, 92%, 72%, 0.46)`);
    }
    roundRectPath(ctx, x, y, pw, ph, Math.max(4, 12 * scale));
    ctx.fillStyle = g;
    ctx.fill();

    // Crisp diagonal anime crystal reflection streaks
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.moveTo(x + pw * 0.12, y); ctx.lineTo(x + pw * 0.34, y);
    ctx.lineTo(x + pw * 0.04, y + ph); ctx.lineTo(x - pw * 0.18, y + ph);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + pw * 0.44, y); ctx.lineTo(x + pw * 0.52, y);
    ctx.lineTo(x + pw * 0.22, y + ph); ctx.lineTo(x + pw * 0.14, y + ph);
    ctx.closePath(); ctx.fill();

    // Ornate rose-window mandala motif on the 12th grand finale pane!
    if (p.isFinale) {
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
      ctx.lineWidth = Math.max(1.5, 3 * scale);
      ctx.beginPath(); ctx.arc(cx, cy, Math.min(pw, ph) * 0.34, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();

    // Luminous glowing crystal rim
    ctx.strokeStyle = p.isFinale ? '#FEF08A' : `hsla(${p.hue}, 95%, 86%, 0.92)`;
    ctx.lineWidth = Math.max(1.4, 2.8 * scale);
    roundRectPath(ctx, x, y, pw, ph, Math.max(4, 12 * scale));
    ctx.stroke();

    // Bullseye target reticle on the nearest unbroken pane during 'aim'!
    if (phase === 'aim' && p.idx === 0) {
      const inSweet = Math.abs(aimX) <= 0.24;
      ctx.strokeStyle = inSweet ? '#FEF08A' : 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = inSweet ? 3.5 : 2;
      ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fillStyle = inSweet ? '#FEF08A' : '#FFFFFF'; ctx.fill();
    }

    ctx.restore();
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const layout = { w, h };

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 1. BREATHTAKING MAKOTO SHINKAI AURORA CRYSTAL GALLERY CORRIDOR!
    const rushZoom = 1.02 + clamp(camZ * 0.018, 0, 0.42);
    if (hallImg && hallImg.complete && hallImg.naturalWidth > 0) {
      const s = Math.max(w / hallImg.naturalWidth, h / hallImg.naturalHeight) * rushZoom;
      const dw = hallImg.naturalWidth * s;
      const dh = hallImg.naturalHeight * s;
      ctx.drawImage(hallImg, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
    } else {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, w, h);
    }

    // 2. DRAW 12 3D PERSPECTIVE CRYSTAL WALLS (BACK TO FRONT)!
    for (let i = panes.length - 1; i >= 0; i--) {
      drawGlassPane(ctx, panes[i], w, h);
    }

    // 3. GLEAMING HEAVY CHROME STEEL ORB!
    if (phase === 'aim' || phase === 'rush') {
      const dz = Math.max(0.85, orbZ - camZ);
      const sc = 1.65 / dz;
      const ox = cx + (phase === 'aim' ? aimX * (w * 0.34) : orbX * (w * 0.30) * sc);
      const oy = phase === 'aim' ? (safe.bottom - 142) : (h * 0.50 + 62 / dz);
      const r = clamp(24 * sc, 10, 32);

      // Glowing launch rail guide during 'aim'
      if (phase === 'aim') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(cx - w * 0.36, oy); ctx.lineTo(cx + w * 0.36, oy); ctx.stroke();
        // Sweet spot highlight segment in center
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(cx - w * 0.085, oy); ctx.lineTo(cx + w * 0.085, oy); ctx.stroke();
      }

      // Chrome metallic orb gradient + velocity trail
      ctx.save();
      ctx.shadowColor = Math.abs(aimX) <= 0.24 ? '#FEF08A' : '#38BDF8';
      ctx.shadowBlur = 22;
      const og = ctx.createRadialGradient(ox - r * 0.32, oy - r * 0.34, r * 0.1, ox, oy, r);
      og.addColorStop(0, '#FFFFFF');
      og.addColorStop(0.32, '#E2E8F0');
      og.addColorStop(0.70, '#475569');
      og.addColorStop(1, '#0F172A');
      ctx.fillStyle = og;
      ctx.beginPath(); ctx.arc(ox, oy, r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // 4. GLITTERING 3D TUMBLING CRYSTAL SHARDS FLYING PAST CAMERA LENS!!
    for (const s of shards) {
      ctx.save();
      ctx.globalAlpha = clamp(s.life, 0, 1);
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.fillStyle = `hsla(${s.hue}, 95%, 76%, 0.85)`;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -s.sz);
      ctx.lineTo(s.sz * 0.78, s.sz * 0.55);
      ctx.lineTo(-s.sz * 0.65, s.sz * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    juice.draw(ctx);
    ctx.restore();

    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 5. ULTRA-MINIMAL FLOATING SHATTER COMBO / RESULT!
    if (phase === 'rush' && brokenCount > 0) {
      fillFittedText(ctx, `${brokenCount} 碎!`, cx, safe.top + 82, 200, 50, {
        weight: 900,
        color: '#FEF08A',
        strokeColor: 'rgba(15, 23, 42, 0.78)',
        strokeWidth: 6,
      });
    } else if (phase === 'result' && outcome) {
      const topY = safe.top + 80;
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
    }

    const btnCy = opts.btnCy ?? (safe.bottom - 52);
    if (!isFeed) {
      if (phase === 'aim') {
        const hot = Math.abs(aimX) <= 0.24;
        ctx.save();
        ctx.shadowColor = hot ? 'rgba(250, 204, 21, 0.78)' : 'rgba(56, 189, 248, 0.62)';
        ctx.shadowBlur = hot ? 26 : 18;
        ctx.fillStyle = hot ? '#F59E0B' : '#0EA5E9';
        ctx.beginPath(); ctx.arc(cx, btnCy, hot ? 37 : 34, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.6; ctx.stroke();
        ctx.restore();
        fillFittedText(ctx, '发射', cx, btnCy + 1, 56, 22, { weight: 900, color: '#FFFFFF' });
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
    getState() { return { phase, phaseT, roundNum, brokenCount, outcome }; },
  };
}
