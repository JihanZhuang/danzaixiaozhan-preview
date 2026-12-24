import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  roundRectPath,
  hitRect,
  drawSprite,
  drawPillButton,
  drawFeedFingerCue,
  drawFeedTrialBar,
  drawBadge,
  createJuice,
} from '../../../shared/canvas-ui.js';
import {
  ELEGANCE_BPM,
  ELEGANCE_BEAT_SEC,
  ELEGANCE_ENERGY,
} from '../beatmap.js';

const ELEGANCE_AUDIO_FILES = {
  tap_clap: './assets/tap_clap.mp3',
  tap_snap: './assets/tap_snap.mp3',
  tap_flourish: './assets/tap_flourish.mp3',
  tap_brush: './assets/tap_brush.mp3',
  bgm: './assets/elegance_bgm.mp3',
};
const ELEGANCE_AUDIO_KEYS = ['tap_clap', 'tap_snap', 'tap_flourish', 'tap_brush', 'bgm'];

const LANE_COLORS = ['#38BDF8', '#FDE047', '#FB7185'];
const PEDAL_ICONS = ['💼', '🌹', '💐'];
const PEDAL_LABELS = ['左垫步', '优雅重拍', '右垫步'];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Shared 0ms Eager Audio Pre-Decoder stored on `progress._eleganceAudio`.
 * Silently fetches & decodes `elegance_bgm.mp3` + 4 studio acoustic percussion SFX on Frame 0,
 * with RAM Blob `HTMLAudioElement` fallback if tapped before WebAudio PCM finishes decoding.
 */
