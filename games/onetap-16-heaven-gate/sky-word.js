import { roundRectPath } from '../../shared/canvas-ui.js';

export const CALLIGRAPHY_FONT_FAMILY = 'HeavenCalligraphy';
const CALLIGRAPHY_FONT_URL = './assets/fonts/MaShanZheng.woff2';

// 36 high-impact single characters that look breathtaking in Ma Shan Zheng brush calligraphy
export const SKY_WORDS = [
  '赢', '发', '顺', '富', '旺', '稳', '爽', '破', '绝',
  '成', '吉', '财', '安', '爱', '缘', '燃', '侠', '定',
  '福', '禄', '囍', '运', '鸿', '胜', '起', '飞', '顶',
  '牛', '神', '仙', '梦', '光', '剑', '道', '天', '无',
];

export const HOT_QUICK_WORDS = ['赢', '发', '顺', '富', '稳', '爱', '破', '爽'];

// Align default inscribed character with the drawn blessing's vibe
const BLESSING_WORD_HINTS = {
  h1_zero_inch_god: ['剑', '神', '破', '绝'],
  h2_vip_blackcard: ['赢', '顺', '顶', '发'],
  h3_unyielding_ancestor: ['破', '定', '成', '燃'],
  r1_god_edict: ['成', '顺', '稳', '吉'],
  r2_rich_rain: ['发', '富', '财', '旺'],
  r3_dragon_luck: ['运', '旺', '起', '飞'],
  r4_peach_blossom: ['缘', '爱', '囍', '甜'],
  e1_zero_overtime: ['爽', '稳', '安', '顺'],
  e2_exam_pass: ['稳', '成', '赢', '顶'],
  e3_health_body: ['安', '福', '顺', '旺'],
  e4_wealth_surge: ['财', '发', '富', '起'],
  c1_clear_mist: ['光', '顺', '安', '明'],
  c2_good_mood: ['爽', '福', '吉', '安'],
  c3_lucky_snack: ['福', '爽', '甜', '旺'],
  c4_peace_night: ['安', '稳', '梦', '静'],
  c5_small_windfall: ['财', '发', '吉', '运'],
};

let fontLoadPromise = null;
let fontReady = false;
const fontReadyListeners = new Set();

export function isCalligraphyFontReady() {
  return fontReady;
}

export function onCalligraphyFontReady(fn) {
  if (fontReady) {
    try { fn(); } catch (_) {}
    return () => {};
  }
  fontReadyListeners.add(fn);
  return () => fontReadyListeners.delete(fn);
}

/**
 * Lazy-load bundled MaShanZheng.woff2 (SIL OFL 1.1) without ever blocking Feed or Detail first paint.
 */
export function ensureCalligraphyFont() {
  if (fontReady) return Promise.resolve(true);
  if (fontLoadPromise) return fontLoadPromise;
  if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) {
    fontReady = true;
    return Promise.resolve(true);
  }
  fontLoadPromise = (async () => {
    try {
      const ff = new FontFace(CALLIGRAPHY_FONT_FAMILY, `url(${CALLIGRAPHY_FONT_URL}) format('woff2')`, {
        style: 'normal',
        weight: '400',
        display: 'swap',
      });
      const loaded = await ff.load();
      document.fonts.add(loaded);
      fontReady = true;
      for (const fn of fontReadyListeners) {
        try { fn(); } catch (_) {}
      }
      fontReadyListeners.clear();
      return true;
    } catch (_) {
      // Graceful fallback to system serif if font fails in restricted environment
      return false;
    }
  })();
  return fontLoadPromise;
}

/**
 * Extract the first complete user-visible character (handles CJK, ASCII, and surrogate-pair emojis cleanly).
 */
export function extractSingleChar(raw) {
  if (!raw) return '';
  const trimmed = String(raw).replace(/\s+/g, '');
  if (!trimmed) return '';
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const seg = new Intl.Segmenter('zh-CN', { granularity: 'grapheme' });
    for (const item of seg.segment(trimmed)) {
      if (item.segment) return item.segment;
    }
  }
  return Array.from(trimmed)[0] || '';
}

