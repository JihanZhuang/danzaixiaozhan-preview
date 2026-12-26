/**
 * Canvas 2D UI, Game-Feel (Hitstop / Recoil / Camera Punch / Slash Sparks), & Result Card helpers.
 * Everything renders onto the single <canvas> (no HTML DOM overlays inside games).
 */
const _bgCanvasCache = new Map();
const _ctxLogicalSize = new WeakMap();

export function setCtxLogicalSize(ctx, w, h) {
  if (ctx && typeof ctx === 'object') {
    _ctxLogicalSize.set(ctx, { w, h });
  }
}

export function getCtxLogicalSize(ctx) {
  const s = ctx && _ctxLogicalSize.get(ctx);
  return s || { w: 390, h: 780 };
}

/**
 * Offscreen-baked vertical background painter (immune to Douyin Native 2D C2D-06
 * gradient-alpha-bleed AND Android cross-frame CanvasGradient caching issues).
 * Extends 28px beyond viewport edges so camera shake never exposes border seams.
 */
export function drawCachedBg(ctx, w, h, topColor = '#0F172A', bottomColor = '#1E1B4B', midColor = null) {
  if (w > 0 && h > 0) setCtxLogicalSize(ctx, w, h);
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

const _fitTextCache = new Map();

function getCachedFittedFont(ctx, str, maxWidth, fontSize, weight, family, minSize) {
  const mwKey = maxWidth > 0 ? Math.round(maxWidth) : 0;
  // Digit-normalize cache key: '8' is the widest tabular numeral, giving 100% cache hits & zero badge jitter on live counters!
  const shape = str.replace(/[0-9]/g, '8');
  const key = `${shape}|${mwKey}|${fontSize}|${weight}|${minSize}|${family.charCodeAt(1) || 0}`;
  let hit = _fitTextCache.get(key);
  if (hit) {
    ctx.font = hit.font;
    return hit;
  }
  let sz = fontSize;
  let font = `${weight} ${sz}px ${family}`;
  ctx.font = font;
  let tw = ctx.measureText(shape).width;
  if (maxWidth > 0 && tw > maxWidth) {
    // Jump near target ratio first to minimize measureText iterations!
    const est = Math.max(minSize, Math.floor((sz * (maxWidth / Math.max(1, tw))) * 2) / 2);
    if (est < sz - 1.5) {
      sz = est;
      font = `${weight} ${sz}px ${family}`;
      ctx.font = font;
      tw = ctx.measureText(shape).width;
    }
    while (tw > maxWidth && sz > minSize) {
      sz = Math.max(minSize, sz - (sz > 22 ? 1.5 : 0.75));
      font = `${weight} ${sz}px ${family}`;
      ctx.font = font;
      tw = ctx.measureText(shape).width;
    }
  }
  hit = { sz, tw, font };
  if (_fitTextCache.size >= 600) {
    const oldest = _fitTextCache.keys().next().value;
    _fitTextCache.delete(oldest);
  }
  _fitTextCache.set(key, hit);
  return hit;
}

export function fillFittedText(ctx, text, x, y, maxWidth = 0, fontSize = 16, opts = {}) {
  const str = text == null ? '' : String(text);
  if (!str) return 0;
  const {
    weight = 800,
    family = '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
    align = 'center',
    baseline = 'middle',
    minSize = 9.5,
    color = null,
    strokeColor = null,
    strokeWidth = 0,
  } = opts;
  const { tw } = getCachedFittedFont(ctx, str, maxWidth, fontSize, weight, family, minSize);
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if (strokeColor && strokeWidth > 0) {
    ctx.lineWidth = strokeWidth;
    ctx.strokeStyle = strokeColor;
    ctx.strokeText(str, x, y);
  }
  if (color) ctx.fillStyle = color;
  // Strictly 3-argument fillText so iOS/Android Native 2D never shifts centered text on 4th-arg maxWidth
  ctx.fillText(str, x, y);
  return tw;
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
    roundRectPath(ctx, rect.x, rect.y + dy + 5, rect.w, rect.h, radius);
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

  ctx.fillStyle = 'rgba(255,255,255,0.24)';
  roundRectPath(ctx, rect.x + 8, rect.y + dy + 4, Math.max(8, rect.w - 16), rect.h * 0.35, radius);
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
        ctx.fillStyle = 'rgba(255,255,255,0.32)';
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
    ctx.lineWidth = 2.8;
    roundRectPath(ctx, rect.x, rect.y + dy, rect.w, rect.h, radius);
    ctx.stroke();
  }

  const fullText = icon ? `${icon} ${label}` : label;
  const maxTextW = Math.max(36, rect.w - 22);
  const midX = rect.x + rect.w * 0.5;
  if (subLabel) {
    fillFittedText(ctx, fullText, midX, rect.y + dy + rect.h * 0.38, maxTextW, fontSize, {
      weight: 900,
      color: text,
      minSize: 11,
    });
    ctx.globalAlpha = 0.86;
    fillFittedText(ctx, subLabel, midX, rect.y + dy + rect.h * 0.72, maxTextW, Math.max(10.5, fontSize - 6.5), {
      weight: 700,
      color: text,
      minSize: 9.5,
    });
  } else {
    fillFittedText(ctx, fullText, midX, rect.y + dy + rect.h * 0.51, maxTextW, fontSize, {
      weight: 900,
      color: text,
      minSize: 11,
    });
  }
  ctx.restore();
}

