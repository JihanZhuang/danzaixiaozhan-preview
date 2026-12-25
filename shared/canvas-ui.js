/**
 * Canvas 2D UI, Game-Feel (Hitstop / Recoil / Camera Punch / Slash Sparks), & Result Card helpers.
 * Everything renders onto the single <canvas> (no HTML DOM overlays inside games).
 */
const _bgCanvasCache = new Map();

/**
 * Offscreen-baked vertical background painter (immune to Douyin Native 2D C2D-06
 * gradient-alpha-bleed AND Android cross-frame CanvasGradient caching issues).
 * Extends 28px beyond viewport edges so camera shake never exposes border seams.
 */
export function drawCachedBg(ctx, w, h, topColor = '#0F172A', bottomColor = '#1E1B4B', midColor = null) {
  const key = `${topColor}|${midColor || ''}|${bottomColor}`;
  let off = _bgCanvasCache.get(key);
  if (!off && typeof document !== 'undefined' && typeof document.createElement === 'function') {
    if (_bgCanvasCache.size >= 24) {
      const firstKey = _bgCanvasCache.keys().next().value;
      _bgCanvasCache.delete(firstKey);
    }
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 256;
    const octx = c.getContext('2d');
    if (octx) {
      // Prime actual fill alpha to 1.0 before gradient fill (C2D-06 safe!)
      octx.fillStyle = topColor;
      octx.fillRect(0, 0, 16, 256);
      const g = octx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, topColor);
      if (midColor) g.addColorStop(0.52, midColor);
      g.addColorStop(1, bottomColor);
      octx.fillStyle = g;
      octx.fillRect(0, 0, 16, 256);
      off = c;
      _bgCanvasCache.set(key, off);
    }
  }
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  if (off) {
    ctx.drawImage(off, -28, -28, w + 56, h + 56);
  } else {
    ctx.fillStyle = topColor;
    ctx.fillRect(-28, -28, w + 56, h + 56);
  }
  ctx.restore();
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function hitRect(pt, rect) {
  if (!pt || !rect) return false;
  return pt.x >= rect.x && pt.x <= rect.x + rect.w && pt.y >= rect.y && pt.y <= rect.y + rect.h;
}