export function pickRandomSkyWord(excludeChar = '') {
  const pool = excludeChar ? SKY_WORDS.filter((w) => w !== excludeChar) : SKY_WORDS;
  return pool[Math.floor(Math.random() * pool.length)] || '赢';
}

export function pickDefaultWordForBlessing(blessing) {
  const hints = blessing && BLESSING_WORD_HINTS[blessing.id];
  if (hints && hints.length > 0) {
    return hints[Math.floor(Math.random() * hints.length)];
  }
  return pickRandomSkyWord('');
}

/**
 * Compute exact screen coordinates of the golden black-hole eclipse ring in sky_open_finale.webp
 * (720x1280 portrait image rendered with object-fit: cover; object-position: 50% 50%).
 */
export function getFinaleEclipseRect(w, h) {
  const imgW = 720;
  const imgH = 1280;
  const coverScale = Math.max(w / imgW, h / imgH);
  const drawW = imgW * coverScale;
  const drawH = imgH * coverScale;
  const offX = (w - drawW) * 0.5;
  const offY = (h - drawH) * 0.5;
  return {
    cx: offX + 402.0 * coverScale,
    cy: offY + 403.5 * coverScale,
    diameter: 218.0 * coverScale,
    coverScale,
  };
}

/**
 * Pre-bake a 2x Retina 360x360 molten-gold brush calligraphy sprite with sculpted depth,
 * metallic specular bevel rim, and tiny cinnabar lacquer seal chop -> 0.04ms runtime drawImage, 0 shadowBlur!
 */
export function bakeSkyWordSprite(char, useMasterFont) {
  const size = 360;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx || !char) return c;

  const cx = size * 0.5;
  const cy = size * 0.51;

  // 1. Soft radial celestial gold aura behind the calligraphy inside the black-hole void
  const aura = ctx.createRadialGradient(cx, cy, 12, cx, cy, size * 0.44);
  aura.addColorStop(0.0, 'rgba(254, 240, 138, 0.28)');
  aura.addColorStop(0.45, 'rgba(245, 158, 11, 0.14)');
  aura.addColorStop(0.78, 'rgba(217, 119, 6, 0.04)');
  aura.addColorStop(1.0, 'rgba(217, 119, 6, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, size, size);

  // Pick optimal font stack & size depending on character width (CJK vs ASCII vs emoji)
  const isAscii = /^[\x20-\x7E]$/.test(char);
  const fontPx = isAscii ? 182 : 194;
  const family = useMasterFont
    ? `"${CALLIGRAPHY_FONT_FAMILY}", "Kaiti SC", "STKaiti", "Songti SC", "Noto Serif CJK SC", serif`
    : '"Kaiti SC", "STKaiti", "Songti SC", "Noto Serif CJK SC", "PingFang SC", serif';

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.font = `400 ${fontPx}px ${family}`;

  // Slightly lift visual baseline for CJK brush glyphs so they sit dead-center inside the golden ring
  const glyphY = cy + (isAscii ? 4 : 3);

  // 2. Sculpted deep dark-bronze cast shadow for 3D embossed floating presence
  ctx.save();
  ctx.fillStyle = 'rgba(10, 5, 2, 0.78)';
  ctx.strokeStyle = 'rgba(10, 5, 2, 0.72)';
  ctx.lineWidth = 10;
  ctx.strokeText(char, cx + 4, glyphY + 7);
  ctx.fillText(char, cx + 4, glyphY + 7);
  ctx.restore();

  // 3. Outer burnished dark-gold chisel outline
  ctx.strokeStyle = 'rgba(92, 40, 8, 0.94)';
  ctx.lineWidth = 6.5;
  ctx.strokeText(char, cx, glyphY);

  // 4. Molten Imperial Liquid-Gold Linear Gradient Fill
  const fillGrad = ctx.createLinearGradient(cx - 40, glyphY - fontPx * 0.52, cx + 48, glyphY + fontPx * 0.52);
  fillGrad.addColorStop(0.0, '#FFFDF5');
  fillGrad.addColorStop(0.22, '#FEF08A');
  fillGrad.addColorStop(0.54, '#F59E0B');
  fillGrad.addColorStop(0.84, '#D97706');
  fillGrad.addColorStop(1.0, '#9A3412');
  ctx.fillStyle = fillGrad;
  ctx.fillText(char, cx, glyphY);

  // 5. Crisp champagne-ivory specular rim highlight on upper-left brush edges
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(255, 253, 240, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.strokeText(char, cx - 1.2, glyphY - 1.6);
  ctx.restore();

  // 6. Exquisite miniature vermilion cinnabar lacquer seal chop ("敕") tucked to lower-right
  const sx = cx + 92;
  const sy = cy + 68;
  const sSz = 34;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-0.08);
  roundRectPath(ctx, -sSz * 0.5, -sSz * 0.5, sSz, sSz, 5);
  ctx.fillStyle = 'rgba(185, 28, 28, 0.90)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(254, 202, 202, 0.85)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  roundRectPath(ctx, -sSz * 0.5 + 3.2, -sSz * 0.5 + 3.2, sSz - 6.4, sSz - 6.4, 3);
  ctx.strokeStyle = 'rgba(255, 241, 242, 0.55)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  ctx.font = `400 19px ${family}`;
  ctx.fillStyle = '#FFFBEB';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('印', 0, 1);
  ctx.restore();

  return c;
}