function ensureEleganceAudio(progress, audio) {
  if (progress._eleganceAudio) {
    progress._eleganceAudio.preloadAll();
    return progress._eleganceAudio;
  }

  const rawBytes = Object.create(null);
  const blobUrls = Object.create(null);
  const buffers = Object.create(null);
  const fetching = Object.create(null);
  const decoding = Object.create(null);
  const htmlPools = Object.create(null);
  const lastPlayedAt = Object.create(null);

  let bgmSource = null;
  let bgmGain = null;
  let bgmStartCtxTime = 0;
  let bgmHtml = null;
  let usingHtmlBgm = false;
  let bgmTargetGain = 0.92;

  function getAc() {
    return audio?.getContext?.() || null;
  }

  function warmHtmlFallback(key) {
    const srcUrl = blobUrls[key] || ELEGANCE_AUDIO_FILES[key];
    if (typeof Audio === 'undefined' || !srcUrl) return;
    if (key === 'bgm') {
      if (bgmHtml && (bgmHtml._fromBlob || !blobUrls.bgm)) return;
      try {
        const el = new Audio(srcUrl);
        el.preload = 'auto';
        el._fromBlob = !!blobUrls.bgm;
        bgmHtml = el;
      } catch (_) {}
      return;
    }
    const existing = htmlPools[key];
    if (existing && (existing.fromBlob || !blobUrls[key])) return;
    const list = [];
    for (let i = 0; i < 4; i++) {
      try {
        const el = new Audio(srcUrl);
        el.preload = 'auto';
        if ('preservesPitch' in el) el.preservesPitch = false;
        if ('webkitPreservesPitch' in el) el.webkitPreservesPitch = false;
        list.push(el);
      } catch (_) {}
    }
    if (list.length > 0) {
      htmlPools[key] = { list, idx: 0, fromBlob: !!blobUrls[key] };
    }
  }

  function decodeKey(key, arr) {
    if (!arr || buffers[key] || decoding[key]) return;
    const ac = getAc();
    if (!ac) return;
    decoding[key] = true;
    ac.decodeAudioData(arr.slice(0))
      .then((buf) => {
        if (buf) buffers[key] = buf;
      })
      .catch(() => {})
      .finally(() => {
        decoding[key] = false;
      });
  }

  function prefetchKey(key) {
    if (buffers[key]) return;
    if (rawBytes[key]) {
      decodeKey(key, rawBytes[key]);
      return;
    }
    if (fetching[key] || typeof fetch !== 'function') return;
    const url = ELEGANCE_AUDIO_FILES[key];
    if (!url) return;

    fetching[key] = true;
    fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => {
        if (!arr) return;
        rawBytes[key] = arr;
        if (!blobUrls[key] && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
          try {
            blobUrls[key] = URL.createObjectURL(new Blob([arr], { type: 'audio/mpeg' }));
          } catch (_) {}
        }
        warmHtmlFallback(key);
        decodeKey(key, arr);
      })
      .catch(() => {})
      .finally(() => {
        fetching[key] = false;
      });
  }

  function preloadAll() {
    for (let i = 0; i < ELEGANCE_AUDIO_KEYS.length; i++) {
      prefetchKey(ELEGANCE_AUDIO_KEYS[i]);
    }
  }

  function playSfx(key, gainValue = 0.48, rate = 1.0, minGapMs = 14) {
    if (!audio || audio.muted || !audio.unlocked) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = lastPlayedAt[key] || 0;
    if (now - prev < minGapMs) return;
    lastPlayedAt[key] = now;

    const vol = clamp(gainValue, 0, 1.0);
    const clampedRate = clamp(rate, 0.72, 1.45);
    const ac = getAc();

    if (ac) {
      if (ac.state === 'suspended') {
        try { ac.resume(); } catch (_) {}
      }
      const buf = buffers[key];
      if (buf) {
        try {
          const src = ac.createBufferSource();
          const gain = ac.createGain();
          src.buffer = buf;
          src.playbackRate.value = clampedRate;
          gain.gain.value = vol;
          src.connect(gain);
          gain.connect(ac.destination);
          src.start(0);
          return;
        } catch (_) {}
      } else {
        prefetchKey(key);
      }
    }

    warmHtmlFallback(key);
    const pool = htmlPools[key];
    if (!pool || pool.list.length === 0) return;
    const el = pool.list[pool.idx % pool.list.length];
    pool.idx = (pool.idx + 1) % pool.list.length;
    try {
      el.pause();
      el.currentTime = 0;
      el.volume = vol;
      if ('playbackRate' in el) el.playbackRate = clampedRate;
      const p = el.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (_) {}
  }

  function stopBgm(resetOffset = false) {
    if (bgmSource) {
      try {
        bgmSource.onended = null;
        bgmSource.stop();
        bgmSource.disconnect();
      } catch (_) {}
      bgmSource = null;
    }
    if (bgmHtml) {
      try {
        bgmHtml.pause();
        if (resetOffset) bgmHtml.currentTime = 0;
      } catch (_) {}
    }
    if (resetOffset) {
      usingHtmlBgm = false;
    }
  }

  function syncMute(targetGain = bgmTargetGain) {
    bgmTargetGain = targetGain;
    const vol = audio?.muted ? 0 : bgmTargetGain;
    if (bgmGain) {
      try { bgmGain.gain.value = vol; } catch (_) {}
    }
    if (bgmHtml) {
      try { bgmHtml.volume = vol; } catch (_) {}
    }
  }

  function startBgm(fromOffset = 0, targetGain = 0.92) {
    bgmTargetGain = targetGain;
    stopBgm(false);
    const ac = getAc();
    if (ac && ac.state === 'suspended') {
      try { ac.resume(); } catch (_) {}
    }

    if (ac && buffers.bgm) {
      try {
        const src = ac.createBufferSource();
        const gain = ac.createGain();
        src.buffer = buffers.bgm;
        gain.gain.value = audio?.muted ? 0 : bgmTargetGain;
        src.connect(gain);
        gain.connect(ac.destination);
        const safeOffset = clamp(fromOffset, 0, Math.max(0, buffers.bgm.duration - 0.04));
        bgmStartCtxTime = ac.currentTime - safeOffset;
        src.start(0, safeOffset);
        bgmSource = src;
        bgmGain = gain;
        usingHtmlBgm = false;
        return;
      } catch (_) {}
    }

    prefetchKey('bgm');
    warmHtmlFallback('bgm');
    if (!bgmHtml && typeof Audio !== 'undefined') {
      try {
        bgmHtml = new Audio(blobUrls.bgm || ELEGANCE_AUDIO_FILES.bgm);
        bgmHtml.preload = 'auto';
      } catch (_) {}
    }
    if (bgmHtml) {
      try {
        bgmHtml.currentTime = clamp(fromOffset, 0, 34.8);
        bgmHtml.volume = audio?.muted ? 0 : bgmTargetGain;
        usingHtmlBgm = true;
        const p = bgmHtml.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => { usingHtmlBgm = false; });
        }
      } catch (_) {
        usingHtmlBgm = false;
      }
    }
  }

  function getHardwareTime() {
    const ac = getAc();
    if (!usingHtmlBgm && bgmSource && ac && ac.state === 'running') {
      return ac.currentTime - bgmStartCtxTime;
    }
    if (usingHtmlBgm && bgmHtml && !bgmHtml.paused) {
      return bgmHtml.currentTime;
    }
    return -1;
  }

  function ensureBgmActive(currentSec) {
    if (bgmSource || (usingHtmlBgm && bgmHtml && !bgmHtml.paused)) return;
    if (buffers.bgm && audio?.unlocked) {
      startBgm(currentSec, bgmTargetGain);
    }
  }

  preloadAll();

  const bank = {
    buffers,
    blobUrls,
    preloadAll,
    playSfx,
    startBgm,
    stopBgm,
    syncMute,
    getHardwareTime,
    ensureBgmActive,
  };
  progress._eleganceAudio = bank;
  return bank;
}