export function drawSprite(ctx, img, cx, cy, maxW, maxH, opts = {}) {
  if (!img || !img.complete || !(img.naturalWidth > 0)) return false;
  const {
    scaleX = 1, scaleY = 1, rot = 0, flipX = false, alpha = 1,
    anchorY = 0.5, shadow = false,
  } = opts;
  const ratio = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
  const dw = img.naturalWidth * ratio;
  const dh = img.naturalHeight * ratio;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  if (shadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, dh * (1 - anchorY) - 4, dw * 0.34 * Math.abs(scaleX), Math.max(6, dh * 0.08), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.rotate(rot);
  ctx.scale((flipX ? -1 : 1) * scaleX, scaleY);
  ctx.drawImage(img, -dw * 0.5, -dh * anchorY, dw, dh);
  ctx.restore();
  return true;
}

export function drawPillButton(ctx, rect, label, opts = {}) {
  const {
    bg = '#FFBE0B', bgBottom = '#F59E0B', text = '#1E1B4B',
    border = '#FFFFFF', fontSize = 22, pressed = false, icon = '',
    subLabel = '', radius = 28, shimmer = null,
  } = opts;
  const dy = pressed ? 4 : 0;
  ctx.save();
  if (!pressed) {
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    roundRectPath(ctx, rect.x, rect.y + 6, rect.w, rect.h, radius);
    ctx.fill();
  }
  // Layered opaque 3D toy-pill fill (zero CanvasGradient -> 100% immune to C2D-06 alpha bleed on iOS/Android!)
  ctx.fillStyle = bgBottom;
  roundRectPath(ctx, rect.x, rect.y + dy, rect.w, rect.h, radius);
  ctx.fill();

  const upperH = Math.max(Math.min(rect.h, radius * 1.15), rect.h - 5);
  ctx.fillStyle = bg;
  roundRectPath(ctx, rect.x, rect.y + dy, rect.w, upperH, radius);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.26)';
  roundRectPath(ctx, rect.x + 8, rect.y + dy + 4, Math.max(8, rect.w - 16), rect.h * 0.36, radius);
  ctx.fill();

  // Animated diagonal specular light-sweep (clamped strictly inside straight pill interior — zero ctx.clip()!)
  if (typeof shimmer === 'number' && rect.w > radius * 1.4) {
    const cycle = (shimmer * 0.62) % 1.45;
    if (cycle <= 1.0) {
      const innerL = rect.x + Math.min(20, radius * 0.72);
      const innerR = rect.x + rect.w - Math.min(20, radius * 0.72);
      const topY = rect.y + dy + 3;
      const botY = rect.y + dy + rect.h - 3;
      const sx = innerL - 10 + cycle * (innerR - innerL + 20);
      const x0Top = Math.max(innerL, Math.min(innerR, sx - 12));
      const x1Top = Math.max(innerL, Math.min(innerR, sx + 14));
      const x1Bot = Math.max(innerL, Math.min(innerR, sx + 2));
      const x0Bot = Math.max(innerL, Math.min(innerR, sx - 24));
      if (x1Top - x0Top > 1.5 || x1Bot - x0Bot > 1.5) {
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.beginPath();
        ctx.moveTo(x0Top, topY);
        ctx.lineTo(x1Top, topY);
        ctx.lineTo(x1Bot, botY);
        ctx.lineTo(x0Bot, botY);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 3;
    roundRectPath(ctx, rect.x, rect.y + dy, rect.w, rect.h, radius);
    ctx.stroke();
  }

  ctx.fillStyle = text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fullText = icon ? `${icon} ${label}` : label;
  const maxTextW = Math.max(40, rect.w - 20);
  ctx.font = `900 ${fontSize}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
  if (subLabel) {
    ctx.fillText(fullText, rect.x + rect.w / 2, rect.y + dy + rect.h * 0.39, maxTextW);
    ctx.font = `700 ${Math.max(11, fontSize - 7)}px "PingFang SC", system-ui, sans-serif`;
    ctx.globalAlpha = 0.85;
    ctx.fillText(subLabel, rect.x + rect.w / 2, rect.y + dy + rect.h * 0.72, maxTextW);
  } else {
    ctx.fillText(fullText, rect.x + rect.w / 2, rect.y + dy + rect.h * 0.52, maxTextW);
  }
  ctx.restore();
}

export function drawFeedFingerCue(ctx, x, y, t, label = '点我试玩') {
  ctx.save();
  const phase = (t * 1.45) % 1;
  const r1 = 14 + phase * 26;
  ctx.strokeStyle = `rgba(255, 212, 59, ${(1 - phase) * 0.85})`;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(x, y, r1, 0, Math.PI * 2);
  ctx.stroke();

  const phase2 = (t * 1.45 + 0.5) % 1;
  const r2 = 14 + phase2 * 26;
  ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - phase2) * 0.65})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r2, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 212, 59, 0.92)';
  ctx.beginPath();
  ctx.arc(x, y, 6.5, 0, Math.PI * 2);
  ctx.fill();

  const bob = Math.sin(t * 7.2) * 5;
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('👆', x + 5, y + 4 + bob);

  if (label) {
    drawBadge(ctx, x, y + 44 + bob * 0.5, label, {
      bg: 'rgba(15, 23, 42, 0.88)',
      color: '#FEF08A',
      border: '#FFD43B',
      fontSize: 12.5,
      padX: 11,
      h: 24,
    });
  }
  ctx.restore();
}

export function drawFeedTrialBar(ctx, cx, cy, taps, targetTaps = 3, opts = {}) {
  const {
    idleText = '👆 点画面直接试玩',
    progressPrefix = '⚡ 试玩爽感',
    doneText = '🔥 手感觉醒! 点下方进全屏爽玩',
    accent = '#FFD43B',
    maxWidth = 276,
  } = opts;
  const filled = Math.min(targetTaps, Math.max(0, taps));
  const done = filled >= targetTaps;
  const pips = Array.from({ length: targetTaps }, (_, i) => (i < filled ? '★' : '☆')).join('');
  const label = taps <= 0
    ? `${idleText}  ${pips}`
    : (done ? doneText : `${progressPrefix} ${pips} (${filled}/${targetTaps})`);
  return drawBadge(ctx, cx, cy, label, {
    bg: done ? 'rgba(180, 83, 9, 0.92)' : 'rgba(15, 23, 42, 0.84)',
    color: done ? '#FFFBEB' : accent,
    border: done ? '#FDE047' : 'rgba(255, 255, 255, 0.34)',
    fontSize: 13,
    padX: 13,
    h: 27,
    maxWidth,
  });
}

export function drawBadge(ctx, cx, cy, text, opts = {}) {
  const {
    bg = 'rgba(15,23,42,0.72)',
    color = '#FFFFFF',
    fontSize = 18,
    padX = 16,
    h = 36,
    border = 'rgba(255,255,255,0.25)',
    maxWidth = 0,
  } = opts;
  ctx.save();
  let effSize = fontSize;
  ctx.font = `800 ${effSize}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
  let tw = ctx.measureText(text).width;

  const xf = ctx.getTransform();
  const scaleA = xf.a || 1;
  const absScaleA = Math.abs(scaleA);
  const canvasLogicW = ctx.canvas ? ctx.canvas.width / absScaleA : 390;
  const limitW = maxWidth > 0 ? maxWidth : Math.max(120, canvasLogicW - 16);

  // Auto-shrink font size smoothly before clamping so long badges never overflow mobile boundaries!
  while (tw + padX * 2 > limitW && effSize > 11.5) {
    effSize -= 0.75;
    ctx.font = `800 ${effSize}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
    tw = ctx.measureText(text).width;
  }

  const bw = Math.min(limitW, tw + padX * 2);
  const devW = ctx.canvas ? ctx.canvas.width : 390 * absScaleA;
  const devCx = scaleA * cx + (xf.c || 0) * cy + (xf.e || 0);
  const devMin = absScaleA * (bw * 0.5 + 6);
  const devMax = Math.max(devMin, devW - devMin);
  const clampedDevCx = Math.max(devMin, Math.min(devMax, devCx));
  const clampedCx = (clampedDevCx - (xf.c || 0) * cy - (xf.e || 0)) / scaleA;

  ctx.fillStyle = bg;
  roundRectPath(ctx, clampedCx - bw / 2, cy - h / 2, bw, h, h / 2);
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, clampedCx, cy + 1, Math.max(32, bw - padX * 1.5));
  ctx.restore();
  return { x: clampedCx - bw / 2, y: cy - h / 2, w: bw, h };
}

export function drawSoundButton(ctx, x, y, muted) {
  const r = 22;
  ctx.save();
  ctx.fillStyle = 'rgba(15,23,42,0.55)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(muted ? '🔇' : '🔊', x, y + 1);
  ctx.restore();
  return { x: x - r - 6, y: y - r - 6, w: (r + 6) * 2, h: (r + 6) * 2 };
}

/**
 * Industry Game-Feel & Combat Juice Engine:
 * - Hitstop / Freeze-Frame (`hitStop(sec)`, `consumeDt(dt)`)
 * - Directional Spring Recoil + Camera Zoom Kick (`punch(amount, dx, dy, zoomKick)`)
 * - Razor Impact Cross-Slashes & Hit-Sparks (`slash(x, y, angle, len, color, width)`)
 * - Crisp Impact Screen Flash (`flash(color, alpha, dur)`)
 * - Waterfall Anti-Overlap Floating Callouts (`floatText`)
 */
export function createJuice() {
  const particles = [];
  const texts = [];
  const rings = [];
  const slashes = [];
  let shake = 0;
  let hitStopTimer = 0;
  let kickX = 0;
  let kickY = 0;
  let kickVx = 0;
  let kickVy = 0;
  let zoomKick = 0;
  let zoomVel = 0;
  let flashAlpha = 0;
  let flashMaxDur = 0.08;
  let flashTimer = 0;
  let flashColor = '#FFFFFF';

  function addShake(amount) {
    shake = Math.min(26, Math.max(shake, amount));
    if (amount >= 10) {
      zoomKick = Math.min(0.036, Math.max(zoomKick, amount * 0.0014));
    }
  }

  function hitStop(duration = 0.042) {
    hitStopTimer = Math.min(0.085, Math.max(hitStopTimer, duration));
  }

  function consumeDt(dt) {
    if (hitStopTimer > 0) {
      hitStopTimer = Math.max(0, hitStopTimer - dt);
      return dt * 0.06; // Near-freeze simulation frame while keeping micro-vibration!
    }
    return dt;
  }

  function punch(amount = 10, dirX = 0, dirY = 1, zoomAmt = 0.022) {
    const len = Math.hypot(dirX, dirY) || 1;
    kickX = Math.max(-18, Math.min(18, kickX + (dirX / len) * amount * 0.85));
    kickY = Math.max(-18, Math.min(18, kickY + (dirY / len) * amount * 0.85));
    shake = Math.min(24, Math.max(shake, amount * 0.65));
    zoomKick = Math.min(0.045, Math.max(zoomKick, zoomAmt));
  }

  function flash(color = '#FFFFFF', alpha = 0.25, dur = 0.09) {
    flashColor = color;
    flashAlpha = Math.min(0.55, Math.max(flashAlpha, alpha));
    flashMaxDur = Math.max(0.04, dur);
    flashTimer = flashMaxDur;
  }

  function slash(x, y, angle = 0, len = 88, color = '#FFFBEB', width = 7, cross = true) {
    if (slashes.length >= 20) slashes.shift();
    slashes.push({ x, y, angle, len, color, width, life: 0.16, maxLife: 0.16 });
    if (cross && slashes.length < 20) {
      slashes.push({
        x, y,
        angle: angle + Math.PI * 0.5,
        len: len * 0.62,
        color: '#FFD43B',
        width: width * 0.72,
        life: 0.14,
        maxLife: 0.14,
      });
    }
  }

  function burst(x, y, count = 16, colors = ['#FFD43B', '#FF6B6B', '#4CC9F0', '#FFFFFF'], speed = 260, size = 7) {
    const allowed = Math.min(count, Math.max(4, 118 - particles.length));
    for (let i = 0; i < allowed; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.88);
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 65,
        g: 540,
        r: size * (0.5 + Math.random() * 0.82),
        color: colors[i % colors.length],
        life: 0.42 + Math.random() * 0.44,
        maxLife: 0.86,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 11,
        shape: i % 5 === 0 ? 'star' : (Math.random() < 0.45 ? 'rect' : 'circle'),
      });
    }
  }

  function ring(x, y, maxR = 90, color = '#FFD43B') {
    if (rings.length >= 18) rings.shift();
    rings.push({ x, y, r: 10, maxR, color, life: 0.34, maxLife: 0.34 });
  }

  function floatText(x, y, text, color = '#FFF59D', size = 28) {
    const minGap = Math.max(26, size + 5);
    for (let i = texts.length - 1; i >= 0; i--) {
      const old = texts[i];
      if (Math.abs(old.x - x) < 250) {
        const dy = Math.abs(old.y - y);
        if (dy < minGap) {
          old.y -= (minGap - dy);
        }
      }
    }
    if (texts.length >= 12) texts.shift();
    texts.push({ x, y, vy: -95, text, color, size, life: 0.85, maxLife: 0.85, measuredW: -1 });
  }

  function update(dt) {
    shake = Math.max(0, shake - dt * 58);

    // Damped spring recovery for directional kick & camera zoom punch
    const kSpring = 240;
    const cDamp = 22;
    kickVx += (-kickX * kSpring - kickVx * cDamp) * dt;
    kickVy += (-kickY * kSpring - kickVy * cDamp) * dt;
    kickX += kickVx * dt;
    kickY += kickVy * dt;
    if (Math.abs(kickX) < 0.05 && Math.abs(kickVx) < 0.1) { kickX = 0; kickVx = 0; }
    if (Math.abs(kickY) < 0.05 && Math.abs(kickVy) < 0.1) { kickY = 0; kickVy = 0; }

    zoomVel += (-zoomKick * 220 - zoomVel * 20) * dt;
    zoomKick += zoomVel * dt;
    if (Math.abs(zoomKick) < 0.0005 && Math.abs(zoomVel) < 0.002) { zoomKick = 0; zoomVel = 0; }

    if (flashTimer > 0) {
      flashTimer = Math.max(0, flashTimer - dt);
    }

    for (let i = slashes.length - 1; i >= 0; i--) {
      slashes[i].life -= dt;
      if (slashes[i].life <= 0) {
        slashes[i] = slashes[slashes.length - 1];
        slashes.pop();
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles[i] = particles[particles.length - 1];
        particles.pop();
        continue;
      }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        rings[i] = rings[rings.length - 1];
        rings.pop();
        continue;
      }
      const p = 1 - r.life / r.maxLife;
      r.r = 10 + (r.maxR - 10) * (1 - (1 - p) * (1 - p));
    }
    const textDamp = Math.exp(-3.7 * dt);
    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i];
      t.life -= dt;
      if (t.life <= 0) { texts.splice(i, 1); continue; }
      t.y += t.vy * dt;
      t.vy *= textDamp;
    }
  }

  function applyShake(ctx, w = 0, h = 0) {
    if (Math.abs(zoomKick) > 0.001) {
      const cw = w > 0 ? w : (ctx.canvas ? ctx.canvas.width / (ctx.getTransform().a || 1) : 390);
      const ch = h > 0 ? h : (ctx.canvas ? ctx.canvas.height / (ctx.getTransform().d || 1) : 720);
      const sc = 1 + zoomKick;
      ctx.translate(cw * 0.5, ch * 0.5);
      ctx.scale(sc, sc);
      ctx.translate(-cw * 0.5, -ch * 0.5);
    }
    let ox = kickX;
    let oy = kickY;
    if (shake > 0.2) {
      const vib = hitStopTimer > 0 ? shake * 1.65 : shake * 1.35;
      ox += (Math.random() - 0.5) * vib;
      oy += (Math.random() - 0.5) * vib;
    }
    if (Math.abs(ox) > 0.05 || Math.abs(oy) > 0.05) {
      ctx.translate(ox, oy);
    }
  }

  function draw(ctx) {
    if (flashTimer > 0 && ctx.canvas) {
      const cw = ctx.canvas.width / (ctx.getTransform().a || 1);
      const ch = ctx.canvas.height / (ctx.getTransform().d || 1);
      ctx.save();
      ctx.globalAlpha = flashAlpha * (flashTimer / flashMaxDur);
      ctx.fillStyle = flashColor;
      ctx.fillRect(-30, -30, cw + 60, ch + 60);
      ctx.restore();
    }

    for (const r of rings) {
      const a = Math.max(0, r.life / r.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.88;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 4.5 * a + 1.2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Razor-sharp impact streaks / anime hit crosses
    for (let i = 0; i < slashes.length; i++) {
      const s = slashes[i];
      const a = Math.max(0, s.life / s.maxLife);
      const halfL = s.len * (0.55 + (1 - a) * 0.55) * 0.5;
      const halfW = s.width * a * 0.5;
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.25);
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(-halfL, 0);
      ctx.quadraticCurveTo(0, -halfW, halfL, 0);
      ctx.quadraticCurveTo(0, halfW, -halfL, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2, halfW * 0.85), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const p of particles) {
      const a = Math.max(0, Math.min(1, p.life / 0.35));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === 'rect') {
        ctx.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
      } else if (p.shape === 'star') {
        ctx.beginPath();
        ctx.moveTo(0, -p.r * 1.35);
        ctx.lineTo(p.r * 0.38, -p.r * 0.38);
        ctx.lineTo(p.r * 1.35, 0);
        ctx.lineTo(p.r * 0.38, p.r * 0.38);
        ctx.lineTo(0, p.r * 1.35);
        ctx.lineTo(-p.r * 0.38, p.r * 0.38);
        ctx.lineTo(-p.r * 1.35, 0);
        ctx.lineTo(-p.r * 0.38, -p.r * 0.38);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const cw = ctx.canvas ? ctx.canvas.width / (ctx.getTransform().a || 1) : 390;
    for (const t of texts) {
      const a = Math.max(0, Math.min(1, t.life / 0.35));
      const pop = 1 + Math.max(0, (t.life / t.maxLife - 0.72) * 1.75);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `900 ${t.size}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
      if (t.measuredW < 0) {
        t.measuredW = ctx.measureText(t.text).width;
      }
      const maxTextW = Math.max(120, cw - 24);
      const effW = Math.min(maxTextW, t.measuredW);
      const halfW = (effW * pop) * 0.5 + 10;
      const drawX = cw > halfW * 2 ? Math.max(halfW, Math.min(cw - halfW, t.x)) : cw * 0.5;
      ctx.translate(drawX, t.y);
      ctx.scale(pop, pop);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(15,23,42,0.88)';
      ctx.strokeText(t.text, 0, 0, maxTextW);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, 0, 0, maxTextW);
      ctx.restore();
    }
  }

  function clear() {
    particles.length = 0;
    texts.length = 0;
    rings.length = 0;
    slashes.length = 0;
    shake = 0;
    hitStopTimer = 0;
    kickX = 0;
    kickY = 0;
    kickVx = 0;
    kickVy = 0;
    zoomKick = 0;
    zoomVel = 0;
    flashTimer = 0;
  }

  return {
    addShake,
    hitStop,
    consumeDt,
    punch,
    flash,
    slash,
    burst,
    ring,
    floatText,
    update,
    applyShake,
    draw,
    clear,
    get inHitStop() { return hitStopTimer > 0; },
  };
}

