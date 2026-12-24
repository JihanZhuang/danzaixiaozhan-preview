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
  ELEGANCE_BEAT_SEC,
  ELEGANCE_PHASE_T0,
  ELEGANCE_DURATION,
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

const BGM_GAIN = 0.92;
const DEMO_LEAD_BEATS = 2.25;
// Repeating 4-beat 83.84 BPM iconic demo phrase: Quarter Step -> Linked 8th-Note "哒·哒·咚!" -> Quarter Step
const DEMO_LOOP_BEATS = 4.0;
const DEMO_PATTERN = [
  { beat: 0.0, type: 'step', move: 'left', chain: false },
  { beat: 1.0, type: 'chain', move: 'left', chain: true },
  { beat: 1.5, type: 'chain', move: 'right', chain: true },
  { beat: 2.0, type: 'accent', move: 'spin', chain: false },
  { beat: 3.0, type: 'step', move: 'right', chain: false },
];

const MOVE_STYLES = {
  left: { icon: '💼', color: '#38BDF8', dark: '#0369A1', glow: 'rgba(56, 189, 248, 0.36)' },
  right: { icon: '💐', color: '#FB7185', dark: '#BE123C', glow: 'rgba(251, 113, 133, 0.36)' },
  spin: { icon: '🌹', color: '#FDE047', dark: '#B45309', glow: 'rgba(253, 224, 71, 0.44)' },
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function fillWithGradient(ctx, grad) {
  ctx.fillStyle = '#000000';
  ctx.fillStyle = grad;
  ctx.fill();
}

function fillRectWithGradient(ctx, grad, x, y, w, h) {
  ctx.fillStyle = '#000000';
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
}

/**
 * Shared 0ms Eager Audio Pre-Decoder stored on `progress._eleganceAudio`.
 * - Primary playback: `fetch(url).then(r => r.arrayBuffer())` + `ac.decodeAudioData()` + `src.start(0)`.
 * - HTMLAudio fallback passes `./assets/...` file path strings directly.
 * - `getHardwareTime()` compensates for WebAudio speaker output latency (`outputLatency + baseLatency`).
 */
function ensureEleganceAudio(progress, audio) {
  if (progress._eleganceAudio && progress._eleganceAudio._v2LatencySync) {
    progress._eleganceAudio.preloadAll();
    return progress._eleganceAudio;
  }

  const rawBytes = Object.create(null);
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
  let bgmTargetGain = BGM_GAIN;

  function getAc() {
    return audio?.getContext?.() || null;
  }

  function warmHtmlFallback(key) {
    const srcUrl = ELEGANCE_AUDIO_FILES[key];
    if (typeof Audio === 'undefined' || !srcUrl) return;
    if (key === 'bgm') {
      if (bgmHtml) return;
      try {
        bgmHtml = new Audio(srcUrl);
      } catch (_) {}
      return;
    }
    if (htmlPools[key]) return;
    const list = [];
    for (let i = 0; i < 4; i++) {
      try {
        list.push(new Audio(srcUrl));
      } catch (_) {}
    }
    if (list.length > 0) {
      htmlPools[key] = { list, idx: 0 };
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

  function playSfx(key, gainValue = 0.48, rate = 1.0, minGapMs = 8) {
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

  function startBgm(fromOffset = 0, targetGain = BGM_GAIN) {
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
        bgmHtml = new Audio(ELEGANCE_AUDIO_FILES.bgm);
      } catch (_) {}
    }
    if (bgmHtml) {
      try {
        bgmHtml.currentTime = clamp(fromOffset, 0, ELEGANCE_DURATION);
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
      const rawElapsed = ac.currentTime - bgmStartCtxTime;
      if (rawElapsed <= 0) return -1;
      const outLat = Math.min(0.06, ((ac.outputLatency || 0) + (ac.baseLatency || 0)) || 0.024);
      return Math.max(0, rawElapsed - outLat);
    }
    if (usingHtmlBgm && bgmHtml && !bgmHtml.paused && bgmHtml.currentTime > 0) {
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
    _v2LatencySync: true,
    buffers,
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
  const looped = ((sec % ELEGANCE_DURATION) + ELEGANCE_DURATION) % ELEGANCE_DURATION;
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

function drawFivePointStar(ctx, x, y, rOuter, rInner, color = '#78350F') {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI * 0.5 + (i * Math.PI) / 5;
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

  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -12, 6.2, Math.PI, 0);
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, -16, -12, 32, 23, 4.5);
  ctx.fill();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.8;
  ctx.stroke();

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

  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(0, 5.5, 3.3, 0, Math.PI * 2);
  ctx.fill();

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

  ctx.fillStyle = '#090D16';
  roundRectPath(ctx, -22, -16, 19, 11, 3.2);
  ctx.fill();
  roundRectPath(ctx, 3, -16, 19, 11, 3.2);
  ctx.fill();

  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-3, -12);
  ctx.lineTo(3, -12);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-18, -7.8);
  ctx.lineTo(-12, -13.8);
  ctx.moveTo(7, -7.8);
  ctx.lineTo(13, -13.8);
  ctx.stroke();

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

function drawPreviewTaikoToken(ctx, x, y, type, move, inSweetSpot) {
  const isAccent = type === 'accent';
  const isChain = type === 'chain';
  const style = MOVE_STYLES[move] || MOVE_STYLES.spin;
  const r = isAccent ? 24 : 18;

  ctx.save();
  ctx.translate(x, y);

  if (isAccent) {
    ctx.fillStyle = inSweetSpot ? 'rgba(255, 251, 235, 0.45)' : 'rgba(253, 224, 71, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.28, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#92400E';
    ctx.beginPath();
    ctx.arc(0, 2.4, r, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(0, -r * 0.28, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#FFFBEB');
    grad.addColorStop(0.54, '#FDE047');
    grad.addColorStop(1, '#D97706');
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    fillWithGradient(ctx, grad);

    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
    ctx.stroke();

    ctx.font = '900 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🌹', -2.5, 1);
    drawFivePointStar(ctx, 8, -4.5, 4.4, 2.0, '#92400E');
    ctx.restore();

    drawBadge(ctx, x, y - r - 9, '重拍', {
      bg: 'rgba(120, 53, 15, 0.94)',
      color: '#FEF08A',
      border: '#FDE047',
      fontSize: 10,
      h: 17,
      padX: 5,
    });
    return;
  }

  ctx.fillStyle = inSweetSpot ? 'rgba(255, 255, 255, 0.38)' : style.glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = style.dark;
  ctx.beginPath();
  ctx.arc(0, 2.0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = inSweetSpot ? '#FFFFFF' : style.color;
  ctx.lineWidth = isChain ? 2.8 : 2.4;
  ctx.stroke();

  if (isChain) {
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = style.color;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '900 12.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(style.icon, 0, 1);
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
  let judgeDrumPop = 0;
  let judgeBeamAlpha = 0;
  let judgeBeamColor = '#FDE047';
  const tileGlows = new Float32Array(6);
  const tileColors = ['#38BDF8', '#38BDF8', '#FDE047', '#FDE047', '#FB7185', '#FB7185'];
  const petals = [];

  const raindrops = Array.from({ length: 22 }, (_, i) => ({
    x: (i * 61) % 390,
    y: (i * 47) % 420,
    len: 11 + (i % 4) * 3.5,
    spd: 260 + (i % 5) * 34,
  }));

  let ctaRect = { x: 0, y: 0, w: 252, h: 60 };
  let ctaHitRect = { x: 0, y: 0, w: 268, h: 88 };
  let stageFloorY = 300;
  let stageCenterX = 170;
  let trackY = 425;
  let trackH = 66;
  let trackLeft = 14;
  let trackRight = 322;
  let judgeX = 88;
  let judgeR = 27;
  let bgCacheKey = '';
  let skyGrad = null;

  function computeLayout(w, h) {
    const safe = bridge.getSafeRect();
    const ctaH = 60;
    const ctaY = Math.round(Math.min(safe.bottom - ctaH - 6, h * 0.785));
    const symW = bridge.getSymSafeWidth(ctaY + ctaH * 0.5, 18);
    const bw = Math.min(268, Math.max(176, symW - 12));
    ctaRect = { x: Math.round(w * 0.5 - bw * 0.5), y: ctaY, w: bw, h: ctaH };
    // >= 88x88 compliant hit zone around CTA without eating into Taiko Groove Track
    ctaHitRect = {
      x: ctaRect.x - 10,
      y: ctaRect.y - 10,
      w: Math.max(88, ctaRect.w + 20),
      h: Math.max(88, ctaRect.h + 22),
    };

    trackH = 66;
    trackY = Math.round(ctaRect.y - 88);
    trackLeft = Math.max(12, Math.round(safe.left));
    // Strictly respect Douyin right-side 62px Avatar / Like / Comment column!
    trackRight = Math.round(Math.max(trackLeft + 210, bridge.getRightSafeX(trackY, 10)));
    judgeX = Math.round(clamp(trackLeft + 68, safe.left + 50, w * 0.25));
    judgeR = 27;

    stageFloorY = Math.round(safe.top + 88 + (trackY - trackH * 0.5 - (safe.top + 88)) * 0.66);
    const rightSafeStage = bridge.getRightSafeX(stageFloorY - 40, 22);
    const leftSafeStage = safe.left + 14;
    const availStageW = Math.max(204, rightSafeStage - leftSafeStage);
    stageCenterX = leftSafeStage + availStageW * 0.5;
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

  function lightTiles(mode) {
    if (mode === 0) {
      tileGlows[0] = 1.0; tileGlows[1] = 1.0; tileGlows[2] = 0.7;
      tileColors[0] = '#38BDF8'; tileColors[1] = '#38BDF8'; tileColors[2] = '#38BDF8';
    } else if (mode === 1) {
      tileGlows[3] = 0.7; tileGlows[4] = 1.0; tileGlows[5] = 1.0;
      tileColors[3] = '#FB7185'; tileColors[4] = '#FB7185'; tileColors[5] = '#FB7185';
    } else {
      for (let i = 0; i < 6; i++) {
        tileGlows[i] = 1.0;
        tileColors[i] = '#FDE047';
      }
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
      judgeDrumPop = Math.max(0, judgeDrumPop - dt * 5.0);
      judgeBeamAlpha = Math.max(0, judgeBeamAlpha - dt * 4.5);
      if (spinTimer > 0) {
        spinTimer = Math.max(0, spinTimer - dt * 2.25);
      }
      for (let i = 0; i < 6; i++) {
        tileGlows[i] = Math.max(0, tileGlows[i] - dt * 2.9);
      }

      stepOffsetX += (targetStepX - stepOffsetX) * Math.min(1, dt * 15);
      poseTilt += (targetTilt - poseTilt) * Math.min(1, dt * 14);
      targetStepX *= Math.max(0, 1 - dt * 3.2);
      targetTilt *= Math.max(0, 1 - dt * 3.2);

      for (let i = 0; i < raindrops.length; i++) {
        const r = raindrops[i];
        r.y += r.spd * dt;
        r.x -= 28 * dt;
        if (r.y > trackY + 24) {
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
        eleganceAudio.playSfx('tap_flourish', 0.54, 1.0, 8);
        bridge.enterDetail();
        return;
      }

      // Single-finger anywhere tap locks onto the groove, flashes PERFECT! 🎩 优雅卡点!, and choreographs Eggy & Clown!
      const moveStep = taps % 3;
      taps++;
      progress.feedTaps = taps;
      stepHop = 1.0;
      judgeDrumPop = 1.0;
      judgeBeamAlpha = 1.0;
      lightTiles(moveStep);

      juice.ring(pt.x, pt.y, 44, '#FDE047');

      if (moveStep === 0) {
        targetStepX = -18;
        targetTilt = -0.18;
        briefcaseArc = 1.0;
        judgeBeamColor = '#38BDF8';
        eleganceAudio.playSfx('tap_snap', 0.52, 0.98, 6);
        juice.punch(5.5, -0.5, -1, 0.014);
        juice.ring(judgeX, trackY, 74, '#38BDF8');
        juice.burst(judgeX, trackY, 14, ['#38BDF8', '#FDE047', '#FFFFFF'], 225, 5.5);
        juice.floatText(stageCenterX, stageFloorY - 94, 'PERFECT! 🎩 优雅卡点!', '#FDE047', 22);
      } else if (moveStep === 1) {
        targetStepX = 18;
        targetTilt = 0.18;
        judgeBeamColor = '#FB7185';
        eleganceAudio.playSfx('tap_snap', 0.52, 1.03, 6);
        spawnRosePetals(stageCenterX + 42, stageFloorY - 46, 10);
        juice.punch(5.5, 0.5, -1, 0.014);
        juice.ring(judgeX, trackY, 74, '#FB7185');
        juice.burst(judgeX, trackY, 14, ['#FB7185', '#F9A8D4', '#FDE047'], 225, 5.5);
        juice.floatText(stageCenterX, stageFloorY - 94, 'PERFECT! 💐 玫瑰卡点!', '#FDA4AF', 22);
      } else {
        targetStepX = 0;
        targetTilt = 0;
        spinTimer = 1.0;
        glintTimer = 1.0;
        judgeBeamColor = '#FDE047';
        eleganceAudio.playSfx('tap_clap', 0.58, 1.0, 6);
        eleganceAudio.playSfx('tap_flourish', 0.52, 1.0, 6);
        spawnRosePetals(stageCenterX + 14, stageFloorY - 56, 16);
        juice.punch(7, 0, -1, 0.018);
        juice.slash(judgeX, trackY, 0.35, 92, '#FDE047', 6.8, true);
        juice.ring(judgeX, trackY, 90, '#FDE047');
        juice.burst(judgeX, trackY, 20, ['#FDE047', '#FB7185', '#FFFBEB'], 265, 6.5);
        juice.floatText(stageCenterX, stageFloorY - 98, 'PERFECT! 🎩 优雅重拍!', '#FDE047', 24);
      }
    },
    draw(ctx, w, h) {
      computeLayout(w, h);
      const safe = bridge.getSafeRect();
      const cx = w * 0.5;
      const energy = sampleEnergy(t + ELEGANCE_PHASE_T0);
      const beatFloat = t / ELEGANCE_BEAT_SEC;
      const beatFrac = beatFloat % 1;
      const beatPulse = Math.abs(Math.sin(beatFloat * Math.PI));

      // 1. Full-Viewport Rainy Gotham Alley (Left) -> Golden Pier Twilight (Right) Sky
      const key = `${w}|${h}`;
      if (key !== bgCacheKey) {
        bgCacheKey = key;
        skyGrad = ctx.createLinearGradient(0, 0, w * 0.35, h);
        skyGrad.addColorStop(0, '#070B1E');
        skyGrad.addColorStop(0.42, '#1A1138');
        skyGrad.addColorStop(0.76, '#141734');
        skyGrad.addColorStop(1, '#070B19');
      }
      fillRectWithGradient(ctx, skyGrad, 0, 0, w, h);

      ctx.save();
      juice.applyShake(ctx, w, h);

      const clownSpotX = Math.max(safe.left + 54, stageCenterX - 58);
      const heroSpotX = Math.min(bridge.getRightSafeX(stageFloorY - 40, 50), stageCenterX + 46);

      // Background Gotham brick silhouette & glowing vintage ELEGANCE neon sign
      ctx.fillStyle = 'rgba(11, 15, 35, 0.70)';
      ctx.fillRect(0, stageFloorY - 122, w, 126);
      const neonY = Math.max(safe.top + 96, stageFloorY - 104);
      ctx.save();
      ctx.globalAlpha = 0.50 + energy * 0.38;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      roundRectPath(ctx, stageCenterX - 68, neonY - 13, 136, 26, 8);
      ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.font = '900 11.5px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🎩 ELEGANCE 83.8', stageCenterX, neonY + 0.5);
      ctx.restore();

      // 2. Dual Overhead Spotlights
      const leftCone = ctx.createRadialGradient(clownSpotX, stageFloorY - 92, 10, clownSpotX, stageFloorY - 12, 118);
      leftCone.addColorStop(0, `rgba(192, 132, 252, ${0.26 + energy * 0.22})`);
      leftCone.addColorStop(0.52, `rgba(56, 189, 248, ${0.14 + energy * 0.12})`);
      leftCone.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.beginPath();
      ctx.moveTo(clownSpotX - 18, safe.top + 44);
      ctx.lineTo(clownSpotX + 18, safe.top + 44);
      ctx.lineTo(clownSpotX + 88, stageFloorY + 26);
      ctx.lineTo(clownSpotX - 88, stageFloorY + 26);
      ctx.closePath();
      fillWithGradient(ctx, leftCone);

      const rightCone = ctx.createRadialGradient(heroSpotX, stageFloorY - 90, 12, heroSpotX, stageFloorY - 10, 136);
      rightCone.addColorStop(0, `rgba(253, 224, 71, ${0.34 + energy * 0.24})`);
      rightCone.addColorStop(0.55, `rgba(251, 146, 60, ${0.16 + energy * 0.12})`);
      rightCone.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.beginPath();
      ctx.moveTo(heroSpotX - 22, safe.top + 44);
      ctx.lineTo(heroSpotX + 22, safe.top + 44);
      ctx.lineTo(heroSpotX + 104, stageFloorY + 28);
      ctx.lineTo(heroSpotX - 104, stageFloorY + 28);
      ctx.closePath();
      fillWithGradient(ctx, rightCone);

      // Evening rain streaks
      ctx.strokeStyle = `rgba(186, 230, 253, ${0.16 + energy * 0.14})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < raindrops.length; i++) {
        const r = raindrops[i];
        if (r.y < stageFloorY + 34) {
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x - 4, r.y + r.len);
        }
      }
      ctx.stroke();

      // 3. Stepping-Stone Beat Tiles Under Both Dancers' Shoes (pulsing at 83.84 BPM!)
      const tileLeft = trackLeft + 4;
      const tileRight = trackRight - 4;
      const tileSpanTop = (tileRight - tileLeft) - 18;
      const tileSpanBot = tileRight - tileLeft;
      const tileTopX = tileLeft + 9;
      const tileTopY = stageFloorY + 4;
      const tileBotY = stageFloorY + 25;
      const onBeatFlash = Math.pow(Math.max(0, 1 - beatFrac * 2.2), 2);
      const waveIdx = Math.floor((beatFloat % 6));

      for (let i = 0; i < 6; i++) {
        const f0 = i / 6;
        const f1 = (i + 1) / 6;
        const tx0 = tileTopX + f0 * tileSpanTop + 1.8;
        const tx1 = tileTopX + f1 * tileSpanTop - 1.8;
        const bx0 = tileLeft + f0 * tileSpanBot + 1.8;
        const bx1 = tileLeft + f1 * tileSpanBot - 1.8;
        const glow = tileGlows[i];
        const col = glow > 0.08 ? tileColors[i] : (i < 2 ? '#38BDF8' : (i > 3 ? '#FB7185' : '#FDE047'));
        const pulseA = (i === waveIdx ? onBeatFlash * 0.40 : onBeatFlash * 0.16) + energy * 0.12;

        ctx.fillStyle = 'rgba(10, 15, 34, 0.85)';
        ctx.beginPath();
        ctx.moveTo(tx0, tileTopY);
        ctx.lineTo(tx1, tileTopY);
        ctx.lineTo(bx1, tileBotY);
        ctx.lineTo(bx0, tileBotY);
        ctx.closePath();
        ctx.fill();

        ctx.save();
        ctx.globalAlpha = clamp(0.10 + pulseA + glow * 0.56, 0.10, 0.82);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(tx0, tileTopY);
        ctx.lineTo(tx1, tileTopY);
        ctx.lineTo(bx1, tileBotY);
        ctx.lineTo(bx0, tileBotY);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.globalAlpha = clamp(0.28 + onBeatFlash * 0.34 + glow * 0.7, 0.24, 1.0);
        ctx.strokeStyle = glow > 0.3 ? '#FFFBEB' : col;
        ctx.lineWidth = glow > 0.2 ? 2.0 : 1.2;
        ctx.beginPath();
        ctx.moveTo(tx0, tileTopY);
        ctx.lineTo(tx1, tileTopY);
        ctx.lineTo(bx1, tileBotY);
        ctx.lineTo(bx0, tileBotY);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }

      // Wet cobblestone puddle reflections under dancers
      ctx.save();
      ctx.fillStyle = `rgba(56, 189, 248, ${0.18 + energy * 0.18})`;
      ctx.beginPath();
      ctx.ellipse(clownSpotX + stepOffsetX * 0.55, stageFloorY + 10, 33 + energy * 7, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(253, 224, 71, ${0.24 + energy * 0.22})`;
      ctx.beginPath();
      ctx.ellipse(heroSpotX + stepOffsetX, stageFloorY + 12, 42 + energy * 9, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 4. Dual-Spotlight Dancers (`惊魂小丑` + `蛋小黄绅士`)
      const hopY = beatPulse * 6.5 + Math.sin(Math.min(1, stepHop) * Math.PI) * 15;
      const spinAng = spinTimer > 0 ? (1 - spinTimer) * Math.PI * 2 : 0;
      const spinFlip = spinTimer > 0 ? Math.cos(spinAng) : 1;
      const effScaleX = Math.abs(spinFlip) < 0.28 ? 0.28 : Math.abs(spinFlip);
      const grooveTilt = Math.sin(beatFloat * Math.PI) * 0.08 + poseTilt;

      const jx = clownSpotX + stepOffsetX * 0.68;
      const jy = stageFloorY - 40 - hopY * 0.85;
      drawSprite(ctx, assets.getHunter('clown'), jx, jy, 78, 86, {
        scaleX: effScaleX,
        rot: grooveTilt * 0.9,
        shadow: true,
      });
      drawRoseBouquet(ctx, jx + 25, jy + 8, grooveTilt + 0.22, 0.80, '#FDA4AF');

      const hx = clamp(heroSpotX + stepOffsetX, safe.left + 58, bridge.getRightSafeX(stageFloorY - 38, 46));
      const hy = stageFloorY - 34 - hopY;

      if (briefcaseArc > 0.02) {
        ctx.save();
        ctx.strokeStyle = `rgba(253, 224, 71, ${briefcaseArc * 0.76})`;
        ctx.lineWidth = 4.5 * briefcaseArc;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(hx - 14, hy - 4, 45, Math.PI * 0.75, Math.PI * 1.48);
        ctx.stroke();
        ctx.restore();
      }

      drawSprite(ctx, assets.getEggy('yellow', 'pose'), hx, hy, 92, 92, {
        scaleX: effScaleX,
        scaleY: 1 + Math.sin(Math.min(1, stepHop) * Math.PI) * 0.06,
        rot: grooveTilt,
        shadow: true,
      });
      if (spinTimer <= 0 || Math.cos(spinAng) > -0.25) {
        drawGentlemanSunglasses(ctx, hx + grooveTilt * 14, hy - 2, 0.88, glintTimer);
      }
      const armLift = briefcaseArc * 12 + (spinTimer > 0 ? 10 : 0);
      drawBriefcase(ctx, hx - 39, hy + 10 - armLift, grooveTilt - 0.22 - briefcaseArc * 0.45, 0.88);
      drawRoseBouquet(ctx, hx + 39, hy + 5 - (spinTimer > 0 ? 9 : 0), grooveTilt + 0.24, 0.90, '#F9A8D4');

      // 5. Horizontal Taiko Groove Track + Glowing Target Ring (`judgeX`) + Shrinking Halo!
      const trackTop = trackY - trackH * 0.5;
      const trackW = trackRight - trackLeft;
      const noteSpawnRight = trackRight - 14;
      const spanX = Math.max(90, noteSpawnRight - judgeX);

      if (judgeBeamAlpha > 0.01) {
        ctx.save();
        const beamGrad = ctx.createLinearGradient(0, trackY + 34, 0, stageFloorY);
        beamGrad.addColorStop(0, 'rgba(253, 224, 71, 0)');
        beamGrad.addColorStop(0.4, judgeBeamColor);
        beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.globalAlpha = judgeBeamAlpha * 0.34;
        fillRectWithGradient(ctx, beamGrad, judgeX - 18, stageFloorY, 36, trackY + 34 - stageFloorY);
        ctx.restore();
      }

      // Dark-velvet & gold-trimmed horizontal staff (cleanly inside rightSafeX!)
      ctx.fillStyle = 'rgba(4, 7, 20, 0.55)';
      roundRectPath(ctx, trackLeft, trackTop + 4, trackW, trackH, 20);
      ctx.fill();

      const staffGrad = ctx.createLinearGradient(0, trackTop, 0, trackTop + trackH);
      staffGrad.addColorStop(0, 'rgba(15, 23, 46, 0.95)');
      staffGrad.addColorStop(0.5, 'rgba(9, 13, 31, 0.97)');
      staffGrad.addColorStop(1, 'rgba(17, 24, 49, 0.95)');
      roundRectPath(ctx, trackLeft, trackTop, trackW, trackH, 20);
      fillWithGradient(ctx, staffGrad);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      for (let s = -1; s <= 1; s++) {
        const sy = trackY + s * 15;
        ctx.beginPath();
        ctx.moveTo(judgeX, sy);
        ctx.lineTo(noteSpawnRight, sy);
        ctx.stroke();
      }

      ctx.strokeStyle = taps >= 3 ? '#FDE047' : 'rgba(253, 224, 71, 0.72)';
      ctx.lineWidth = taps >= 3 ? 2.6 : 2.0;
      roundRectPath(ctx, trackLeft, trackTop, trackW, trackH, 20);
      ctx.stroke();

      // Scrolling 83.84 BPM Vertical Beat Grid Lines into `judgeX`!
      const baseBeat = Math.floor(beatFloat);
      for (let gb = baseBeat; gb <= baseBeat + 3; gb++) {
        const remBeats = gb - beatFloat;
        if (remBeats < -0.1 || remBeats > DEMO_LEAD_BEATS) continue;
        const bx = judgeX + (remBeats / DEMO_LEAD_BEATS) * spanX;
        if (bx < trackLeft + 16 || bx > noteSpawnRight) continue;
        const isStrong = gb % 2 === 0;
        ctx.strokeStyle = isStrong ? 'rgba(253, 224, 71, 0.38)' : 'rgba(186, 230, 253, 0.18)';
        ctx.lineWidth = isStrong ? 1.8 : 1.1;
        ctx.beginPath();
        ctx.moveTo(bx, trackTop + 7);
        ctx.lineTo(bx, trackTop + trackH - 7);
        ctx.stroke();
      }

      // Glowing Double-Ring Target Judgment Drum at `(judgeX, trackY)`!
      const drumScale = 1 + beatPulse * 0.045 + Math.sin(judgeDrumPop * Math.PI) * 0.15;
      ctx.save();
      ctx.translate(judgeX, trackY);
      ctx.scale(drumScale, drumScale);

      ctx.fillStyle = judgeDrumPop > 0.2 ? 'rgba(253, 224, 71, 0.38)' : `rgba(253, 224, 71, ${0.15 + energy * 0.16})`;
      ctx.beginPath();
      ctx.arc(0, 0, judgeR + 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
      ctx.beginPath();
      ctx.arc(0, 0, judgeR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = judgeDrumPop > 0.25 ? '#FFFBEB' : '#FDE047';
      ctx.lineWidth = 3.2;
      ctx.stroke();

      ctx.strokeStyle = judgeDrumPop > 0.25 ? judgeBeamColor : 'rgba(254, 240, 138, 0.60)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, judgeR - 6, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(254, 240, 138, 0.80)';
      ctx.font = '900 10px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('卡点', 0, 0.5);
      ctx.restore();

      // Auto-Animated 83.84 BPM Groove Stream + Linked Energy Bars (`●━━●━━★`) + Shrinking Timing Halo!
      const loopPos = ((beatFloat % DEMO_LOOP_BEATS) + DEMO_LOOP_BEATS) % DEMO_LOOP_BEATS;
      const demoInstances = [];
      let closestRemBeats = 99;
      let closestColor = '#FDE047';

      for (let cycle = -1; cycle <= 1; cycle++) {
        for (let i = 0; i < DEMO_PATTERN.length; i++) {
          const item = DEMO_PATTERN[i];
          const remBeats = (item.beat + cycle * DEMO_LOOP_BEATS) - loopPos;
          if (remBeats >= 0 && remBeats < closestRemBeats) {
            closestRemBeats = remBeats;
            closestColor = item.type === 'accent' ? '#FDE047' : MOVE_STYLES[item.move].color;
          }
          if (remBeats < -0.08 || remBeats > DEMO_LEAD_BEATS + 0.35) continue;
          const nx = judgeX + (remBeats / DEMO_LEAD_BEATS) * spanX;
          demoInstances.push({
            cycle,
            idx: i,
            item,
            remBeats,
            nx,
          });
        }
      }

      // Shrinking Timing Halo around `(judgeX, trackY)` synced to the real 83.84 BPM note arrival!
      if (closestRemBeats <= 0.72) {
        const remNorm = clamp(closestRemBeats / 0.72, 0, 1);
        const haloR = judgeR + 23 * remNorm;
        const isLocked = remNorm <= 0.16;
        ctx.save();
        ctx.strokeStyle = isLocked ? '#FFFBEB' : closestColor;
        ctx.globalAlpha = 0.36 + (1 - remNorm) * 0.62;
        ctx.lineWidth = isLocked ? 3.5 : 2.6;
        ctx.beginPath();
        ctx.arc(judgeX, trackY, haloR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw `●━━●━━★` golden-cyan energy connector bars between linked 8th-notes
      for (let k = 0; k < demoInstances.length - 1; k++) {
        const a = demoInstances[k];
        const b = demoInstances[k + 1];
        if (a.cycle === b.cycle && a.item.chain && b.idx === a.idx + 1) {
          const x1 = clamp(a.nx, judgeX, noteSpawnRight);
          const x2 = clamp(b.nx, judgeX, noteSpawnRight);
          if (x2 > x1 + 3) {
            ctx.save();
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
            ctx.lineWidth = 10;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(x1, trackY);
            ctx.lineTo(x2, trackY);
            ctx.stroke();

            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(x1, trackY);
            ctx.lineTo(x2, trackY);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // Draw visible Taiko drum tokens right-to-left
      for (let k = demoInstances.length - 1; k >= 0; k--) {
        const inst = demoInstances[k];
        if (inst.nx < trackLeft + 18 || inst.nx > noteSpawnRight) continue;
        drawPreviewTaikoToken(
          ctx,
          inst.nx,
          trackY,
          inst.item.type,
          inst.item.move,
          Math.abs(inst.remBeats) <= 0.11,
        );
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

      // 6. Top Hook Header (Double-Stroked Title + Hook Badge, Symmetric Safe Width)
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
      drawBadge(ctx, cx, hookY, '🎵 单指全屏卡点! 盯准左环踩准【优雅】重拍', {
        bg: 'rgba(15, 23, 42, 0.90)',
        color: '#FFFBEB',
        border: '#FDE047',
        fontSize: 13.5,
        padX: 13,
        h: 30,
        maxWidth: bridge.getSymSafeWidth(hookY, 16),
      });

      // 7. Interactive 1-Tap Finger Cue near `judgeX` + Trial Progress Bar + Shimmer CTA Button
      if (taps < 3) {
        const cueX = clamp(judgeX + 18, safe.left + 72, trackRight - 84);
        drawFeedFingerCue(
          ctx,
          cueX,
          trackY - 6,
          t,
          taps === 0 ? '点一下卡点试跳!' : `再点${3 - taps}下解锁360°重拍!`,
        );
      }

      drawFeedTrialBar(ctx, cx, ctaRect.y - 22, taps, 3, {
        idleText: '👆 点画面任意处试跳鼓点',
        progressPrefix: '🎩 优雅卡点',
        doneText: '🔥 原曲手感觉醒! 点下方开启卡点',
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
      drawPillButton(ctx, ctaRect, '开启原曲卡点 ▶', {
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