function sampleEnergy(sec) {
  const looped = ((sec % 34.8) + 34.8) % 34.8;
  const pos = looped * 20;
  const idx = clamp(Math.floor(pos), 0, ELEGANCE_ENERGY.length - 1);
  const next = Math.min(ELEGANCE_ENERGY.length - 1, idx + 1);
  const frac = pos - idx;
  return (ELEGANCE_ENERGY[idx] * (1 - frac) + ELEGANCE_ENERGY[next] * frac) / 100;
}

function drawFourPointStar(ctx, x, y, rOuter, rInner, rot = 0, color = '#FFFBEB') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? rOuter : rInner;
    const px = Math.cos(ang) * r;
    const py = Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBriefcase(ctx, x, y, tilt = 0, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  // Brass handle
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -12, 6.2, Math.PI, 0);
  ctx.stroke();

  // Iconic black leather briefcase body
  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, -16, -12, 32, 23, 4.5);
  ctx.fill();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Top leather sheen + golden clasp
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  roundRectPath(ctx, -13, -10, 26, 5, 2.5);
  ctx.fill();

  ctx.fillStyle = '#FDE047';
  roundRectPath(ctx, -4, -3, 8, 5, 2);
  ctx.fill();
  ctx.restore();
}

function drawRoseBouquet(ctx, x, y, tilt = 0, scale = 1, wrapColor = '#F9A8D4') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  // Wrapping paper cone
  ctx.fillStyle = wrapColor;
  ctx.beginPath();
  ctx.moveTo(0, 17);
  ctx.lineTo(-14, -5);
  ctx.lineTo(14, -5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FDF2F8';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Golden ribbon knot
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(0, 5.5, 3.3, 0, Math.PI * 2);
  ctx.fill();

  // Blooming crimson/rose flowers
  const roses = [
    [-7, -8.5, '#FB7185'],
    [7, -8.2, '#F43F5E'],
    [0, -13, '#E11D48'],
  ];
  for (let i = 0; i < roses.length; i++) {
    const [rx, ry, col] = roses[i];
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(rx, ry, 6.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFE4E6';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(rx, ry, 3.1, 0, Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGentlemanSunglasses(ctx, cx, cy, scale = 1, glint = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Dark sunglasses frames
  ctx.fillStyle = '#090D16';
  roundRectPath(ctx, -22, -16, 19, 11, 3.2);
  ctx.fill();
  roundRectPath(ctx, 3, -16, 19, 11, 3.2);
  ctx.fill();

  // Gold bridge & rims
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-3, -12);
  ctx.lineTo(3, -12);
  ctx.stroke();

  // Crisp diagonal lens reflections
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-18, -7.8);
  ctx.lineTo(-12, -13.8);
  ctx.moveTo(7, -7.8);
  ctx.lineTo(13, -13.8);
  ctx.stroke();

  // Red gentleman bowtie
  ctx.fillStyle = '#E11D48';
  ctx.beginPath();
  ctx.moveTo(0, 19);
  ctx.lineTo(-10, 13);
  ctx.lineTo(-10, 25);
  ctx.closePath();
  ctx.moveTo(0, 19);
  ctx.lineTo(10, 13);
  ctx.lineTo(10, 25);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(0, 19, 3.2, 0, Math.PI * 2);
  ctx.fill();

  if (glint > 0.02) {
    drawFourPointStar(ctx, 13, -11, 13 * glint, 3.4 * glint, glint * 0.9, '#FFFBEB');
  }
  ctx.restore();
}