function wrapChineseLines(ctx, text, maxWidth, maxLines = 2) {
  if (!text) return [];
  if (ctx.measureText(text).width <= maxWidth) return [text];

  // Prefer breaking cleanly around Chinese punctuation / separator dots when near midpoint
  const mid = Math.floor(text.length * 0.5);
  let bestSplit = -1;
  let bestDist = 999;
  for (let i = 3; i < text.length - 3; i++) {
    const ch = text[i];
    if (ch === '·' || ch === '，' || ch === '！' || ch === '!' || ch === ' ' || ch === '、') {
      const left = text.slice(0, ch === ' ' || ch === '·' ? i : i + 1).trim();
      const right = text.slice(i + 1).trim();
      if (ctx.measureText(left).width <= maxWidth && ctx.measureText(right).width <= maxWidth) {
        const d = Math.abs(i - mid);
        if (d < bestDist) {
          bestDist = d;
          bestSplit = i;
        }
      }
    }
  }
  if (bestSplit > 0) {
    const ch = text[bestSplit];
    const left = text.slice(0, ch === ' ' || ch === '·' ? bestSplit : bestSplit + 1).trim();
    const right = text.slice(bestSplit + 1).trim();
    return [left, right];
  }

  const lines = [];
  let cur = '';
  for (let i = 0; i < text.length; i++) {
    const next = cur + text[i];
    if (ctx.measureText(next).width > maxWidth && cur.length > 0) {
      lines.push(cur);
      cur = text[i];
      if (lines.length >= maxLines - 1) {
        lines.push(text.slice(i));
        return lines;
      }
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, maxLines);
}

export function drawResultCard(ctx, w, h, cfg) {
  const {
    title = '本局战报',
    scoreText = '',
    badge = '',
    subtitle = '',
    img = null,
    accent = '#FFD43B',
    btnLabel = '再来一局',
    extraBtnLabel = '',
  } = cfg;
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 28, 0.78)';
  ctx.fillRect(0, 0, w, h);

  const cw = Math.min(w - 32, 348);
  const ch = Math.min(h - 84, extraBtnLabel ? 496 : 450);
  const cx = (w - cw) / 2;
  const cy = (h - ch) / 2;

  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, cx, cy, cw, ch, 28);
  ctx.fill();
  ctx.fillStyle = '#1E293B';
  roundRectPath(ctx, cx + 4, cy + 4, cw - 8, Math.round(ch * 0.56), 24);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  roundRectPath(ctx, cx, cy, cw, ch, 28);
  ctx.stroke();

  // Top banner (strictly fitted within card top)
  const bannerW = cw - 44;
  ctx.fillStyle = accent;
  roundRectPath(ctx, cx + 22, cy - 20, bannerW, 42, 21);
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.font = '900 19px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w / 2, cy + 1, bannerW - 22);

  if (img) {
    drawSprite(ctx, img, w / 2, cy + 114, 166, 156, { shadow: true });
  }

  if (scoreText) {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 40px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.fillText(scoreText, w / 2, cy + 226, cw - 32);
  }
  if (badge) {
    drawBadge(ctx, w / 2, cy + 276, badge, {
      bg: 'rgba(255,212,59,0.18)',
      color: accent,
      border: accent,
      fontSize: 16.5,
      padX: 14,
      h: 34,
      maxWidth: cw - 24,
    });
  }
  if (subtitle) {
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '700 14px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    const maxSubW = cw - 34;
    const lines = wrapChineseLines(ctx, subtitle, maxSubW, 2);
    if (lines.length === 1) {
      ctx.fillText(lines[0], w / 2, cy + 324, maxSubW);
    } else {
      ctx.fillText(lines[0], w / 2, cy + 315, maxSubW);
      ctx.fillText(lines[1], w / 2, cy + 336, maxSubW);
    }
  }

  const btnW = Math.min(cw - 44, 248);
  const btnRect = { x: w / 2 - btnW / 2, y: cy + ch - (extraBtnLabel ? 124 : 74), w: btnW, h: 54 };
  drawPillButton(ctx, btnRect, btnLabel, { bg: accent, bgBottom: '#F59E0B', text: '#111827', fontSize: 21 });

  let extraRect = null;
  if (extraBtnLabel) {
    extraRect = { x: w / 2 - btnW / 2, y: cy + ch - 60, w: btnW, h: 44 };
    drawPillButton(ctx, extraRect, extraBtnLabel, { bg: '#334155', bgBottom: '#1E293B', text: '#F8FAFC', border: 'rgba(255,255,255,0.35)', fontSize: 16 });
  }

  ctx.restore();
  return { btnRect, extraRect };
}

