/**
 * Canvas 2D UI, Juice, Particle, ScreenShake & Result Card helpers.
 * Everything renders onto the single <canvas> (no HTML DOM overlays inside games).
 */
export function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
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
    subLabel = '', radius = 28,
  } = opts;
  const dy = pressed ? 4 : 0;
  ctx.save();
  // Drop shadow / 3D lip
  if (!pressed) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    roundRectPath(ctx, rect.x, rect.y + 6, rect.w, rect.h, radius);
    ctx.fill();
  }
  const grad = ctx.createLinearGradient(rect.x, rect.y + dy, rect.x, rect.y + rect.h + dy);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, bgBottom);
  ctx.fillStyle = grad;
  roundRectPath(ctx, rect.x, rect.y + dy, rect.w, rect.h, radius);
  ctx.fill();

  // Gloss top rim
  ctx.fillStyle = 'rgba(255,255,255,0.26)';
  roundRectPath(ctx, rect.x + 8, rect.y + dy + 4, rect.w - 16, rect.h * 0.38, radius);
  ctx.fill();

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
  ctx.font = `900 ${fontSize}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
  if (subLabel) {
    ctx.fillText(fullText, rect.x + rect.w / 2, rect.y + dy + rect.h * 0.39);
    ctx.font = `700 ${Math.max(12, fontSize - 7)}px "PingFang SC", system-ui, sans-serif`;
    ctx.globalAlpha = 0.85;
    ctx.fillText(subLabel, rect.x + rect.w / 2, rect.y + dy + rect.h * 0.72);
  } else {
    ctx.fillText(fullText, rect.x + rect.w / 2, rect.y + dy + rect.h * 0.52);
  }
  ctx.restore();
}

export function drawBadge(ctx, cx, cy, text, opts = {}) {
  const { bg = 'rgba(15,23,42,0.72)', color = '#FFFFFF', fontSize = 18, padX = 16, h = 36, border = 'rgba(255,255,255,0.25)' } = opts;
  ctx.save();
  ctx.font = `800 ${fontSize}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
  const tw = ctx.measureText(text).width;
  const bw = tw + padX * 2;
  ctx.fillStyle = bg;
  roundRectPath(ctx, cx - bw / 2, cy - h / 2, bw, h, h / 2);
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 1);
  ctx.restore();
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