/**
 * Draw the inscribed giant calligraphy character dead-centered inside the golden black-hole eclipse ring,
 * plus the subtle floating "🎲 随机一字 | ✍️ 写一个字" pill bar cleanly positioned below the ring.
 */
export function drawSkyWordLayer(ctx, layout, state) {
  const {
    char,
    sprite,
    fade,
    time,
    engraveT,
    showToolbar,
    cardTopY,
    sprGold,
  } = state;

  if (fade <= 0.01) return null;

  const eclipse = getFinaleEclipseRect(layout.w, layout.h);
  const { cx, cy, diameter } = eclipse;

  // 1. Inscribed Giant Calligraphy Character inside the Golden Black-Hole Eclipse!
  if (char && sprite) {
    const animP = Math.min(1, Math.max(0, engraveT / 0.65));
    // Smooth elastic stamp-in when freshly inscribed / randomized
    let stampScale = 1.0;
    if (animP < 1) {
      if (animP < 0.42) {
        const u = animP / 0.42;
        const ease = 1 - Math.pow(1 - u, 3);
        stampScale = 1.54 + (0.93 - 1.54) * ease;
      } else {
        const u = (animP - 0.42) / 0.58;
        stampScale = 0.93 + 0.07 * (1 - Math.pow(1 - u, 2.2) * Math.cos(u * Math.PI * 1.4));
      }
    }
    const impactFlash = animP < 0.55 ? Math.pow(1 - animP / 0.55, 1.8) : 0;
    const floatY = Math.sin(time * 1.9) * 2.4;
    const breathe = 1 + Math.sin(time * 2.2) * 0.014;
    const drawSz = diameter * 1.06 * stampScale * breathe;

    ctx.save();
    ctx.globalAlpha = fade;

    // Expanding golden shockwave ring right when the character is engraved into the cosmos
    if (animP > 0 && animP < 0.96) {
      const rp = animP / 0.96;
      const easeR = 1 - Math.pow(1 - rp, 2.3);
      const ringR = diameter * (0.28 + easeR * 0.52);
      const ringA = (1 - rp) * 0.85;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.lineWidth = 3.2 * (1 - rp * 0.72);
      ctx.strokeStyle = `rgba(254, 240, 138, ${ringA.toFixed(3)})`;
      ctx.stroke();

      // Secondary outer cyan-gold celestial ripple
      const rp2 = Math.max(0, (rp - 0.12) / 0.88);
      if (rp2 > 0) {
        const r2 = diameter * (0.34 + (1 - Math.pow(1 - rp2, 2.1)) * 0.62);
        ctx.beginPath();
        ctx.arc(cx, cy, r2, 0, Math.PI * 2);
        ctx.lineWidth = 1.6 * (1 - rp2 * 0.65);
        ctx.strokeStyle = `rgba(103, 232, 249, ${((1 - rp2) * 0.52).toFixed(3)})`;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Subtle pulsing solar bloom behind the calligraphy
    if (sprGold) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glowA = (0.22 + 0.10 * Math.sin(time * 2.5) + impactFlash * 0.55) * fade;
      const glowR = diameter * (0.62 + impactFlash * 0.34);
      ctx.globalAlpha = glowA;
      ctx.drawImage(sprGold, cx - glowR, cy - glowR + floatY, glowR * 2, glowR * 2);
      ctx.restore();
    }

    // Draw pre-baked 2x Retina molten-gold brush calligraphy sprite!
    ctx.drawImage(sprite, cx - drawSz * 0.5, cy - drawSz * 0.5 + floatY, drawSz, drawSz);

    // Incandescent flash pass on engraving impact
    if (impactFlash > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = impactFlash * 0.68 * fade;
      ctx.drawImage(sprite, cx - drawSz * 0.5, cy - drawSz * 0.5 + floatY, drawSz, drawSz);
      ctx.restore();
    }
    ctx.restore();
  }

  // 2. Compact Floating Cosmic Pill Toolbar ("🎲 随机一字  |  ✍️ 写一个字")
  // Hidden automatically in Poster Screenshot Mode & Clean Wallpaper Mode!
  if (!showToolbar) return { eclipse, randomBtn: null, customBtn: null };

  const barW = Math.min(layout.w - 40, 242);
  const barH = 34;
  const barX = Math.round((layout.w - barW) * 0.5);
  // Sit comfortably beneath the eclipse ring and cleanly above the Destiny Blessing Card
  const idealY = Math.round(cy + diameter * 0.5 + 18);
  const maxY = typeof cardTopY === 'number' ? Math.round(cardTopY - barH - 12) : idealY;
  const barY = Math.max(Math.round(cy + diameter * 0.44), Math.min(idealY, maxY));

  const halfW = Math.floor(barW * 0.5);
  const randomBtn = { x: barX, y: barY, w: halfW, h: barH };
  const customBtn = { x: barX + halfW, y: barY, w: barW - halfW, h: barH };

  ctx.save();
  ctx.globalAlpha = fade;

  // Sleek dark frosted cosmic capsule
  roundRectPath(ctx, barX, barY, barW, barH, 999);
  ctx.fillStyle = 'rgba(7, 13, 28, 0.76)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.52)';
  ctx.lineWidth = 1.15;
  ctx.stroke();

  // Hairline center divider
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(barX + halfW, barY + 7);
  ctx.lineTo(barX + halfW, barY + barH - 7);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 12.5px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#FEF3C7';
  ctx.fillText('🎲 随机一字', randomBtn.x + randomBtn.w * 0.5, barY + barH * 0.5 + 0.5);
  ctx.fillStyle = '#FDE047';
  ctx.fillText(char ? '✍️ 换一个字' : '✍️ 写一个字', customBtn.x + customBtn.w * 0.5, barY + barH * 0.5 + 0.5);

  ctx.restore();
  return { eclipse, randomBtn, customBtn };
}

/**
 * Sleek native DOM input modal inside #stage supporting full Chinese Pinyin IME composition,
 * live master-calligraphy preview, 8 quick-pick hot words, random roll, and clear option.
 */
export function createSkyWordModal({ onConfirm, onRandom, onClear, onClose }) {
  if (typeof document === 'undefined') {
    return { open() {}, close() {}, isOpen: () => false, destroy() {} };
  }
  const host = document.getElementById('stage') || document.body;

  const backdrop = document.createElement('div');
  backdrop.id = 'skyWordModal';
  backdrop.className = 'sky-word-modal hidden';
  backdrop.innerHTML = `
    <div class="sw-card" role="dialog" aria-modal="true" aria-label="天门留一字">
      <div class="sw-head">
        <span class="sw-title">✨ 天门留一字 · 镌刻天心</span>
        <button type="button" class="sw-close" aria-label="关闭">✕</button>
      </div>
      <div class="sw-preview-wrap">
        <div class="sw-eclipse-ring">
          <span class="sw-preview-char" id="swPreviewChar">赢</span>
        </div>
        <div class="sw-preview-tip">支持任意汉字（姓氏/心愿/好运字）或单字符</div>
      </div>
      <div class="sw-input-row">
        <input type="text" class="sw-input" id="swInput" placeholder="输入一个字，如：赢、发、姓氏…" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="12" />
        <button type="button" class="sw-mini-btn" id="swBtnRand">🎲 随机</button>
      </div>
      <div class="sw-chips" id="swChips"></div>
      <div class="sw-actions">
        <button type="button" class="sw-btn-ghost" id="swBtnClear">清空留字</button>
        <button type="button" class="sw-btn-primary" id="swBtnConfirm">⚔️ 铭刻天门</button>
      </div>
    </div>
  `;
  host.appendChild(backdrop);

  const cardEl = backdrop.querySelector('.sw-card');
  const closeBtn = backdrop.querySelector('.sw-close');
  const previewEl = backdrop.querySelector('#swPreviewChar');
  const inputEl = backdrop.querySelector('#swInput');
  const randBtn = backdrop.querySelector('#swBtnRand');
  const chipsEl = backdrop.querySelector('#swChips');
  const clearBtn = backdrop.querySelector('#swBtnClear');
  const confirmBtn = backdrop.querySelector('#swBtnConfirm');

  let openState = false;
  let composing = false;
  let draftChar = '赢';

  function syncPreview(ch) {
    draftChar = ch || '';
    previewEl.textContent = draftChar || '空';
    previewEl.classList.toggle('is-empty', !draftChar);
  }

  // Render 8 hot quick-pick chips
  HOT_QUICK_WORDS.forEach((word) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sw-chip';
    b.textContent = word;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      inputEl.value = word;
      syncPreview(word);
    });
    chipsEl.appendChild(b);
  });

  // Stop canvas behind modal from intercepting touch/pointer events
  const stopProp = (e) => e.stopPropagation();
  cardEl.addEventListener('pointerdown', stopProp);
  cardEl.addEventListener('touchstart', stopProp, { passive: true });
  backdrop.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (e.target === backdrop) close();
  });

  // Proper Chinese Pinyin IME composition handling!
  inputEl.addEventListener('compositionstart', () => { composing = true; });
  inputEl.addEventListener('compositionend', () => {
    composing = false;
    const ch = extractSingleChar(inputEl.value);
    if (ch) {
      inputEl.value = ch;
      syncPreview(ch);
    }
  });
  inputEl.addEventListener('input', () => {
    if (composing) return;
    const raw = inputEl.value;
    if (!raw.trim()) {
      syncPreview('');
      return;
    }
    const ch = extractSingleChar(raw);
    if (ch) {
      if (inputEl.value !== ch) inputEl.value = ch;
      syncPreview(ch);
    }
  });
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !composing) {
      e.preventDefault();
      commitAndClose();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  });

  function commitAndClose() {
    const ch = extractSingleChar(inputEl.value) || draftChar;
    close();
    if (ch) {
      onConfirm && onConfirm(ch);
    } else {
      onClear && onClear();
    }
  }

  closeBtn.addEventListener('click', (e) => { e.stopPropagation(); close(); });
  randBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const next = onRandom ? onRandom(draftChar) : pickRandomSkyWord(draftChar);
    inputEl.value = next;
    syncPreview(next);
  });
  clearBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    close();
    onClear && onClear();
  });
  confirmBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    commitAndClose();
  });

  function open(currentChar = '') {
    ensureCalligraphyFont();
    openState = true;
    const initial = extractSingleChar(currentChar) || '';
    inputEl.value = initial;
    syncPreview(initial);
    backdrop.classList.remove('hidden');
    // Delay focus slightly so mobile keyboards open smoothly without layout jump
    setTimeout(() => {
      if (openState) {
        try {
          inputEl.focus();
          inputEl.select();
        } catch (_) {}
      }
    }, 60);
  }

  function close() {
    if (!openState) return;
    openState = false;
    try { inputEl.blur(); } catch (_) {}
    backdrop.classList.add('hidden');
    onClose && onClose();
  }

  function destroy() {
    openState = false;
    if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
  }

  return {
    open,
    close,
    isOpen: () => openState,
    destroy,
  };
}