/**
 * Compliant Douyin Xiaozhan Feed scene factory (single-tap only, >=88px buttons,
 * centered inside safe area, enters detail scene via dy.enterDetail()).
 */
export function createStandardFeed({ title, tagline, cta = '点击开玩', bgTop = '#1e1b4b', bgBottom = '#312e81', accent = '#FFD43B', getHeroImg, getSubImg, audio }) {
  return (progress, bridge) => {
    const juice = createJuice();
    let t = 0;
    let bounce = 0;
    let ctaRect = { x: 0, y: 0, w: 220, h: 64 };
    let taps = 0;

    return {
      playable() { return true; },
      layout(w, h) {
        const safeW = bridge.getSymSafeWidth(h * 0.74, 24);
        const bw = Math.min(256, Math.max(160, safeW - 20));
        ctaRect = { x: w / 2 - bw / 2, y: h * 0.72, w: bw, h: 62 };
      },
      update(dt) {
        t += dt;
        bounce = Math.max(0, bounce - dt * 4);
        juice.update(dt);
      },
      pointer(type, pt) {
        if (type !== 'pointerdown') return;
        audio?.unlock?.();
        if (hitRect(pt, ctaRect)) {
          audio?.play?.('win', 0.65);
          bridge.enterDetail();
          return;
        }
        taps++;
        progress.feedTaps = taps;
        bounce = 1;
        audio?.play?.('pop', 0.75, 1.0);
        juice.punch(6, 0, 1, 0.015);
        juice.slash(pt.x, pt.y, 0.4, 58, accent, 5);
        juice.burst(pt.x, pt.y, 14, [accent, '#FFFFFF', '#FF7EB6', '#4CC9F0']);
        juice.ring(pt.x, pt.y, 70, accent);
        juice.floatText(pt.x, pt.y - 24, 'Q弹!', accent, 24);
      },
      draw(ctx, w, h) {
        drawCachedBg(ctx, w, h, bgTop, bgBottom);

        ctx.save();
        for (let i = 0; i < 16; i++) {
          const sx = ((i * 73.1 + t * 8) % (w + 40)) - 20;
          const sy = ((i * 119.7 + Math.sin(t + i) * 20) % h);
          ctx.fillStyle = 'rgba(255,255,255,0.14)';
          ctx.beginPath();
          ctx.arc(sx, sy, 2 + (i % 4), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        const safe = bridge.getSafeRect();
        ctx.save();
        juice.applyShake(ctx, w, h);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '900 30px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
        ctx.lineWidth = 7;
        ctx.strokeStyle = 'rgba(15,23,42,0.75)';
        ctx.strokeText(title, w / 2, safe.top + 38, w - 32);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(title, w / 2, safe.top + 38, w - 32);

        drawBadge(ctx, w / 2, safe.top + 82, tagline, {
          bg: 'rgba(0,0,0,0.38)',
          color: accent,
          fontSize: 15.5,
          h: 32,
          maxWidth: w - 28,
        });

        const squash = bounce > 0 ? Math.sin(bounce * Math.PI) * 0.22 : 0;
        const bobY = Math.sin(t * 3.2) * 10;
        const heroImg = getHeroImg?.(taps);
        drawSprite(ctx, heroImg, w / 2, h * 0.48 + bobY, 228, 228, {
          scaleX: 1 + squash,
          scaleY: 1 - squash * 0.85,
          shadow: true,
        });

        if (getSubImg) {
          const sx = Math.min(w - 58, w / 2 + 104);
          const sy = h * 0.36 + Math.cos(t * 2.6) * 7;
          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
          ctx.beginPath();
          ctx.arc(sx, sy, 42, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = accent;
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.restore();
          drawSprite(ctx, getSubImg(), sx, sy, 74, 74, { rot: Math.sin(t * 3) * 0.22 });
        }

        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        ctx.font = '700 14.5px "PingFang SC", system-ui, sans-serif';
        ctx.fillText('点一下蛋仔试试 · 点按钮进完整版', w / 2, ctaRect.y - 22, w - 32);

        const pulse = 1 + Math.sin(t * 5) * 0.03;
        ctx.translate(w / 2, ctaRect.y + ctaRect.h / 2);
        ctx.scale(pulse, pulse);
        ctx.translate(-w / 2, -(ctaRect.y + ctaRect.h / 2));
        drawPillButton(ctx, ctaRect, cta, { bg: accent, bgBottom: '#F59E0B', text: '#111827', fontSize: 22 });
        ctx.restore();

        juice.draw(ctx);
      },
      cancel() {},
    };
  };
}

const DEFAULT_ENDLESS_TITLES = [
  '🌱 萌新破壳蛋',
  '⚡ 派对连击王',
  '🔥 黄金暴走蛋',
  '💎 钻石无双神',
  '👑 巅峰蛋仔皇',
  '🌌 传说破界尊',
];

/**
 * Infinite Zeigarnik Milestone & Session-Best Tracker ("去掉尽头 · 永远差一点点就突破下一阶").
 * Dynamically scales targets forever with zero upper cap.
 */
export function createEndlessGoal(progress, gameKey = 'default', baseStep = 200, titles = DEFAULT_ENDLESS_TITLES, unit = '分') {
  const store = progress._endlessBest || (progress._endlessBest = Object.create(null));
  if (typeof store[gameKey] !== 'number') store[gameKey] = 0;

  let tier = 0;
  let prevTarget = 0;
  let nextTarget = Math.max(10, baseStep);
  let brokeBestThisRun = false;

  function computeThreshold(idx) {
    // Smoothly accelerating infinite ladder: 1x, 2.3x, 4.0x, 6.2x, 9.0x...
    return Math.round(baseStep * (idx + 1) * (1 + idx * 0.32));
  }

  function reset() {
    tier = 0;
    prevTarget = 0;
    nextTarget = computeThreshold(0);
    brokeBestThisRun = false;
  }

  function updateScore(score) {
    let leveledUp = false;
    let unlockedTitle = '';
    while (score >= nextTarget) {
      leveledUp = true;
      unlockedTitle = getTierTitle(tier);
      prevTarget = nextTarget;
      tier++;
      nextTarget = computeThreshold(tier);
    }
    let justBrokeBest = false;
    if (score > store[gameKey]) {
      if (store[gameKey] > 0 && !brokeBestThisRun) {
        justBrokeBest = true;
        brokeBestThisRun = true;
      }
      store[gameKey] = score;
    }
    return { leveledUp, tier, unlockedTitle, nextTarget, justBrokeBest, best: store[gameKey] };
  }

  function getTierTitle(idx = tier) {
    if (idx < titles.length) return titles[idx];
    const star = idx - titles.length + 2;
    return `${titles[titles.length - 1]}★${star}`;
  }

  function getSnapshot(score) {
    const best = store[gameKey] || 0;
    const chaseBest = best > score && best < nextTarget && (best - score) <= (nextTarget - prevTarget) * 0.85;
    const goalVal = chaseBest ? best : nextTarget;
    const span = Math.max(1, goalVal - prevTarget);
    const ratio = Math.max(0.06, Math.min(1, (score - prevTarget) / span));
    const remain = Math.max(1, Math.ceil(goalVal - score));
    const nextTitle = getTierTitle(tier);
    const label = chaseBest
      ? `🔥 差 ${remain}${unit} 破最高纪录!`
      : `🎯 差 ${remain}${unit} 晋升${nextTitle}`;
    return { ratio, remain, goalVal, label, tier, currentRank: tier > 0 ? getTierTitle(tier - 1) : '初入赛场', nextTitle, best };
  }

  return { reset, updateScore, getSnapshot, get best() { return store[gameKey] || 0; } };
}

/**
 * Compact zero-gradient (C2D-06-safe) Zeigarnik progress bar showing how close the player is to the next breakthrough.
 */
export function drawZeigarnikBar(ctx, cx, cy, goal, score, opts = {}) {
  const {
    w = 228,
    h = 21,
    fill = '#FACC15',
    fillHot = '#FB7185',
    bg = 'rgba(15, 23, 42, 0.82)',
    textColor = '#FFFBEB',
  } = opts;
  const snap = goal.getSnapshot(score);
  const x = cx - w * 0.5;
  const y = cy - h * 0.5;
  const hot = snap.ratio >= 0.78;
  ctx.save();
  ctx.fillStyle = bg;
  roundRectPath(ctx, x, y, w, h, h * 0.5);
  ctx.fill();

  const innerPad = 2.5;
  const maxInnerW = Math.max(10, w - innerPad * 2);
  const barW = Math.max(h - innerPad * 2, maxInnerW * snap.ratio);
  ctx.fillStyle = hot ? fillHot : fill;
  roundRectPath(ctx, x + innerPad, y + innerPad, barW, h - innerPad * 2, (h - innerPad * 2) * 0.5);
  ctx.fill();

  // Dark translucent scrim behind text for crisp readability on bright yellow fill
  ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
  roundRectPath(ctx, x + 3, y + 3, w - 6, h - 6, (h - 6) * 0.5);
  ctx.fill();

  ctx.strokeStyle = hot ? '#FDE047' : 'rgba(255,255,255,0.32)';
  ctx.lineWidth = hot ? 2 : 1.5;
  roundRectPath(ctx, x, y, w, h, h * 0.5);
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.font = '800 11.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(snap.label, cx, cy + 0.5, w - 16);
  ctx.restore();
  return snap;
}

/**
 * Compact voluntary cash-out / report chip for endless non-stop modes.
 * Returns a generous >= 44px height touch hitbox centered on (cx, cy).
 */
export function drawCashOutChip(ctx, cx, cy, label = '🏆结算', opts = {}) {
  const {
    w = 76,
    h = 28,
    bg = '#334155',
    bgBottom = '#1E293B',
    border = '#FDE047',
    text = '#FEF08A',
  } = opts;
  const rx = cx - w * 0.5;
  const ry = cy - h * 0.5;
  ctx.save();
  ctx.fillStyle = bgBottom;
  roundRectPath(ctx, rx, ry, w, h, h * 0.5);
  ctx.fill();
  ctx.fillStyle = bg;
  roundRectPath(ctx, rx, ry, w, h - 3, h * 0.5);
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.8;
  roundRectPath(ctx, rx, ry, w, h, h * 0.5);
  ctx.stroke();
  ctx.fillStyle = text;
  ctx.font = '800 12.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + 0.5, w - 10);
  ctx.restore();
  return { x: cx - Math.max(46, w * 0.5 + 6), y: cy - 22, w: Math.max(92, w + 12), h: 44 };
}