export function createJuice() {
  const particles = [];
  const texts = [];
  const rings = [];
  let shake = 0;

  function addShake(amount) {
    shake = Math.min(26, Math.max(shake, amount));
  }

  function burst(x, y, count = 16, colors = ['#FFD43B', '#FF6B6B', '#4CC9F0', '#FFFFFF'], speed = 260, size = 7) {
    const allowed = Math.min(count, Math.max(4, 110 - particles.length));
    for (let i = 0; i < allowed; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.85);
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 60,
        g: 520,
        r: size * (0.5 + Math.random() * 0.8),
        color: colors[i % colors.length],
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        shape: Math.random() < 0.45 ? 'rect' : 'circle',
      });
    }
  }

  function ring(x, y, maxR = 90, color = '#FFD43B') {
    if (rings.length >= 16) rings.shift();
    rings.push({ x, y, r: 10, maxR, color, life: 0.36, maxLife: 0.36 });
  }

  function floatText(x, y, text, color = '#FFF59D', size = 28) {
    // Push nearby active callouts upward into a clean waterfall so rapid combos never overlap!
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
    shake = Math.max(0, shake - dt * 55);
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

  function applyShake(ctx) {
    if (shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * shake * 1.4, (Math.random() - 0.5) * shake * 1.4);
    }
  }

  function draw(ctx) {
    for (const r of rings) {
      const a = Math.max(0, r.life / r.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 4 * a + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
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
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    for (const t of texts) {
      const a = Math.max(0, Math.min(1, t.life / 0.35));
      const pop = 1 + Math.max(0, (t.life / t.maxLife - 0.75) * 1.6);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `900 ${t.size}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
      if (t.measuredW < 0) {
        t.measuredW = ctx.measureText(t.text).width;
      }
      const halfW = (t.measuredW * pop) * 0.5 + 10;
      const cw = ctx.canvas ? ctx.canvas.width / (ctx.getTransform().a || 1) : 390;
      const drawX = cw > halfW * 2 ? Math.max(halfW, Math.min(cw - halfW, t.x)) : cw * 0.5;
      ctx.translate(drawX, t.y);
      ctx.scale(pop, pop);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(15,23,42,0.85)';
      ctx.strokeText(t.text, 0, 0);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, 0, 0);
      ctx.restore();
    }
  }

  function clear() {
    particles.length = 0;
    texts.length = 0;
    rings.length = 0;
    shake = 0;
  }

  return { addShake, burst, ring, floatText, update, applyShake, draw, clear };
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
  ctx.fillStyle = 'rgba(10, 14, 28, 0.76)';
  ctx.fillRect(0, 0, w, h);

  const cw = Math.min(w - 36, 350);
  const ch = Math.min(h - 90, extraBtnLabel ? 490 : 440);
  const cx = (w - cw) / 2;
  const cy = (h - ch) / 2;

  // Card body
  const grad = ctx.createLinearGradient(cx, cy, cx, cy + ch);
  grad.addColorStop(0, '#1E293B');
  grad.addColorStop(1, '#0F172A');
  ctx.fillStyle = grad;
  roundRectPath(ctx, cx, cy, cw, ch, 28);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Top banner
  ctx.fillStyle = accent;
  roundRectPath(ctx, cx + 24, cy - 20, cw - 48, 42, 21);
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.font = '900 20px "PingFang SC", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w / 2, cy + 1, cw - 60);

  if (img) {
    drawSprite(ctx, img, w / 2, cy + 120, 175, 165, { shadow: true });
  }

  if (scoreText) {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 42px "PingFang SC", system-ui, sans-serif';
    ctx.fillText(scoreText, w / 2, cy + 236, cw - 36);
  }
  if (badge) {
    drawBadge(ctx, w / 2, cy + 286, badge, { bg: 'rgba(255,212,59,0.2)', color: accent, border: accent, fontSize: 18, h: 36 });
  }
  if (subtitle) {
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '700 15px "PingFang SC", system-ui, sans-serif';
    ctx.fillText(subtitle, w / 2, cy + 332, cw - 32);
  }

  const btnW = Math.min(cw - 48, 250);
  const btnRect = { x: w / 2 - btnW / 2, y: cy + ch - (extraBtnLabel ? 128 : 76), w: btnW, h: 56 };
  drawPillButton(ctx, btnRect, btnLabel, { bg: accent, bgBottom: '#F59E0B', text: '#111827', fontSize: 22 });

  let extraRect = null;
  if (extraBtnLabel) {
    extraRect = { x: w / 2 - btnW / 2, y: cy + ch - 62, w: btnW, h: 46 };
    drawPillButton(ctx, extraRect, extraBtnLabel, { bg: '#334155', bgBottom: '#1E293B', text: '#F8FAFC', border: 'rgba(255,255,255,0.35)', fontSize: 17 });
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
    let heroRect = { x: 0, y: 0, w: 220, h: 220 };
    let taps = 0;
    let cachedFeedH = 0;
    let cachedFeedGrad = null;

    return {
      playable() { return true; },
      layout(w, h) {
        const safeW = bridge.getSymSafeWidth(h * 0.74, 24);
        const bw = Math.min(256, Math.max(160, safeW - 20));
        ctaRect = { x: w / 2 - bw / 2, y: h * 0.72, w: bw, h: 62 };
        heroRect = { x: w / 2 - 120, y: h * 0.30, w: 240, h: 240 };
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
        // Pure independent single-tap preview bounce in Feed (no combo/multi-tap escalation)
        taps++;
        progress.feedTaps = taps;
        bounce = 1;
        audio?.play?.('pop', 0.75, 1.0);
        juice.burst(pt.x, pt.y, 14, [accent, '#FFFFFF', '#FF7EB6', '#4CC9F0']);
        juice.ring(pt.x, pt.y, 70, accent);
        juice.floatText(pt.x, pt.y - 24, 'Q弹!', accent, 24);
      },
      draw(ctx, w, h) {
        if (!cachedFeedGrad || cachedFeedH !== h) {
          cachedFeedH = h;
          cachedFeedGrad = ctx.createLinearGradient(0, 0, 0, h);
          cachedFeedGrad.addColorStop(0, bgTop);
          cachedFeedGrad.addColorStop(1, bgBottom);
        }
        ctx.fillStyle = cachedFeedGrad;
        ctx.fillRect(0, 0, w, h);

        // Ambient sparkles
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
        // Title
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '900 32px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
        ctx.lineWidth = 7;
        ctx.strokeStyle = 'rgba(15,23,42,0.75)';
        ctx.strokeText(title, w / 2, safe.top + 38, w - 32);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(title, w / 2, safe.top + 38, w - 32);

        drawBadge(ctx, w / 2, safe.top + 82, tagline, { bg: 'rgba(0,0,0,0.38)', color: accent, fontSize: 16, h: 32 });

        // Hero animated sprite
        const squash = bounce > 0 ? Math.sin(bounce * Math.PI) * 0.22 : 0;
        const bobY = Math.sin(t * 3.2) * 10;
        const heroImg = getHeroImg?.(taps);
        drawSprite(ctx, heroImg, w / 2, h * 0.48 + bobY, 232, 232, {
          scaleX: 1 + squash,
          scaleY: 1 - squash * 0.85,
          shadow: true,
        });
        // Foreground prop badge cleanly offset at upper-right so it is never obscured behind Eggy!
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

        // Subtle tap cue
        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        ctx.font = '700 15px "PingFang SC", system-ui, sans-serif';
        ctx.fillText('点一下蛋仔试试 · 点按钮进完整版', w / 2, ctaRect.y - 22);

        const pulse = 1 + Math.sin(t * 5) * 0.03;
        ctx.translate(w / 2, ctaRect.y + ctaRect.h / 2);
        ctx.scale(pulse, pulse);
        ctx.translate(-w / 2, -(ctaRect.y + ctaRect.h / 2));
        drawPillButton(ctx, ctaRect, cta, { bg: accent, bgBottom: '#F59E0B', text: '#111827', fontSize: 23 });
        ctx.restore();

        juice.draw(ctx);
      },
      cancel() {},
    };
  };
}