export function drawFeedFingerCue(ctx, x, y, t, label = '点我试玩', opts = {}) {
  const {
    light = false,
    ringColor = light ? '236, 72, 153' : '255, 212, 59',
    badgeBg = light ? 'rgba(255, 255, 255, 0.96)' : 'rgba(15, 23, 42, 0.88)',
    badgeColor = light ? '#9D174D' : '#FEF08A',
    badgeBorder = light ? '#F472B6' : '#FFD43B',
  } = opts;
  ctx.save();
  const phase = (t * 1.45) % 1;
  const r1 = 14 + phase * 26;
  ctx.strokeStyle = `rgba(${ringColor}, ${(1 - phase) * 0.88})`;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(x, y, r1, 0, Math.PI * 2);
  ctx.stroke();

  const phase2 = (t * 1.45 + 0.5) % 1;
  const r2 = 14 + phase2 * 26;
  ctx.strokeStyle = light ? `rgba(244, 114, 182, ${(1 - phase2) * 0.55})` : `rgba(255, 255, 255, ${(1 - phase2) * 0.65})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r2, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = light ? 'rgba(236, 72, 153, 0.92)' : 'rgba(255, 212, 59, 0.92)';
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
      bg: badgeBg,
      color: badgeColor,
      border: badgeBorder,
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
    light = false,
    bg = null,
    doneBg = null,
    border = null,
    textColor = null,
  } = opts;
  const filled = Math.min(targetTaps, Math.max(0, taps));
  const done = filled >= targetTaps;
  const pips = Array.from({ length: targetTaps }, (_, i) => (i < filled ? '★' : '☆')).join('');
  const label = taps <= 0
    ? `${idleText}  ${pips}`
    : (done ? doneText : `${progressPrefix} ${pips} (${filled}/${targetTaps})`);
  const resolvedBg = done
    ? (doneBg || (light ? 'rgba(217, 119, 6, 0.94)' : 'rgba(180, 83, 9, 0.92)'))
    : (bg || (light ? 'rgba(255, 255, 255, 0.92)' : 'rgba(15, 23, 42, 0.84)'));
  const resolvedColor = done ? '#FFFBEB' : (textColor || (light ? '#78350F' : accent));
  const resolvedBorder = done ? '#FDE047' : (border || (light ? '#F59E0B' : 'rgba(255, 255, 255, 0.34)'));
  return drawBadge(ctx, cx, cy, label, {
    bg: resolvedBg,
    color: resolvedColor,
    border: resolvedBorder,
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
    noClamp = false,
  } = opts;
  const str = text == null ? '' : String(text);
  ctx.save();
  const canvasLogicW = getCtxLogicalSize(ctx).w;
  const limitW = maxWidth > 0 ? maxWidth : Math.max(120, canvasLogicW - 16);
  const innerLimit = Math.max(24, limitW - padX * 2);

  const { sz: effSize, tw } = getCachedFittedFont(
    ctx,
    str,
    innerLimit,
    fontSize,
    800,
    '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
    9.5,
  );

  const bw = Math.min(limitW, Math.max(h, tw + padX * 2));
  let clampedCx = cx;
  if (!noClamp && canvasLogicW > bw + 12) {
    const minCx = bw * 0.5 + 6;
    const maxCx = canvasLogicW - bw * 0.5 - 6;
    clampedCx = Math.max(minCx, Math.min(maxCx, cx));
  }

  ctx.fillStyle = bg;
  roundRectPath(ctx, clampedCx - bw * 0.5, cy - h * 0.5, bw, h, h * 0.5);
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  fillFittedText(ctx, str, clampedCx, cy + 0.5, Math.max(24, bw - padX * 1.6), effSize, {
    weight: 800,
    color,
    minSize: 9,
  });
  ctx.restore();
  return { x: clampedCx - bw * 0.5, y: cy - h * 0.5, w: bw, h };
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
    if (slashes.length >= 10) slashes.shift();
    slashes.push({ x, y, angle, len, color, width, life: 0.16, maxLife: 0.16 });
    if (cross && slashes.length < 10) {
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
    const allowed = Math.min(count, Math.max(0, 48 - particles.length));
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
        life: 0.36 + Math.random() * 0.34,
        maxLife: 0.70,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 11,
        shape: i % 5 === 0 ? 'star' : (i % 2 === 0 ? 'rect' : 'circle'),
      });
    }
  }

  function ring(x, y, maxR = 90, color = '#FFD43B') {
    if (rings.length >= 10) rings.shift();
    rings.push({ x, y, r: 10, maxR, color, life: 0.30, maxLife: 0.30 });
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
    if (texts.length >= 8) texts.shift();
    texts.push({ x, y, vy: -95, text, color, size, life: 0.80, maxLife: 0.80, measuredW: -1 });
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
    if (w > 0 && h > 0) setCtxLogicalSize(ctx, w, h);
    if (Math.abs(zoomKick) > 0.001) {
      const sz = getCtxLogicalSize(ctx);
      const cw = w > 0 ? w : sz.w;
      const ch = h > 0 ? h : sz.h;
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
    const sz = getCtxLogicalSize(ctx);
    if (flashTimer > 0) {
      ctx.save();
      ctx.globalAlpha = flashAlpha * (flashTimer / flashMaxDur);
      ctx.fillStyle = flashColor;
      ctx.fillRect(-30, -30, sz.w + 60, sz.h + 60);
      ctx.restore();
    }

    if (rings.length > 0) {
      ctx.save();
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        const a = Math.max(0, r.life / r.maxLife);
        ctx.globalAlpha = a * 0.88;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 4.5 * a + 1.2;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
      }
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

    // Batched zero-save/restore particle renderer (eliminates up to 118 save/restore calls per frame!)
    if (particles.length > 0) {
      ctx.save();
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const a = Math.max(0, Math.min(1, p.life / 0.32));
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        const r = p.r;
        if (p.shape === 'rect') {
          ctx.fillRect(p.x - r, p.y - r * 0.65, r * 2, r * 1.3);
        } else if (p.shape === 'star') {
          const d = r * 1.25;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - d);
          ctx.lineTo(p.x + d * 0.42, p.y);
          ctx.lineTo(p.x, p.y + d);
          ctx.lineTo(p.x - d * 0.42, p.y);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    const cw = sz.w;
    for (let i = 0; i < texts.length; i++) {
      const t = texts[i];
      const a = Math.max(0, Math.min(1, t.life / 0.35));
      const pop = 1 + Math.max(0, (t.life / t.maxLife - 0.72) * 1.75);
      const maxTextW = Math.max(120, cw - 24);
      if (t.measuredW < 0) {
        t.measuredW = getCachedFittedFont(
          ctx,
          t.text,
          maxTextW,
          t.size,
          900,
          '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
          11,
        ).tw;
      }
      const effW = Math.min(maxTextW, t.measuredW);
      const halfW = (effW * pop) * 0.5 + 10;
      const drawX = cw > halfW * 2 ? Math.max(halfW, Math.min(cw - halfW, t.x)) : cw * 0.5;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(drawX, t.y);
      ctx.scale(pop, pop);
      fillFittedText(ctx, t.text, 0, 0, maxTextW, t.size, {
        weight: 900,
        color: t.color,
        strokeColor: 'rgba(15,23,42,0.88)',
        strokeWidth: 5.5,
        minSize: 11,
      });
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

function wrapChineseLines(ctx, text, maxWidth, maxLines = 3) {
  const str = text == null ? '' : String(text).trim();
  if (!str) return [];
  if (ctx.measureText(str).width <= maxWidth) return [str];

  // Prefer clean 2-line split around Chinese separator dots / punctuation near midpoint when both halves fit
  const mid = Math.floor(str.length * 0.5);
  let bestSplit = -1;
  let bestDist = 999;
  for (let i = 3; i < str.length - 3; i++) {
    const ch = str[i];
    if (ch === '·' || ch === '，' || ch === '！' || ch === '!' || ch === ' ' || ch === '、') {
      const left = str.slice(0, ch === ' ' || ch === '·' ? i : i + 1).trim();
      const right = str.slice(i + 1).trim();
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
    const ch = str[bestSplit];
    const left = str.slice(0, ch === ' ' || ch === '·' ? bestSplit : bestSplit + 1).trim();
    const right = str.slice(bestSplit + 1).trim();
    return [left, right];
  }

  const lines = [];
  let cur = '';
  for (let i = 0; i < str.length; i++) {
    const next = cur + str[i];
    if (ctx.measureText(next).width > maxWidth && cur.length > 0) {
      lines.push(cur.trim());
      cur = str[i] === '·' || str[i] === ' ' ? '' : str[i];
      if (lines.length >= maxLines) {
        return lines;
      }
    } else {
      cur = next;
    }
  }
  if (cur.trim() && lines.length < maxLines) {
    lines.push(cur.trim());
  }
  return lines;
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
    thirdBtnLabel = '',
    theme = 'dark',
  } = cfg;
  const isLight = theme === 'light';

  ctx.save();
  ctx.globalAlpha = 1;
  ctx.fillStyle = isLight ? 'rgba(48, 22, 42, 0.48)' : 'rgba(8, 12, 26, 0.82)';
  ctx.fillRect(0, 0, w, h);

  // Reserve safe clearance below Douyin top bar & above bottom home indicator
  const topSafe = Math.max(72, Math.round(h * 0.115));
  const botSafe = Math.max(28, Math.round(h * 0.045));
  const availH = Math.max(300, h - topSafe - botSafe);

  const cw = Math.min(w - 32, 344);
  const midX = Math.round(w * 0.5);
  const cx = Math.round(midX - cw * 0.5);
  const hasImg = Boolean(img && img.complete && img.naturalWidth > 0);

  // Pre-wrap subtitle at base 13.5px font to know exact line count
  const maxSubW = cw - 36;
  ctx.font = '700 13.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
  const subLines = subtitle ? wrapChineseLines(ctx, subtitle, maxSubW, 3) : [];

  // Calculate base unscaled vertical budget so we can scale compactly on shorter phone screens
  const baseTitleH = 38;
  const baseImgH = hasImg ? 116 : 0;
  const baseScoreH = scoreText ? 44 : 0;
  const baseBadgeH = badge ? 34 : 0;
  const baseSubH = subLines.length > 0 ? subLines.length * 21 : 0;
  const baseBtn1H = 52;
  const baseBtn2H = extraBtnLabel ? 44 : 0;
  const baseBtn3H = thirdBtnLabel ? 40 : 0;

  const gaps = 16 // top pad
    + 12 // after title
    + (hasImg ? 12 : 0)
    + (scoreText ? 10 : 0)
    + (badge ? 12 : 0)
    + (subLines.length > 0 ? 16 : 8)
    + (extraBtnLabel ? 10 : 0)
    + (thirdBtnLabel ? 8 : 0)
    + 18; // bottom pad

  const rawTotalH = baseTitleH + baseImgH + baseScoreH + baseBadgeH + baseSubH + baseBtn1H + baseBtn2H + baseBtn3H + gaps;
  const k = Math.max(0.74, Math.min(1.0, availH / Math.max(1, rawTotalH)));

  const padTop = Math.round(16 * k);
  const titleH = Math.round(baseTitleH * k);
  const imgH = Math.round(baseImgH * k);
  const scoreH = Math.round(baseScoreH * k);
  const badgeH = Math.round(baseBadgeH * k);
  const lineH = Math.round(21 * k);
  const btn1H = Math.max(44, Math.round(baseBtn1H * k));
  const btn2H = extraBtnLabel ? Math.max(38, Math.round(baseBtn2H * k)) : 0;
  const btn3H = thirdBtnLabel ? Math.max(36, Math.round(baseBtn3H * k)) : 0;

  const gapAfterTitle = Math.round(12 * k);
  const gapAfterImg = hasImg ? Math.round(12 * k) : 0;
  const gapAfterScore = scoreText ? Math.round(10 * k) : 0;
  const gapAfterBadge = badge ? Math.round(12 * k) : 0;
  const gapAfterSub = subLines.length > 0 ? Math.round(15 * k) : Math.round(8 * k);
  const gapBtn2 = extraBtnLabel ? Math.round(10 * k) : 0;
  const gapBtn3 = thirdBtnLabel ? Math.round(8 * k) : 0;
  const padBot = Math.round(18 * k);

  const ch = padTop + titleH + gapAfterTitle
    + imgH + gapAfterImg
    + scoreH + gapAfterScore
    + badgeH + gapAfterBadge
    + subLines.length * lineH + gapAfterSub
    + btn1H + gapBtn2 + btn2H + gapBtn3 + btn3H + padBot;

  const cy = Math.round(topSafe + Math.max(0, (availH - ch) * 0.5));

  // Card outer frame & upper accent panel
  ctx.fillStyle = isLight ? '#FFFFFF' : '#0F172A';
  roundRectPath(ctx, cx, cy, cw, ch, 26);
  ctx.fill();

  const upperPanelH = Math.min(ch - 12, padTop + titleH + gapAfterTitle + imgH + Math.round(scoreH * 0.6));
  ctx.fillStyle = isLight ? '#FFF5F8' : '#19243B';
  roundRectPath(ctx, cx + 4, cy + 4, cw - 8, Math.max(56, upperPanelH), 22);
  ctx.fill();

  ctx.strokeStyle = accent;
  ctx.lineWidth = 3.5;
  roundRectPath(ctx, cx, cy, cw, ch, 26);
  ctx.stroke();

  let curY = cy + padTop;

  // 1. Enclosed Header Title Banner (never protrudes outside card top!)
  const bannerW = cw - 36;
  ctx.fillStyle = accent;
  roundRectPath(ctx, Math.round(midX - bannerW * 0.5), curY, bannerW, titleH, titleH * 0.5);
  ctx.fill();
  fillFittedText(ctx, title, midX, curY + titleH * 0.5 + 0.5, bannerW - 24, Math.round(18 * k), {
    weight: 900,
    color: isLight ? '#FFFFFF' : '#111827',
    minSize: 12,
  });
  curY += titleH + gapAfterTitle;

  // 2. Hero Sprite
  if (hasImg) {
    drawSprite(ctx, img, midX, curY + imgH * 0.5, Math.round(136 * k), imgH, { shadow: true });
    curY += imgH + gapAfterImg;
  }

  // 3. Big Score Readout (3-arg fitted text — zero squishing or anchor drift!)
  if (scoreText) {
    fillFittedText(ctx, scoreText, midX, curY + scoreH * 0.5, cw - 32, Math.round(34 * k), {
      weight: 900,
      color: isLight ? '#831843' : '#FFFFFF',
      minSize: 17,
    });
    curY += scoreH + gapAfterScore;
  }

  // 4. Rank / Achievement Badge (noClamp: true guarantees exact midX alignment!)
  if (badge) {
    drawBadge(ctx, midX, curY + badgeH * 0.5, badge, {
      bg: isLight ? '#FFF1F2' : 'rgba(255, 212, 59, 0.16)',
      color: isLight ? '#9D174D' : accent,
      border: accent,
      fontSize: Math.max(12, Math.round(15 * k)),
      padX: 13,
      h: badgeH,
      maxWidth: cw - 28,
      noClamp: true,
    });
    curY += badgeH + gapAfterBadge;
  }

  // 5. Wrapped Subtitle Lines (each line explicitly centered & fitted via 3-arg fillText)
  if (subLines.length > 0) {
    const subFont = Math.max(11.5, Math.round(13.5 * k));
    for (let i = 0; i < subLines.length; i++) {
      fillFittedText(ctx, subLines[i], midX, curY + lineH * 0.5, maxSubW, subFont, {
        weight: 700,
        color: isLight ? '#6B4C5B' : '#CBD5E1',
        minSize: 10,
      });
      curY += lineH;
    }
  }
  curY += gapAfterSub;

  // 6. Action Buttons (strictly stacked below text with zero overlap)
  const btnW = Math.min(cw - 40, 252);
  const btnX = Math.round(midX - btnW * 0.5);
  const btnRect = { x: btnX, y: curY, w: btnW, h: btn1H };
  drawPillButton(ctx, btnRect, btnLabel, {
    bg: accent,
    bgBottom: isLight ? '#BE185D' : '#D97706',
    text: isLight ? '#FFFFFF' : '#111827',
    fontSize: Math.max(16, Math.round(19.5 * k)),
  });
  curY += btn1H;

  let extraRect = null;
  if (extraBtnLabel) {
    curY += gapBtn2;
    extraRect = { x: btnX, y: curY, w: btnW, h: btn2H };
    drawPillButton(ctx, extraRect, extraBtnLabel, {
      bg: isLight ? '#FCE7F3' : '#334155',
      bgBottom: isLight ? '#FBCFE8' : '#1E293B',
      text: isLight ? '#831843' : '#F8FAFC',
      border: isLight ? '#F472B6' : 'rgba(255,255,255,0.35)',
      fontSize: Math.max(13.5, Math.round(15.5 * k)),
    });
    curY += btn2H;
  }

  let thirdRect = null;
  if (thirdBtnLabel) {
    curY += gapBtn3;
    thirdRect = { x: btnX, y: curY, w: btnW, h: btn3H };
    drawPillButton(ctx, thirdRect, thirdBtnLabel, {
      bg: isLight ? '#F8FAFC' : '#1E293B',
      bgBottom: isLight ? '#E2E8F0' : '#0F172A',
      text: isLight ? '#475569' : '#94A3B8',
      border: isLight ? '#CBD5E1' : 'rgba(148,163,184,0.32)',
      fontSize: Math.max(12.5, Math.round(14 * k)),
    });
  }

  ctx.restore();
  return { btnRect, extraRect, thirdRect };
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
        fillFittedText(ctx, title, w * 0.5, safe.top + 38, w - 32, 30, {
          weight: 900,
          color: '#FFFFFF',
          strokeColor: 'rgba(15,23,42,0.75)',
          strokeWidth: 7,
          minSize: 18,
        });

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

        fillFittedText(ctx, '点一下蛋仔试试 · 点按钮进完整版', w * 0.5, ctaRect.y - 22, w - 32, 14.5, {
          weight: 700,
          color: 'rgba(255,255,255,0.78)',
          minSize: 11,
        });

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

  fillFittedText(ctx, snap.label, cx, cy + 0.5, w - 16, 11.5, {
    weight: 800,
    color: textColor,
    minSize: 9,
  });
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
  fillFittedText(ctx, label, cx, cy + 0.5, w - 10, 12.5, {
    weight: 800,
    color: text,
    minSize: 9.5,
  });
  ctx.restore();
  return { x: cx - Math.max(46, w * 0.5 + 6), y: cy - 22, w: Math.max(92, w + 12), h: 44 };
}