function drawPreviewBeatDisc(ctx, x, y, r, lane) {
  ctx.save();
  ctx.translate(x, y);
  const col = LANE_COLORS[lane];

  if (lane === 1) {
    // Gleaming Double-Rim Royal Gold Medal with 🌹★
    ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.28, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(0, -r * 0.25, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#FFFBEB');
    grad.addColorStop(0.55, '#FDE047');
    grad.addColorStop(1, '#D97706');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = Math.max(1.5, r * 0.13);
    ctx.stroke();

    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Glowing Cyan / Rose Vinyl Beat Disc
    ctx.fillStyle = lane === 0 ? 'rgba(56, 189, 248, 0.25)' : 'rgba(251, 113, 133, 0.25)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(1.8, r * 0.15);
    ctx.stroke();

    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
  }

  if (r >= 9) {
    ctx.font = `900 ${Math.max(10, Math.round(r * 0.92))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(PEDAL_ICONS[lane], 0, 1);
  }
  ctx.restore();
}

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio());
  const assets = progress.assets || (progress.assets = createAssetBank());
  const eleganceAudio = ensureEleganceAudio(progress, audio);
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'pink_pose'],
    ['hunters', 'clown'],
  ]);

  let t = 0;
  let taps = 0;
  let stepOffsetX = 0;
  let targetStepX = 0;
  let poseTilt = 0;
  let targetTilt = 0;
  let stepHop = 0;
  let spinTimer = 0;
  let briefcaseArc = 0;
  let glintTimer = 0;
  const pedalFlash = [0, 0, 0];
  const pedalSpring = [0, 0, 0];
  const petals = [];

  const raindrops = Array.from({ length: 22 }, (_, i) => ({
    x: (i * 61) % 390,
    y: (i * 47) % 420,
    len: 11 + (i % 4) * 3.5,
    spd: 260 + (i % 5) * 34,
  }));

  let ctaRect = { x: 0, y: 0, w: 252, h: 60 };
  let ctaHitRect = { x: 0, y: 0, w: 268, h: 88 };
  let stageFloorY = 310;
  let pedalY = 520;
  let stageCenterX = 180;
  let pedalX = [95, 180, 265];
  let bgCacheKey = '';
  let skyGrad = null;

  function computeLayout(w, h) {
    const safe = bridge.getSafeRect();
    const ctaH = 60;
    const ctaY = Math.round(Math.min(safe.bottom - ctaH - 6, h * 0.78));
    const symW = bridge.getSymSafeWidth(ctaY + ctaH * 0.5, 18);
    const bw = Math.min(268, Math.max(176, symW - 12));
    ctaRect = { x: Math.round(w * 0.5 - bw * 0.5), y: ctaY, w: bw, h: ctaH };
    // Guarantee >= 88x88 compliant hit zone around CTA without eating into pedal trial row
    ctaHitRect = {
      x: ctaRect.x - 10,
      y: ctaRect.y - 10,
      w: Math.max(88, ctaRect.w + 20),
      h: Math.max(88, ctaRect.h + 22),
    };

    pedalY = Math.round(ctaRect.y - 96);
    stageFloorY = Math.round(safe.top + (pedalY - safe.top) * 0.55);

    // Strictly respect Douyin right-side Avatar / Like / Comment column!
    const rightSafeStage = bridge.getRightSafeX(stageFloorY - 42, 24);
    const leftSafeStage = safe.left + 14;
    const availStageW = Math.max(210, rightSafeStage - leftSafeStage);
    stageCenterX = leftSafeStage + availStageW * 0.5;

    const rightSafePedal = bridge.getRightSafeX(pedalY, 18);
    const leftSafePedal = safe.left + 14;
    const availPedalW = Math.max(216, rightSafePedal - leftSafePedal);
    const pedalCenter = leftSafePedal + availPedalW * 0.5;
    const spacing = Math.min(96, availPedalW * 0.325);
    pedalX = [pedalCenter - spacing, pedalCenter, pedalCenter + spacing];
  }

  function spawnRosePetals(cx, cy, count = 8) {
    const cols = ['#FB7185', '#E11D48', '#F9A8D4', '#FDE047'];
    for (let i = 0; i < count; i++) {
      if (petals.length >= 44) break;
      const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      const sp = 90 + Math.random() * 175;
      petals.push({
        x: cx + (Math.random() - 0.5) * 26,
        y: cy + (Math.random() - 0.5) * 16,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 36,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        size: 4.5 + (i % 3) * 1.8,
        col: cols[i % cols.length],
        life: 0.7 + Math.random() * 0.3,
      });
    }
  }

  return {
    playable() { return true; },
    layout(w, h) {
      bgCacheKey = '';
      computeLayout(w, h);
    },
    update(dt) {
      t += dt;
      stepHop = Math.max(0, stepHop - dt * 3.8);
      briefcaseArc = Math.max(0, briefcaseArc - dt * 3.4);
      glintTimer = Math.max(0, glintTimer - dt * 2.8);
      if (spinTimer > 0) {
        spinTimer = Math.max(0, spinTimer - dt * 2.25);
      }

      stepOffsetX += (targetStepX - stepOffsetX) * Math.min(1, dt * 15);
      poseTilt += (targetTilt - poseTilt) * Math.min(1, dt * 14);
      targetStepX *= Math.max(0, 1 - dt * 3.2);
      targetTilt *= Math.max(0, 1 - dt * 3.2);

      for (let i = 0; i < 3; i++) {
        pedalFlash[i] = Math.max(0, pedalFlash[i] - dt * 4.2);
        pedalSpring[i] = Math.max(0, pedalSpring[i] - dt * 5.2);
      }

      for (let i = 0; i < raindrops.length; i++) {
        const r = raindrops[i];
        r.y += r.spd * dt;
        r.x -= 28 * dt;
        if (r.y > pedalY + 24) {
          r.y = -14;
          r.x = (r.x + 410) % 390;
        }
      }

      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        p.life -= dt;
        if (p.life <= 0) {
          petals[i] = petals[petals.length - 1];
          petals.pop();
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 290 * dt;
        p.rot += p.vrot * dt;
      }

      juice.update(dt);
    },
    pointer(type, pt) {
      // Douyin Feed strictly obeys independent single-tap ONLY!
      if (type !== 'pointerdown') return;
      audio.unlock();
      eleganceAudio.preloadAll();

      if (hitRect(pt, ctaHitRect)) {
        eleganceAudio.playSfx('tap_flourish', 0.54, 1.0, 10);
        bridge.enterDetail();
        return;
      }

      // Cycle the 3 iconic meme dance moves on consecutive single-taps:
      // Tap 1: Left Briefcase Strut -> Tap 2: Right Rose Strut -> Tap 3: 360° Gentleman Spin (🎩 优雅! +99)
      const moveStep = taps % 3;
      taps++;
      progress.feedTaps = taps;
      stepHop = 1.0;

      if (moveStep === 0) {
        // 1. Left Briefcase Strut
        targetStepX = -18;
        targetTilt = -0.18;
        briefcaseArc = 1.0;
        pedalFlash[0] = 1.0;
        pedalSpring[0] = 1.0;
        eleganceAudio.playSfx('tap_snap', 0.50, 0.98, 10);
        juice.punch(5.5, -0.5, -1, 0.014);
        juice.ring(pedalX[0], pedalY, 64, LANE_COLORS[0]);
        juice.burst(pedalX[0], pedalY - 6, 12, ['#38BDF8', '#FDE047', '#FFFFFF'], 220, 5.5);
        juice.floatText(stageCenterX, stageFloorY - 92, '💼 左垫步甩包! +66', '#7DD3FC', 22);
      } else if (moveStep === 1) {
        // 2. Right Rose Strut
        targetStepX = 18;
        targetTilt = 0.18;
        pedalFlash[2] = 1.0;
        pedalSpring[2] = 1.0;
        eleganceAudio.playSfx('tap_snap', 0.50, 1.03, 10);
        spawnRosePetals(stageCenterX + 46, stageFloorY - 46, 9);
        juice.punch(5.5, 0.5, -1, 0.014);
        juice.ring(pedalX[2], pedalY, 64, LANE_COLORS[2]);
        juice.burst(pedalX[2], pedalY - 6, 12, ['#FB7185', '#F9A8D4', '#FDE047'], 220, 5.5);
        juice.floatText(stageCenterX, stageFloorY - 92, '💐 右垫步献花! +88', '#FDA4AF', 22);
      } else {
        // 3. 360° Gentleman Spin Climax!
        targetStepX = 0;
        targetTilt = 0;
        spinTimer = 1.0;
        glintTimer = 1.0;
        pedalFlash[1] = 1.0;
        pedalSpring[1] = 1.0;
        eleganceAudio.playSfx('tap_clap', 0.56, 1.0, 10);
        eleganceAudio.playSfx('tap_flourish', 0.52, 1.0, 10);
        spawnRosePetals(stageCenterX + 18, stageFloorY - 56, 14);
        juice.punch(7, 0, -1, 0.018);
        juice.slash(pedalX[1], pedalY, 0.35, 86, '#FDE047', 6.5, true);
        juice.ring(pedalX[1], pedalY, 82, '#FDE047');
        juice.burst(pedalX[1], pedalY - 8, 18, ['#FDE047', '#FB7185', '#FFFBEB'], 260, 6.5);
        juice.floatText(stageCenterX, stageFloorY - 96, '🎩 优雅! +99', '#FDE047', 25);
      }
    },
    draw(ctx, w, h) {
      computeLayout(w, h);
      const safe = bridge.getSafeRect();
      const cx = w * 0.5;
      const energy = sampleEnergy(t * 1.15);
      const beatFloat = t / ELEGANCE_BEAT_SEC;
      const beatFrac = beatFloat % 1;
      const beatPulse = Math.abs(Math.sin(beatFloat * Math.PI));

      // 1. Full-Viewport Rainy Gotham Alley (Left) -> Golden Pier Twilight (Right) Sky & Backdrop
      const key = `${w}|${h}`;
      if (key !== bgCacheKey) {
        bgCacheKey = key;
        skyGrad = ctx.createLinearGradient(0, 0, w * 0.35, h);
        skyGrad.addColorStop(0, '#070B1E');
        skyGrad.addColorStop(0.42, '#1A1138');
        skyGrad.addColorStop(0.76, '#141734');
        skyGrad.addColorStop(1, '#070B19');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      juice.applyShake(ctx, w, h);

      const clownSpotX = Math.max(safe.left + 58, stageCenterX - 62);
      const heroSpotX = Math.min(bridge.getRightSafeX(stageFloorY - 40, 52), stageCenterX + 46);

      // Background Gotham brick silhouette & glowing vintage ELEGANCE neon sign
      ctx.fillStyle = 'rgba(11, 15, 35, 0.72)';
      ctx.fillRect(0, stageFloorY - 126, w, 128);
      const neonY = Math.max(safe.top + 96, stageFloorY - 104);
      ctx.save();
      ctx.globalAlpha = 0.48 + energy * 0.38;
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.6;
      roundRectPath(ctx, stageCenterX - 66, neonY - 13, 132, 26, 8);
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🎩 ELEGANCE CLUB', stageCenterX, neonY + 0.5);
      ctx.restore();

      // 2. Dual Overhead Spotlights (Left Violet-Cyan Alley + Right Golden Sunset Pier)
      const leftCone = ctx.createRadialGradient(clownSpotX, stageFloorY - 95, 10, clownSpotX, stageFloorY - 16, 118);
      leftCone.addColorStop(0, `rgba(192, 132, 252, ${0.26 + energy * 0.22})`);
      leftCone.addColorStop(0.52, `rgba(56, 189, 248, ${0.14 + energy * 0.12})`);
      leftCone.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = leftCone;
      ctx.beginPath();
      ctx.moveTo(clownSpotX - 18, safe.top + 44);
      ctx.lineTo(clownSpotX + 18, safe.top + 44);
      ctx.lineTo(clownSpotX + 90, stageFloorY + 24);
      ctx.lineTo(clownSpotX - 90, stageFloorY + 24);
      ctx.closePath();
      ctx.fill();

      const rightCone = ctx.createRadialGradient(heroSpotX, stageFloorY - 92, 12, heroSpotX, stageFloorY - 12, 138);
      rightCone.addColorStop(0, `rgba(253, 224, 71, ${0.34 + energy * 0.24})`);
      rightCone.addColorStop(0.55, `rgba(251, 146, 60, ${0.16 + energy * 0.12})`);
      rightCone.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = rightCone;
      ctx.beginPath();
      ctx.moveTo(heroSpotX - 22, safe.top + 44);
      ctx.lineTo(heroSpotX + 22, safe.top + 44);
      ctx.lineTo(heroSpotX + 106, stageFloorY + 28);
      ctx.lineTo(heroSpotX - 106, stageFloorY + 28);
      ctx.closePath();
      ctx.fill();

      // Subtle evening rain streaks
      ctx.strokeStyle = `rgba(186, 230, 253, ${0.16 + energy * 0.14})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < raindrops.length; i++) {
        const r = raindrops[i];
        if (r.y < stageFloorY + 40) {
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x - 4, r.y + r.len);
        }
      }
      ctx.stroke();

      // 3. Seamless Wet-Cobblestone 3D Perspective Beat Runway (stageFloorY -> pedalY)
      const topHalfW = 78;
      const botLeft = pedalX[0] - 46;
      const botRight = pedalX[2] + 46;
      const runwayCenter = pedalX[1];
      const floorGrad = ctx.createLinearGradient(0, stageFloorY - 18, 0, pedalY + 44);
      floorGrad.addColorStop(0, 'rgba(12, 18, 42, 0.25)');
      floorGrad.addColorStop(0.24, 'rgba(9, 14, 34, 0.78)');
      floorGrad.addColorStop(1, 'rgba(7, 11, 27, 0.94)');
      ctx.fillStyle = floorGrad;
      ctx.beginPath();
      ctx.moveTo(stageCenterX - topHalfW, stageFloorY + 6);
      ctx.lineTo(stageCenterX + topHalfW, stageFloorY + 6);
      ctx.lineTo(botRight, pedalY + 34);
      ctx.lineTo(botLeft, pedalY + 34);
      ctx.closePath();
      ctx.fill();

      // Wet cobblestone puddle reflections directly under both dancers
      ctx.save();
      ctx.fillStyle = `rgba(56, 189, 248, ${0.18 + energy * 0.18})`;
      ctx.beginPath();
      ctx.ellipse(clownSpotX + stepOffsetX * 0.55, stageFloorY + 4, 36 + energy * 8, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(253, 224, 71, ${0.24 + energy * 0.22})`;
      ctx.beginPath();
      ctx.ellipse(heroSpotX + stepOffsetX, stageFloorY + 8, 45 + energy * 10, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 4. Dual-Spotlight Dancers: Lead Choreographer `惊魂小丑` + Hero `蛋小黄绅士`!
      const hopY = beatPulse * 7 + Math.sin(Math.min(1, stepHop) * Math.PI) * 16;
      const spinAng = spinTimer > 0 ? (1 - spinTimer) * Math.PI * 2 : 0;
      const spinFlip = spinTimer > 0 ? Math.cos(spinAng) : 1;
      const effScaleX = Math.abs(spinFlip) < 0.28 ? 0.28 : Math.abs(spinFlip);
      const grooveTilt = Math.sin(beatFloat * Math.PI) * 0.08 + poseTilt;

      // Left Spotlight: `惊魂小丑` holding Red Rose Bouquet
      const jx = clownSpotX + stepOffsetX * 0.68;
      const jy = stageFloorY - 44 - hopY * 0.85;
      drawSprite(ctx, assets.getHunter('clown'), jx, jy, 80, 88, {
        scaleX: effScaleX,
        rot: grooveTilt * 0.9,
        shadow: true,
      });
      drawRoseBouquet(ctx, jx + 26, jy + 8, grooveTilt + 0.22, 0.82, '#FDA4AF');

      // Right-Center Golden Spotlight: `蛋小黄绅士` (Sunglasses + Red Bowtie + Black Briefcase + Pink Roses)
      const hx = clamp(heroSpotX + stepOffsetX, safe.left + 60, bridge.getRightSafeX(stageFloorY - 38, 44));
      const hy = stageFloorY - 36 - hopY;

      if (briefcaseArc > 0.02) {
        ctx.save();
        ctx.strokeStyle = `rgba(253, 224, 71, ${briefcaseArc * 0.72})`;
        ctx.lineWidth = 4.5 * briefcaseArc;
        ctx.beginPath();
        ctx.arc(hx - 14, hy - 4, 46, Math.PI * 0.75, Math.PI * 1.48);
        ctx.stroke();
        ctx.restore();
      }

      drawSprite(ctx, assets.getEggy('yellow', 'pose'), hx, hy, 96, 96, {
        scaleX: effScaleX,
        scaleY: 1 + Math.sin(Math.min(1, stepHop) * Math.PI) * 0.06,
        rot: grooveTilt,
        shadow: true,
      });
      if (spinTimer <= 0 || Math.cos(spinAng) > -0.25) {
        drawGentlemanSunglasses(ctx, hx + grooveTilt * 14, hy - 2, 0.90, glintTimer);
      }
      const armLift = briefcaseArc * 12 + (spinTimer > 0 ? 10 : 0);
      drawBriefcase(ctx, hx - 41, hy + 10 - armLift, grooveTilt - 0.22 - briefcaseArc * 0.45, 0.90);
      drawRoseBouquet(ctx, hx + 41, hy + 5 - (spinTimer > 0 ? 9 : 0), grooveTilt + 0.24, 0.92, '#F9A8D4');

      // 5. Perspective Runway Rails, Laser Flashes, Gliding Discs & 3 Glowing Footstep Pedals
      const topY = stageFloorY + 12;
      for (let lane = 0; lane < 3; lane++) {
        const tx0 = stageCenterX - topHalfW + (topHalfW * 2 / 3) * lane;
        const tx1 = tx0 + (topHalfW * 2) / 3;
        const bx0 = pedalX[lane] - 42;
        const bx1 = pedalX[lane] + 42;

        // Subtle wet-lane neon inlay + hit flash beam
        const flashA = pedalFlash[lane];
        ctx.fillStyle = LANE_COLORS[lane];
        ctx.globalAlpha = 0.06 + flashA * 0.28;
        ctx.beginPath();
        ctx.moveTo(tx0, topY);
        ctx.lineTo(tx1, topY);
        ctx.lineTo(bx1, pedalY);
        ctx.lineTo(bx0, pedalY);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Perspective cobblestone joint lines & side rails
      for (let row = 1; row <= 4; row++) {
        const p = (row / 5) * (row / 5);
        const ry = topY + p * (pedalY - topY);
        const lx = (stageCenterX - topHalfW) + p * (botLeft - (stageCenterX - topHalfW));
        const rx = (stageCenterX + topHalfW) + p * (botRight - (stageCenterX + topHalfW));
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(lx, ry);
        ctx.lineTo(rx, ry);
        ctx.stroke();
      }

      for (let rail = 0; rail <= 3; rail++) {
        const tx = stageCenterX - topHalfW + ((topHalfW * 2) / 3) * rail;
        const bx = botLeft + ((botRight - botLeft) / 3) * rail;
        const isEdge = rail === 0 || rail === 3;
        ctx.strokeStyle = isEdge ? 'rgba(253, 224, 71, 0.62)' : 'rgba(226, 232, 240, 0.24)';
        ctx.lineWidth = isEdge ? 2.2 : 1.2;
        ctx.beginPath();
        ctx.moveTo(tx, topY);
        ctx.lineTo(bx, pedalY + 18);
        ctx.stroke();
      }

      // 3 Glowing Footstep Pedals + Converging Timing Halo on Center `🌹` Pedal!
      for (let lane = 0; lane < 3; lane++) {
        const px = pedalX[lane];
        const baseR = lane === 1 ? 33 : 29;
        const sp = pedalSpring[lane];
        const sc = sp > 0 ? (1 + Math.sin(sp * Math.PI) * 0.14) : (1 + (lane === 1 ? beatPulse * 0.04 : 0));
        const col = LANE_COLORS[lane];
        const isHot = pedalFlash[lane] > 0.25 || (lane === 1 && beatFrac > 0.72);

        ctx.save();
        ctx.translate(px, pedalY);
        ctx.scale(sc, sc);

        ctx.fillStyle = col;
        ctx.globalAlpha = isHot ? 0.36 : 0.16;
        ctx.beginPath();
        ctx.arc(0, 0, baseR + 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        ctx.fillStyle = 'rgba(11, 17, 36, 0.94)';
        ctx.beginPath();
        ctx.arc(0, 0, baseR, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = isHot ? '#FFFBEB' : col;
        ctx.lineWidth = lane === 1 ? 3.2 : 2.5;
        ctx.stroke();

        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, baseR - 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;

        ctx.font = `900 ${lane === 1 ? 20 : 17}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(PEDAL_ICONS[lane], 0, -2);

        ctx.fillStyle = isHot ? '#FFFBEB' : col;
        ctx.font = '800 10px "PingFang SC", system-ui, sans-serif';
        ctx.fillText(PEDAL_LABELS[lane], 0, baseR - 9);
        ctx.restore();
      }

      // Animated Converging Timing Halo (1.75x -> 1.0x) on Center `🌹` Pedal + Gliding Beat Discs
      const demoLanes = [1, 0, 2];
      for (let k = 0; k < demoLanes.length; k++) {
        const lane = demoLanes[k];
        const u = ((beatFloat * 0.5 + k * 0.34) % 1);
        const z = 2.38 - 1.38 * u;
        const scale = 1 / z; // 0.42 -> 1.0
        const p = (scale - 0.42) / 0.58;
        const laneTopX = stageCenterX + (lane - 1) * ((topHalfW * 2) / 3);
        const nx = laneTopX + p * (pedalX[lane] - laneTopX);
        const ny = topY + p * (pedalY - topY);
        const discR = (lane === 1 ? 24 : 20) * scale;
        drawPreviewBeatDisc(ctx, nx, ny, discR, lane);

        if (u > 0.58) {
          const rem = 1 - (u - 0.58) / 0.42; // 1 -> 0
          const baseR = lane === 1 ? 33 : 29;
          const haloR = baseR * (1 + 0.75 * rem);
          ctx.save();
          ctx.strokeStyle = rem < 0.22 ? '#FFFBEB' : LANE_COLORS[lane];
          ctx.globalAlpha = 0.35 + (1 - rem) * 0.6;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(pedalX[lane], pedalY, haloR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Rose petals layer
      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
        ctx.save();
        ctx.globalAlpha = Math.min(1, p.life * 1.8);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.col;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 6. Top Hook Header (Double-Stroked Title + Viral Challenge Hook Badge, Symmetric Safe Width)
      const titleY = safe.top + 24;
      const titleMaxW = bridge.getSymSafeWidth(titleY, 16);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 27px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(7, 10, 28, 0.96)';
      ctx.strokeText('蛋仔节奏秀：优雅永不过时', cx, titleY, titleMaxW);
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.85)';
      ctx.strokeText('蛋仔节奏秀：优雅永不过时', cx, titleY, titleMaxW);
      ctx.fillStyle = '#FEF08A';
      ctx.fillText('蛋仔节奏秀：优雅永不过时', cx, titleY, titleMaxW);

      const hookY = safe.top + 60;
      drawBadge(ctx, cx, hookY, '🎵 原曲实录卡点! 你能踩准几个【优雅】重拍?', {
        bg: 'rgba(15, 23, 42, 0.90)',
        color: '#FFFBEB',
        border: '#FDE047',
        fontSize: 13.5,
        padX: 13,
        h: 30,
        maxWidth: bridge.getSymSafeWidth(hookY, 16),
      });

      // 7. Interactive 1-Tap Finger Cue + Trial Progress Bar + Glossy Shimmer CTA Main Button
      if (taps < 3) {
        drawFeedFingerCue(
          ctx,
          runwayCenter,
          pedalY - 4,
          t,
          taps === 0 ? '点一下踩拍试跳!' : `再点${3 - taps}下解锁360°转身!`,
        );
      }

      drawFeedTrialBar(ctx, cx, ctaRect.y - 22, taps, 3, {
        idleText: '👆 点踏板试跳原曲鼓点',
        progressPrefix: '🎩 优雅舞步',
        doneText: '🔥 原曲手感觉醒! 点下方开启斗舞',
        accent: '#FDE047',
        maxWidth: bridge.getSymSafeWidth(ctaRect.y - 22, 18),
      });

      const ctaPulse = 1 + Math.sin(t * 5.6) * (taps >= 3 ? 0.042 : 0.026);
      ctx.save();
      const btnCx = ctaRect.x + ctaRect.w * 0.5;
      const btnCy = ctaRect.y + ctaRect.h * 0.5;
      ctx.translate(btnCx, btnCy);
      ctx.scale(ctaPulse, ctaPulse);
      ctx.translate(-btnCx, -btnCy);
      drawPillButton(ctx, ctaRect, '开启原曲斗舞 ▶', {
        icon: '🎩',
        shimmer: t,
        bg: '#FDE047',
        bgBottom: '#F59E0B',
        text: '#1E1B4B',
        border: '#FFFBEB',
        fontSize: 21,
      });
      ctx.restore();

      ctx.restore();
      juice.draw(ctx);
    },
    cancel() {},
  };
}
