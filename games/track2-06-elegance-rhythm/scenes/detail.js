import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  drawCachedBg,
  roundRectPath,
  hitRect,
  drawSprite,
  drawPillButton,
  drawFeedFingerCue,
  drawBadge,
  drawCashOutChip,
  drawResultCard,
  createJuice,
} from '../../../shared/canvas-ui.js';
import {
  CROATIAN_BEAT_SEC,
  CROATIAN_HALF_BEAT_SEC,
  CROATIAN_PHASE_T0,
  CROATIAN_DURATION,
  CROATIAN_ENERGY,
  CROATIAN_EASY_3K,
  CROATIAN_MASTER_3K,
} from '../beatmap.js';

const CROATIAN_AUDIO_FILES = {
  tap_clap: './assets/tap_clap.mp3',          // Crisp Crystal Percussion L
  tap_snap: './assets/tap_snap.mp3',          // Crisp Crystal Percussion M
  tap_brush: './assets/tap_brush.mp3',        // Crisp Crystal Percussion R
  tap_flourish: './assets/tap_flourish.mp3',  // Diamond Glissando Shimmer
  bgm: './assets/elegance_bgm.mp3',           // Authentic 03:29 Maksim Croatian Rhapsody (BV1eX4y187UZ)
};
const CROATIAN_AUDIO_KEYS = ['tap_clap', 'tap_snap', 'tap_brush', 'tap_flourish', 'bgm'];

const BGM_GAIN = 0.96;
const LANE_COUNT = 3; // 3-Key Ergonomic Portrait Concert Piano: 左琴键 | 中琴键 | 右琴键
const KEY_LABELS = ['左键 ♪', '中键 ♫', '右键 ♬'];

const Z_FAR = 2.68;
const Z_NEAR = 1.0;

const DIFF_PRESETS = {
  easy: {
    id: 'easy',
    label: `🎹 钢琴跟弹 (${CROATIAN_EASY_3K.length}音)`,
    leadSec: 1.18,
    perfectWin: 0.115,
    greatWin: 0.195,
    goodWin: 0.265,
    missAfter: 0.270,
    goodKeepsCombo: true,
    chart: CROATIAN_EASY_3K,
  },
  master: {
    id: 'master',
    label: `🔥 马克西姆原速 (${CROATIAN_MASTER_3K.length}音)`,
    leadSec: 0.96,
    perfectWin: 0.092,
    greatWin: 0.165,
    goodWin: 0.230,
    missAfter: 0.235,
    goodKeepsCombo: false,
    chart: CROATIAN_MASTER_3K,
  },
};

const ACT_INFO = {
  1: {
    label: 'I. 落日序章 (C小调)',
    skyTop: '#FFF7E8',
    skyMid: '#FDE3B8',
    skyBot: '#E8C590',
    banner: '🌅 第一乐章 · 亚得里亚落日序章!',
  },
  2: {
    label: 'II. 珊瑚风暴 (八度连奏)',
    skyTop: '#FFE4C4',
    skyMid: '#F9A875',
    skyBot: '#D96B52',
    banner: '🔥 第二乐章 · 亚得里亚珊瑚风暴开启!',
  },
  3: {
    label: '👑 III. 升C#辉煌终章',
    skyTop: '#FEF08A',
    skyMid: '#F59E0B',
    skyBot: '#9F1239',
    banner: '👑 终章降临 · 升C#调辉煌狂想!',
  },
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function formatMMSS(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function ensureCroatianAudio(progress, audio) {
  if (progress._croatianAudio && progress._croatianAudio._v3Croatian) {
    progress._croatianAudio.preloadAll();
    return progress._croatianAudio;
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
    const srcUrl = CROATIAN_AUDIO_FILES[key];
    if (typeof Audio === 'undefined' || !srcUrl) return;
    if (key === 'bgm') {
      if (bgmHtml) return;
      try { bgmHtml = new Audio(srcUrl); } catch (_) {}
      return;
    }
    if (htmlPools[key]) return;
    const list = [];
    for (let i = 0; i < 4; i++) {
      try { list.push(new Audio(srcUrl)); } catch (_) {}
    }
    if (list.length > 0) htmlPools[key] = { list, idx: 0 };
  }

  function decodeKey(key, arr) {
    if (!arr || buffers[key] || decoding[key]) return;
    const ac = getAc();
    if (!ac) return;
    decoding[key] = true;
    ac.decodeAudioData(arr.slice(0))
      .then((buf) => { if (buf) buffers[key] = buf; })
      .catch(() => {})
      .finally(() => { decoding[key] = false; });
  }

  function prefetchKey(key) {
    if (buffers[key]) return;
    if (rawBytes[key]) {
      decodeKey(key, rawBytes[key]);
      return;
    }
    if (fetching[key] || typeof fetch !== 'function') return;
    const url = CROATIAN_AUDIO_FILES[key];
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
      .finally(() => { fetching[key] = false; });
  }

  function preloadAll() {
    for (let i = 0; i < CROATIAN_AUDIO_KEYS.length; i++) {
      prefetchKey(CROATIAN_AUDIO_KEYS[i]);
    }
  }

  function playSfx(key, gainValue = 0.50, rate = 1.0, minGapMs = 10) {
    if (!audio || audio.muted || !audio.unlocked) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - (lastPlayedAt[key] || 0) < minGapMs) return;
    lastPlayedAt[key] = now;

    const vol = clamp(gainValue, 0, 1.0);
    const clampedRate = clamp(rate, 0.75, 1.40);
    const ac = getAc();

    if (ac) {
      try { if (typeof ac.resume === 'function') ac.resume(); } catch (_) {}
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

  function stopBgm() {
    if (bgmSource) {
      try { bgmSource.stop(); } catch (_) {}
      try { bgmSource.disconnect(); } catch (_) {}
      bgmSource = null;
    }
    if (bgmGain) {
      try { bgmGain.disconnect(); } catch (_) {}
      bgmGain = null;
    }
    if (bgmHtml) {
      try { bgmHtml.pause(); } catch (_) {}
    }
    usingHtmlBgm = false;
  }

  function startBgm(offsetSec = 0) {
    stopBgm();
    if (!audio || !audio.unlocked) return false;
    const safeOffset = clamp(offsetSec, 0, CROATIAN_DURATION - 0.05);
    const ac = getAc();
    if (ac && buffers.bgm) {
      try {
        if (typeof ac.resume === 'function') ac.resume();
        const src = ac.createBufferSource();
        const gain = ac.createGain();
        src.buffer = buffers.bgm;
        bgmTargetGain = BGM_GAIN;
        gain.gain.value = audio.muted ? 0 : bgmTargetGain;
        src.connect(gain);
        gain.connect(ac.destination);
        const startOffset = Math.min(safeOffset, Math.max(0, buffers.bgm.duration - 0.02));
        src.start(0, startOffset);
        bgmSource = src;
        bgmGain = gain;
        bgmStartCtxTime = ac.currentTime - startOffset;
        usingHtmlBgm = false;
        return true;
      } catch (_) {}
    }

    warmHtmlFallback('bgm');
    if (bgmHtml) {
      try {
        bgmHtml.loop = false;
        bgmHtml.currentTime = safeOffset;
        bgmHtml.volume = audio.muted ? 0 : BGM_GAIN;
        const p = bgmHtml.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
        usingHtmlBgm = true;
        return true;
      } catch (_) {}
    }
    prefetchKey('bgm');
    return false;
  }

  function syncMute() {
    const muted = !!(audio && audio.muted);
    if (bgmGain) {
      try { bgmGain.gain.value = muted ? 0 : bgmTargetGain; } catch (_) {}
    }
    if (bgmHtml && usingHtmlBgm) {
      try { bgmHtml.volume = muted ? 0 : BGM_GAIN; } catch (_) {}
    }
  }

  function isBgmReady() { return !!buffers.bgm; }

  function isBgmActive() {
    if (bgmSource) return true;
    if (usingHtmlBgm && bgmHtml && !bgmHtml.paused) return true;
    return false;
  }

  function getHardwareTime() {
    const ac = getAc();
    if (bgmSource && ac && Number.isFinite(ac.currentTime) && ac.currentTime > bgmStartCtxTime) {
      const outLat = (typeof ac.outputLatency === 'number' ? ac.outputLatency : 0)
        + (typeof ac.baseLatency === 'number' ? ac.baseLatency : 0);
      return Math.max(0, ac.currentTime - bgmStartCtxTime - Math.min(0.12, outLat));
    }
    if (usingHtmlBgm && bgmHtml && !bgmHtml.paused && Number.isFinite(bgmHtml.currentTime)) {
      return bgmHtml.currentTime;
    }
    return -1;
  }

  preloadAll();

  const bank = {
    _v3Croatian: true,
    preloadAll,
    playSfx,
    startBgm,
    stopBgm,
    syncMute,
    isBgmReady,
    isBgmActive,
    getHardwareTime,
  };
  progress._croatianAudio = bank;
  return bank;
}

function sampleRealEnergy(sec) {
  const idx = clamp(Math.round(sec * 20), 0, CROATIAN_ENERGY.length - 1);
  return (CROATIAN_ENERGY[idx] || 0) / 100;
}

function drawFivePointStar(ctx, cx, cy, outerR, innerR, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = -Math.PI * 0.5 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function fillQuad(ctx, x0Top, x1Top, yTop, x1Bot, x0Bot, yBot, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x0Top, yTop);
  ctx.lineTo(x1Top, yTop);
  ctx.lineTo(x1Bot, yBot);
  ctx.lineTo(x0Bot, yBot);
  ctx.closePath();
  ctx.fill();
}

function drawConcertGrandPiano(ctx, cx, cy, scale = 1, keyFlash = 0, activeLane = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 15, 52, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Open grand lid with crimson concert lining
  ctx.fillStyle = '#881337';
  ctx.beginPath();
  ctx.moveTo(-42, -6);
  ctx.lineTo(32, -33);
  ctx.lineTo(38, -4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0B1120';
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-44, -5);
  ctx.lineTo(30, -35);
  ctx.lineTo(34, -29);
  ctx.lineTo(-40, -1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden lid prop rod
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(23, -26);
  ctx.lineTo(30, -3);
  ctx.stroke();

  // Piano body
  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, -46, -4, 92, 20, 6);
  ctx.fill();
  ctx.strokeStyle = keyFlash > 0.25 ? '#FEF08A' : '#FACC15';
  ctx.lineWidth = 1.7;
  ctx.stroke();

  // Keyboard bed
  ctx.fillStyle = '#F8FAFC';
  roundRectPath(ctx, -38, 2.5, 76, 9, 2);
  ctx.fill();

  // Highlight struck register (left/mid/right)
  if (keyFlash > 0.08) {
    const segW = 24;
    const segX = -37 + activeLane * 25;
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(segX, 2.5, segW, 9);
  }

  ctx.fillStyle = '#090D16';
  for (let i = -33; i <= 31; i += 6) {
    if ((i + 36) % 18 === 12) continue;
    ctx.fillRect(i, 2.5, 3.2, 5.4);
  }
  ctx.restore();
}

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  assets.getEggy('black', 'std');
  assets.getEggy('black', 'pose');
  assets.getEggy('pink', 'std');
  assets.getEggy('pink', 'pose');
  assets.getEggy('yellow', 'std');
  assets.getEggy('yellow', 'pose');
  assets.getEggy('red', 'pose');
  assets.getEggy('green', 'happy');

  const croatianAudio = ensureCroatianAudio(progress, audio);
  const juice = createJuice();

  let viewW = 390;
  let viewH = 844;
  let layoutReady = false;

  let diffKey = progress.eleganceDiff === 'master' ? 'master' : 'easy';

  // Phase: 'ready' -> 'playing' -> 'finishing' (1.1s curtain-call fireworks) -> 'over'
  let phase = 'ready';
  let finishTimer = 0;
  let earlyFinish = false;
  let uiTime = 0;
  let songTime = 0;
  let bgmStarted = false;
  let currentAct = 1;

  // Score, Combo & FEVER
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let perfectCount = 0;
  let greatCount = 0;
  let goodCount = 0;
  let missCount = 0;
  let feverGauge = 0;
  let feverTimer = 0;

  let centerJudge = { text: '', sub: '', color: '#FDE047', border: '#FFFBEB', timer: 0, pop: 0 };
  let comboPop = 0;
  let stageBanner = { text: '', color: '#FDE047', timer: 0 };

  // Note states: 0 = pending, 1 = holding, 2 = hit/done, 3 = missed
  let activeChart = DIFF_PRESETS[diffKey].chart;
  let noteStates = new Uint8Array(activeChart.length);
  let holdTickTimers = new Float32Array(activeChart.length);
  let holdElapsed = new Float32Array(activeChart.length);

  // 3-Lane visual & pointer state
  const laneFlash = [0, 0, 0];
  const laneFlashGold = [false, false, false];
  const laneKeyPress = [0, 0, 0];
  const laneHitPop = [0, 0, 0];
  const activePointers = new Map(); // pointerId -> { lane, lastX }

  // Scheduled golden glissando cascade steps [{ timeLeft, lane }]
  const glissQueue = [];

  // Stage Eggy Concert Orchestra State
  let pianistBounce = 0;
  let pianistLane = 1;
  let pianistShiftX = 0;
  let maestroPoseTimer = 0;
  let grandSpinTimer = 0;
  let stageFlash = 0;

  const sparks = [];

  // UI Hitboxes
  let soundRect = { x: 340, y: 18, w: 44, h: 44 };
  let cashOutRect = null;
  let diffPillRects = [
    { x: 24, y: 80, w: 146, h: 32 },
    { x: 178, y: 80, w: 146, h: 32 },
  ];
  let startBtnRect = { x: 65, y: 520, w: 260, h: 58 };
  let resultBtnRect = null;
  let resultExtraBtnRect = null;

  function getPreset() {
    return DIFF_PRESETS[diffKey] || DIFF_PRESETS.easy;
  }

  function getHighwayMetrics() {
    const safe = bridge.getSafeRect();
    const cx = viewW * 0.5;
    const headerTop = safe.top + 52;
    const availH = Math.max(380, safe.bottom - headerTop);

    const vanishY = Math.round(headerTop + clamp(availH * 0.24, 108, 148));
    const keyPadH = 58;
    const judgeY = Math.round(safe.bottom - keyPadH - 20);
    const keyBottomY = judgeY + keyPadH;

    const botHalfW = Math.min(viewW * 0.462, safe.width * 0.486);
    const topHalfW = botHalfW * (Z_NEAR / Z_FAR);

    return {
      safe,
      cx,
      headerTop,
      vanishY,
      judgeY,
      keyPadH,
      keyBottomY,
      topHalfW,
      botHalfW,
      runwayH: Math.max(200, judgeY - vanishY),
    };
  }

  function projectNorm(norm, m) {
    const clampedNorm = clamp(norm, -0.05, 1.16);
    const z = Math.max(0.72, Z_FAR + (Z_NEAR - Z_FAR) * clampedNorm);
    const invFar = 1 / Z_FAR;
    const invNear = 1 / Z_NEAR;
    const p = ((1 / z) - invFar) / (invNear - invFar);
    const y = m.vanishY + m.runwayH * p;
    const halfW = m.topHalfW + (m.botHalfW - m.topHalfW) * p;
    const scale = halfW / m.botHalfW;
    return { p, y, halfW, scale };
  }

  function laneEdgesAt(lane, proj, m) {
    const leftEdge = m.cx - proj.halfW;
    const laneW = (proj.halfW * 2) / LANE_COUNT;
    const x0 = leftEdge + lane * laneW;
    const x1 = x0 + laneW;
    return { x0, x1, cx: (x0 + x1) * 0.5, w: laneW };
  }

  function xToLane(px, m) {
    const left = m.cx - m.botHalfW;
    const rel = (px - left) / Math.max(1, m.botHalfW * 2);
    return clamp(Math.floor(rel * LANE_COUNT), 0, LANE_COUNT - 1);
  }

  function spawnNoteSparks(cx, cy, count = 10, goldFocus = false) {
    const cols = goldFocus
      ? ['#FDE047', '#FEF08A', '#F59E0B', '#FB7185', '#FFFBEB']
      : ['#38BDF8', '#F472B6', '#C084FC', '#FDE047', '#FFFBEB'];
    const glyphs = ['♪', '♫', '♬', '✦'];
    for (let i = 0; i < count; i++) {
      if (sparks.length >= 44) sparks.shift();
      const ang = -Math.PI * 0.90 + Math.random() * Math.PI * 0.80;
      const spd = 85 + Math.random() * 155;
      sparks.push({
        x: cx + (Math.random() - 0.5) * 38,
        y: cy + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 36,
        size: 11 + Math.random() * 6,
        life: 0.72 + Math.random() * 0.40,
        col: cols[i % cols.length],
        glyph: glyphs[i % glyphs.length],
      });
    }
  }

  function triggerStagePerformance(lane, isGliss, isFever) {
    pianistBounce = 1.0;
    pianistLane = lane;
    pianistShiftX = (lane - 1) * 14;
    maestroPoseTimer = isGliss ? 0.65 : 0.36;
    if (isGliss) {
      grandSpinTimer = 0.56;
      stageFlash = 0.85;
    } else if (isFever) {
      stageFlash = Math.max(stageFlash, 0.35);
    }
  }

  function playPianoHitSfx(lane, ntype, tier) {
    const rate = currentAct === 3 ? 1.0595 : 1.0; // +1 semitone in Act 3 C# minor!
    if (ntype === 'gliss') {
      croatianAudio.playSfx('tap_flourish', 0.60, rate, 8);
      return;
    }
    const key = lane === 0 ? 'tap_clap' : (lane === 1 ? 'tap_snap' : 'tap_brush');
    croatianAudio.playSfx(key, tier === 'PERFECT' ? 0.54 : 0.42, rate, 8);
  }

  function showCenterJudge(text, color, border, sub = '') {
    centerJudge = { text, color, border, sub, timer: 0.78, pop: 1.0 };
  }

  function scheduleGlissCascade(fromLane, toLane, m) {
    const step = toLane >= fromLane ? 1 : -1;
    let delay = 0.055;
    for (let ln = fromLane + step; step > 0 ? ln <= toLane : ln >= toLane; ln += step) {
      glissQueue.push({ timeLeft: delay, lane: ln });
      delay += 0.055;
    }
    const projJ = projectNorm(1.0, m);
    const e0 = laneEdgesAt(fromLane, projJ, m);
    const e1 = laneEdgesAt(toLane, projJ, m);
    juice.slash((e0.cx + e1.cx) * 0.5, m.judgeY, step * 0.08, Math.abs(e1.cx - e0.cx) + 95, '#FEF08A', 10, true);
  }

  function awardHit(noteIdx, tier, m, isHoldTick = false, isGliss = false, timingOffsetSec = 0) {
    const note = activeChart[noteIdx];
    const lane = note.lane;
    const preset = getPreset();

    if (tier === 'PERFECT') perfectCount++;
    else if (tier === 'GREAT') greatCount++;
    else goodCount++;

    if (tier !== 'GOOD' || preset.goodKeepsCombo) {
      combo++;
      if (combo > maxCombo) maxCombo = combo;
      comboPop = 1.0;
    } else {
      combo = 0;
    }

    let justEnteredFever = false;
    if (feverTimer <= 0) {
      feverGauge = clamp(feverGauge + (isHoldTick ? 0.06 : (isGliss ? 0.22 : 0.125)), 0, 1);
      if (feverGauge >= 1) {
        feverGauge = 0;
        feverTimer = 7.0;
        justEnteredFever = true;
        stageFlash = 0.95;
        grandSpinTimer = 0.56;
        stageBanner = { text: '👑 FEVER ×2 · 狂想双倍华彩开启!', color: '#B45309', timer: 1.75 };
        croatianAudio.playSfx('tap_flourish', 0.60, currentAct === 3 ? 1.06 : 1.0, 8);
        juice.flash('#FDE047', 0.18, 0.10);
      }
    }

    const isFever = feverTimer > 0;
    const feverMult = isFever ? 2 : 1;
    const basePts = isHoldTick
      ? 180
      : (isGliss ? 460 : (tier === 'PERFECT' ? 350 : (tier === 'GREAT' ? 240 : 150)));
    score += Math.round((basePts + Math.min(combo, 90) * 16) * feverMult);

    laneFlash[lane] = 1.0;
    laneFlashGold[lane] = isGliss || isFever;
    laneHitPop[lane] = 1.0;

    const projJ = projectNorm(1.0, m);
    const edge = laneEdgesAt(lane, projJ, m);

    if (!isHoldTick) {
      playPianoHitSfx(lane, isGliss ? 'gliss' : note.type, tier);
      triggerStagePerformance(lane, isGliss, isFever);

      if (isGliss) {
        const toLane = (typeof note.slideTo === 'number' && note.slideTo >= 0) ? note.slideTo : (lane === 0 ? 2 : 0);
        scheduleGlissCascade(lane, toLane, m);
        juice.ring(edge.cx, m.judgeY, 78, '#FDE047');
        juice.burst(edge.cx, m.judgeY, 18, ['#FDE047', '#FFFBEB', '#F59E0B', '#FB7185'], 290, 7.5);
        juice.punch(6.0, toLane > lane ? 1 : -1, 0.35, 0.015);
        spawnNoteSparks(m.cx, m.vanishY - 32, 12, true);
      } else {
        const laneMainCol = lane === 0 ? '#00E5FF' : (lane === 1 ? '#F472B6' : '#C084FC');
        if (tier === 'PERFECT') {
          juice.slash(edge.cx, m.judgeY, 0, 96, isFever ? '#FEF08A' : '#FFFFFF', 6.5, true);
          juice.punch(3.2, 0, 1, 0.008);
        }
        juice.ring(edge.cx, m.judgeY, note.type === 'hold' ? 58 : 50, note.type === 'hold' ? '#34D399' : (isFever ? '#FDE047' : laneMainCol));
        juice.burst(
          edge.cx,
          m.judgeY,
          11,
          note.type === 'hold'
            ? ['#34D399', '#A7F3D0', '#FDE047', '#FFFFFF']
            : (isFever ? ['#FDE047', '#FEF08A', '#38BDF8', '#FFFFFF'] : [laneMainCol, '#FFFBEB', '#FDE047']),
          240,
          6.2,
        );
        if (combo % 5 === 0) {
          spawnNoteSparks(edge.cx, m.judgeY - 16, 6, isFever);
        }
      }

      // Combo Milestone Energy Wave (`10 / 25 / 50 / 100` COMBO)!
      if (combo === 10 || combo === 25 || combo === 50 || combo === 100 || (combo > 100 && combo % 50 === 0)) {
        stageFlash = Math.max(stageFlash, 0.52);
        juice.slash(m.cx, m.judgeY, 0, m.botHalfW * 2.1, '#FDE047', 9.5, true);
        juice.ring(m.cx, m.judgeY, 108, '#F59E0B');
        spawnNoteSparks(m.cx, m.judgeY - 22, 12, true);
        if (!justEnteredFever && !note.cue) {
          stageBanner = {
            text: combo >= 50 ? `🔥 ${combo} 连击 · 马克西姆附体!` : `🎹 ${combo} 连击 · 行云流水!`,
            color: '#B45309',
            timer: 1.5,
          };
        }
      }
    } else {
      juice.burst(edge.cx, m.judgeY, 5, ['#34D399', '#A7F3D0', '#FEF08A'], 180, 5.0);
    }

    // Micro FAST / SLOW timing hint on GREAT / GOOD hits so players effortlessly lock into Maksim's beat!
    let timingHint = '';
    if (!isHoldTick && !isGliss && tier !== 'PERFECT' && Math.abs(timingOffsetSec) > 0.05) {
      timingHint = timingOffsetSec < 0 ? '⚡ 偏快一点' : '⏳ 偏慢一点';
    }

    const subText = isGliss
      ? (isFever ? '✨ 黄金刮奏 ×2!' : '✨ 黄金钢琴刮奏!')
      : (timingHint || (isFever ? 'FEVER ×2' : ''));

    if (tier === 'PERFECT') showCenterJudge('PERFECT', '#FDE047', '#FFFBEB', subText);
    else if (tier === 'GREAT') showCenterJudge('GREAT', '#34D399', '#ECFDF5', subText);
    else showCenterJudge('GOOD', '#38BDF8', '#E0F2FE', timingHint);

    if (note.cue && !isHoldTick) {
      stageBanner = { text: note.cue, color: '#9A3412', timer: 1.65 };
    }
  }

  function completeConcert(isEarly = false) {
    earlyFinish = isEarly;
    activePointers.clear();
    glissQueue.length = 0;
    croatianAudio.stopBgm();
    progress.bestEleganceScore = Math.max(progress.bestEleganceScore || 0, score);
    progress.score = Math.max(progress.score || 0, score);

    if (isEarly) {
      phase = 'over';
      croatianAudio.playSfx('tap_flourish', 0.58, 1.0, 8);
      audio.play('win', 0.65);
      return;
    }

    // Grand Concert Curtain Call! 1.05s golden confetti & applause before showing result card
    phase = 'finishing';
    finishTimer = 1.05;
    stageFlash = 1.0;
    grandSpinTimer = 0.75;
    const m = getHighwayMetrics();
    spawnNoteSparks(m.cx, m.vanishY - 24, 22, true);
    juice.ring(m.cx, m.vanishY + m.runwayH * 0.4, 150, '#FDE047');
    juice.burst(m.cx, m.vanishY + m.runwayH * 0.35, 28, ['#FDE047', '#FFFBEB', '#F472B6', '#38BDF8'], 320, 8);
    stageBanner = { text: '🏆《克罗地亚狂想曲》全曲完奏 · 全场起立鼓掌!', color: '#FDE047', timer: 2.0 };
    croatianAudio.playSfx('tap_flourish', 0.65, 1.06, 6);
    audio.play('win', 0.78);
  }

  function resetShow(autoStart = false) {
    croatianAudio.stopBgm();
    activeChart = getPreset().chart;
    noteStates = new Uint8Array(activeChart.length);
    holdTickTimers = new Float32Array(activeChart.length);
    holdElapsed = new Float32Array(activeChart.length);

    songTime = 0;
    finishTimer = 0;
    earlyFinish = false;
    cashOutRect = null;
    bgmStarted = false;
    currentAct = 1;
    score = 0;
    combo = 0;
    maxCombo = 0;
    perfectCount = 0;
    greatCount = 0;
    goodCount = 0;
    missCount = 0;
    feverTimer = 0;
    glissQueue.length = 0;

    if (progress.feedTaps > 0 && !progress._croatianBonusApplied) {
      progress._croatianBonusApplied = true;
      feverGauge = clamp(progress.feedTaps * 0.14, 0, 0.42);
    } else {
      feverGauge = 0;
    }

    centerJudge = { text: '', sub: '', color: '#FDE047', border: '#FFFBEB', timer: 0, pop: 0 };
    comboPop = 0;
    stageBanner = {
      text: '🎹 马克西姆《克罗地亚狂想曲》原声全曲 · 弹完冲击 SSS 评级!',
      color: '#FEF08A',
      timer: 2.2,
    };
    activePointers.clear();
    sparks.length = 0;
    grandSpinTimer = 0;
    maestroPoseTimer = 0;
    for (let k = 0; k < LANE_COUNT; k++) {
      laneFlash[k] = 0;
      laneFlashGold[k] = false;
      laneKeyPress[k] = 0;
      laneHitPop[k] = 0;
    }

    if (autoStart && audio.unlocked) {
      phase = 'playing';
      bgmStarted = croatianAudio.startBgm(0);
    } else {
      phase = 'ready';
    }
  }

  function isLaneCurrentlyHeld(lane) {
    for (const info of activePointers.values()) {
      if (info.lane === lane) return true;
    }
    return false;
  }

  function isAnyFingerPressed() {
    return activePointers.size > 0;
  }

  function tryHitLane(targetLane, px, isSweep, m) {
    const preset = getPreset();
    const maxWin = preset.goodWin;

    let bestIdx = -1;
    let bestAbs = Infinity;

    for (let i = 0; i < activeChart.length; i++) {
      if (noteStates[i] !== 0) continue;
      const n = activeChart[i];
      const diff = Math.abs(n.time - songTime);
      if (diff > maxWin) continue;

      if (n.type === 'gliss') {
        // Golden glissando accepts tapping/sweeping its start lane OR sweeping across ANY lane during its hit window!
        if (!isSweep && n.lane !== targetLane && Math.abs(n.lane - targetLane) > 1) continue;
      } else {
        if (n.lane !== targetLane) continue;
        if (isSweep && diff > preset.perfectWin * 1.15) continue;
      }

      if (diff < bestAbs) {
        bestAbs = diff;
        bestIdx = i;
      }
    }

    // Seam forgiveness: if tapped within 18px of a lane divider and adjacent lane has an imminent note
    if (bestIdx < 0 && !isSweep) {
      const projJ = projectNorm(1.0, m);
      for (let adj = 0; adj < LANE_COUNT; adj++) {
        if (adj === targetLane) continue;
        const eAdj = laneEdgesAt(adj, projJ, m);
        if (px >= eAdj.x0 - 18 && px <= eAdj.x1 + 18) {
          for (let i = 0; i < activeChart.length; i++) {
            if (noteStates[i] !== 0) continue;
            const n = activeChart[i];
            if (n.lane !== adj) continue;
            const diff = Math.abs(n.time - songTime);
            if (diff <= preset.greatWin && diff < bestAbs) {
              bestAbs = diff;
              bestIdx = i;
            }
          }
        }
      }
    }

    if (bestIdx < 0) {
      if (!isSweep) {
        laneFlash[targetLane] = 0.50;
        laneFlashGold[targetLane] = feverTimer > 0;
        const freeKey = targetLane === 0 ? 'tap_clap' : (targetLane === 1 ? 'tap_snap' : 'tap_brush');
        croatianAudio.playSfx(freeKey, 0.20, currentAct === 3 ? 1.06 : 1.0, 28);
      }
      return false;
    }

    const hitNote = activeChart[bestIdx];
    const isGliss = hitNote.type === 'gliss';
    const signedOffset = songTime - hitNote.time;
    let tier = 'GOOD';
    if (bestAbs <= preset.perfectWin || (isGliss && (isSweep || bestAbs <= preset.greatWin))) {
      tier = 'PERFECT';
    } else if (bestAbs <= preset.greatWin) {
      tier = 'GREAT';
    }

    if (hitNote.type === 'hold' && hitNote.dur > 0) {
      noteStates[bestIdx] = 1;
      holdElapsed[bestIdx] = 0;
      holdTickTimers[bestIdx] = 0;
      awardHit(bestIdx, tier, m, false, false, signedOffset);
    } else {
      noteStates[bestIdx] = 2;
      awardHit(bestIdx, tier, m, false, isGliss, signedOffset);
    }
    return true;
  }

  function layout(w, h) {
    viewW = w;
    viewH = h;
    layoutReady = true;
    const m = getHighwayMetrics();
    const { safe, cx } = m;

    const diffY = m.vanishY + 18;
    const diffW = Math.min(148, Math.floor((safe.width - 24) * 0.5));
    diffPillRects = [
      { x: Math.round(cx - diffW - 5), y: diffY, w: diffW, h: 34 },
      { x: Math.round(cx + 5), y: diffY, w: diffW, h: 34 },
    ];

    const btnW = Math.min(268, safe.width - 28);
    startBtnRect = {
      x: Math.round(cx - btnW * 0.5),
      y: Math.round(m.vanishY + m.runwayH * 0.54 - 26),
      w: btnW,
      h: 58,
    };
  }

  function pointer(type, pt) {
    if (!layoutReady) layout(viewW, viewH);
    const m = getHighwayMetrics();

    if (type === 'pointerdown') {
      audio.unlock();
      croatianAudio.preloadAll();

      if (phase === 'finishing') return;

      if (phase === 'over') {
        if (resultBtnRect && hitRect(pt, resultBtnRect)) {
          croatianAudio.playSfx('tap_flourish', 0.52, 1.0, 10);
          resetShow(true);
          return;
        }
        if (resultExtraBtnRect && hitRect(pt, resultExtraBtnRect)) {
          diffKey = diffKey === 'easy' ? 'master' : 'easy';
          progress.eleganceDiff = diffKey;
          croatianAudio.playSfx('tap_flourish', 0.55, 1.05, 10);
          resetShow(true);
          return;
        }
        return;
      }

      if (phase === 'ready') {
        for (let i = 0; i < 2; i++) {
          if (hitRect(pt, diffPillRects[i])) {
            diffKey = i === 0 ? 'easy' : 'master';
            progress.eleganceDiff = diffKey;
            croatianAudio.playSfx('tap_snap', 0.48, 1.04, 10);
            resetShow(false);
            return;
          }
        }
        croatianAudio.playSfx('tap_flourish', 0.54, 1.0, 10);
        resetShow(true);
        return;
      }

      if (cashOutRect && hitRect(pt, cashOutRect)) {
        completeConcert(true);
        return;
      }

      const lane = xToLane(pt.x, m);
      activePointers.set(pt.id ?? 0, { lane, lastX: pt.x });
      laneKeyPress[lane] = 1.0;
      tryHitLane(lane, pt.x, false, m);
      return;
    }

    if (type === 'pointermove') {
      if (phase !== 'playing') return;
      const pid = pt.id ?? 0;
      const info = activePointers.get(pid);
      if (!info) return;

      const lane = xToLane(pt.x, m);
      info.lastX = pt.x;
      if (lane !== info.lane) {
        info.lane = lane;
        laneKeyPress[lane] = 1.0;
        laneFlash[lane] = Math.max(laneFlash[lane], 0.82);
        laneFlashGold[lane] = true;
        tryHitLane(lane, pt.x, true, m);
      }
      return;
    }

    if (type === 'pointerup' || type === 'pointercancel') {
      activePointers.delete(pt.id ?? 0);
    }
  }

  function update(dt) {
    uiTime += dt;
    juice.update(dt);

    pianistBounce = Math.max(0, pianistBounce - dt * 3.6);
    pianistShiftX *= Math.pow(0.06, dt);
    if (maestroPoseTimer > 0) maestroPoseTimer = Math.max(0, maestroPoseTimer - dt);
    if (grandSpinTimer > 0) grandSpinTimer = Math.max(0, grandSpinTimer - dt);
    stageFlash = Math.max(0, stageFlash - dt * 2.8);
    comboPop = Math.max(0, comboPop - dt * 4.5);

    if (centerJudge.timer > 0) {
      centerJudge.timer = Math.max(0, centerJudge.timer - dt);
      centerJudge.pop = Math.max(0, centerJudge.pop - dt * 5.2);
    }
    if (stageBanner.timer > 0) {
      stageBanner.timer = Math.max(0, stageBanner.timer - dt);
    }

    for (let k = 0; k < LANE_COUNT; k++) {
      const held = isLaneCurrentlyHeld(k);
      laneFlash[k] = held ? Math.max(laneFlash[k], 0.46) : Math.max(0, laneFlash[k] - dt * 4.2);
      laneKeyPress[k] = held ? 1.0 : Math.max(0, laneKeyPress[k] - dt * 6.5);
      laneHitPop[k] = Math.max(0, laneHitPop[k] - dt * 5.0);
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 155 * dt;
      p.life -= dt;
      if (p.life <= 0) sparks.splice(i, 1);
    }

    if (phase === 'finishing') {
      finishTimer -= dt;
      if (finishTimer <= 0) {
        phase = 'over';
      }
      return;
    }

    if (phase !== 'playing') return;

    const m = getHighwayMetrics();

    // Process golden glissando cascade steps
    for (let i = glissQueue.length - 1; i >= 0; i--) {
      const g = glissQueue[i];
      g.timeLeft -= dt;
      if (g.timeLeft <= 0) {
        const ln = clamp(g.lane, 0, LANE_COUNT - 1);
        laneFlash[ln] = 1.0;
        laneFlashGold[ln] = true;
        laneKeyPress[ln] = 1.0;
        laneHitPop[ln] = 1.0;
        combo++;
        if (combo > maxCombo) maxCombo = combo;
        comboPop = 1.0;
        score += (feverTimer > 0 ? 360 : 180);
        const projJ = projectNorm(1.0, m);
        const edge = laneEdgesAt(ln, projJ, m);
        juice.ring(edge.cx, m.judgeY, 54, '#FDE047');
        juice.burst(edge.cx, m.judgeY, 8, ['#FDE047', '#FFFBEB', '#F59E0B'], 220, 6);
        glissQueue.splice(i, 1);
      }
    }

    if (!bgmStarted && audio.unlocked && croatianAudio.isBgmReady()) {
      bgmStarted = croatianAudio.startBgm(songTime);
    }

    const hwT = croatianAudio.getHardwareTime();
    if (hwT >= 0 && croatianAudio.isBgmActive()) {
      const drift = hwT - songTime;
      if (Math.abs(drift) > 0.12) songTime = hwT;
      else songTime += dt + drift * 0.25;
    } else {
      songTime += dt;
    }

    if (feverTimer > 0) feverTimer = Math.max(0, feverTimer - dt);

    // Authentic 03:29 Maksim Croatian Rhapsody Act Transitions (Act II @ 61.5s, Act III @ 124.5s)
    const nextAct = songTime >= 124.5 ? 3 : (songTime >= 61.5 ? 2 : 1);
    if (nextAct !== currentAct) {
      currentAct = nextAct;
      const actMeta = ACT_INFO[currentAct] || ACT_INFO[1];
      stageFlash = 0.88;
      grandSpinTimer = 0.60;
      juice.ring(m.cx, m.vanishY + m.runwayH * 0.42, 130, '#FDE047');
      spawnNoteSparks(m.cx, m.vanishY - 20, 16, true);
      stageBanner = { text: actMeta.banner, color: '#B45309', timer: 2.2 };
    }

    const preset = getPreset();

    for (let i = 0; i < activeChart.length; i++) {
      const st = noteStates[i];
      const n = activeChart[i];

      if (st === 1) {
        const endT = n.time + n.dur;
        const keepAlive = isAnyFingerPressed();
        if (keepAlive) {
          holdElapsed[i] += dt;
          holdTickTimers[i] += dt;
          laneFlash[n.lane] = 0.90;
          laneFlashGold[n.lane] = feverTimer > 0;
          laneKeyPress[n.lane] = 1.0;
          if (holdTickTimers[i] >= CROATIAN_HALF_BEAT_SEC && songTime < endT - 0.05) {
            holdTickTimers[i] -= CROATIAN_HALF_BEAT_SEC;
            awardHit(i, 'PERFECT', m, true, false);
          }
        }
        if (songTime >= endT - 0.04) {
          noteStates[i] = 2;
          awardHit(i, 'PERFECT', m, false, false);
        } else if (!keepAlive) {
          if (holdElapsed[i] >= n.dur * 0.48 || endT - songTime <= 0.30) {
            noteStates[i] = 2;
            awardHit(i, 'PERFECT', m, false, false);
          } else if (songTime - n.time > 0.28) {
            noteStates[i] = 2;
          }
        }
      } else if (st === 0) {
        const autoWin = n.type === 'gliss' ? preset.perfectWin * 1.25 : preset.perfectWin * 0.85;
        if ((n.type === 'gliss' || n.type === 'hold') && Math.abs(songTime - n.time) <= autoWin) {
          if (n.type === 'gliss' ? isAnyFingerPressed() : isLaneCurrentlyHeld(n.lane)) {
            if (n.type === 'hold' && n.dur > 0) {
              noteStates[i] = 1;
              holdElapsed[i] = 0;
              holdTickTimers[i] = 0;
              awardHit(i, 'PERFECT', m, false, false);
            } else {
              noteStates[i] = 2;
              awardHit(i, 'PERFECT', m, false, true);
            }
            continue;
          }
        }

        if (songTime - n.time > preset.missAfter) {
          noteStates[i] = 3;
          missCount++;
          combo = 0;
          showCenterJudge('MISS', '#94A3B8', '#475569', '');
        }
      }
    }

    // REAL FINITE SONG END! Complete Croatian Rhapsody performance & launch Result Card!
    if (songTime >= CROATIAN_DURATION) {
      songTime = CROATIAN_DURATION;
      completeConcert(false);
    }
  }

  function drawOutlinedEggy(ctx, img, x, y, size, rimColor, opts = {}) {
    ctx.save();
    ctx.fillStyle = rimColor;
    ctx.beginPath();
    ctx.arc(x, y + 2, size * 0.43, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawSprite(ctx, img, x, y, size, size, opts);
  }

  function drawStageBackdropAndBand(ctx, w, m, energy, beatFloat) {
    const isFever = feverTimer > 0;
    const stageFloorY = m.vanishY - 2;
    const leftX = m.cx - Math.min(92, m.botHalfW * 0.62);
    const rightX = m.cx + Math.min(92, m.botHalfW * 0.62);

    // Warm Adriatic Sunset Sun Halo & Classical Mediterranean Marble Colonnade!
    ctx.save();
    ctx.fillStyle = isFever ? 'rgba(254, 240, 138, 0.44)' : 'rgba(255, 251, 235, 0.56)';
    ctx.beginPath();
    ctx.arc(m.cx, stageFloorY - 28, 66 + energy * 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isFever ? 'rgba(245, 158, 11, 0.24)' : 'rgba(253, 224, 71, 0.22)';
    ctx.beginPath();
    ctx.arc(m.cx, stageFloorY - 28, 96 + energy * 20, 0, Math.PI * 2);
    ctx.fill();

    const archCount = 5;
    const archSpan = Math.min(w - 20, 354);
    const startX = (w - archSpan) * 0.5;
    const colStep = archSpan / archCount;
    const colH = Math.max(58, stageFloorY - m.headerTop - 8);
    const archTopY = stageFloorY - colH;

    ctx.fillStyle = isFever ? 'rgba(255, 247, 237, 0.34)' : 'rgba(255, 251, 245, 0.54)';
    ctx.strokeStyle = isFever ? 'rgba(253, 224, 71, 0.44)' : 'rgba(217, 119, 6, 0.28)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= archCount; i++) {
      const px = startX + i * colStep;
      ctx.fillRect(px - 5, archTopY + 14, 10, colH - 14);
      ctx.fillRect(px - 8, archTopY + 10, 16, 5);
      ctx.fillRect(px - 8, stageFloorY - 5, 16, 5);
      if (i < archCount) {
        const midX = px + colStep * 0.5;
        ctx.beginPath();
        ctx.arc(midX, archTopY + 24, colStep * 0.42, Math.PI, 0);
        ctx.stroke();
      }
    }
    ctx.fillStyle = isFever ? 'rgba(254, 243, 199, 0.44)' : 'rgba(255, 251, 235, 0.62)';
    ctx.fillRect(startX - 10, archTopY + 4, archSpan + 20, 6);
    ctx.restore();

    // Warm Golden Sunbeam Spotlights (zero CanvasGradient!)
    const centerAlpha = 0.22 + energy * 0.14 + (isFever ? 0.10 : 0);
    fillQuad(ctx, m.cx - 22, m.cx + 22, m.headerTop - 4, m.cx + 84, m.cx - 84, stageFloorY, `rgba(255, 251, 235, ${centerAlpha.toFixed(3)})`);
    fillQuad(ctx, leftX - 14, leftX + 14, m.headerTop, leftX + 48, leftX - 48, stageFloorY, 'rgba(251, 146, 60, 0.16)');
    fillQuad(ctx, rightX - 14, rightX + 14, m.headerTop, rightX + 48, rightX - 48, stageFloorY, 'rgba(244, 114, 182, 0.16)');

    // Crimson & Burnished-Gold Concert Equalizer Skyline
    const eqCount = 18;
    const eqSpan = Math.min(w - 28, m.topHalfW * 2.9);
    const eqStep = eqSpan / eqCount;
    const eqStartX = m.cx - eqSpan * 0.5;
    for (let i = 0; i < eqCount; i++) {
      const wave = Math.abs(Math.sin(beatFloat * Math.PI + i * 0.52));
      const barH = 6 + energy * 24 + wave * 12;
      const bx = eqStartX + i * eqStep + 1.5;
      const bw = Math.max(3, eqStep - 3);
      ctx.fillStyle = currentAct === 3 || isFever ? 'rgba(124, 45, 18, 0.48)' : 'rgba(159, 18, 57, 0.30)';
      ctx.fillRect(bx, stageFloorY - barH, bw, barH);
      ctx.fillStyle = isFever ? '#FDE047' : (i % 3 === 0 ? '#D97706' : (i % 3 === 1 ? '#E11D48' : '#F59E0B'));
      ctx.fillRect(bx, stageFloorY - barH, bw, Math.min(barH, 4));
    }

    const bob = Math.abs(Math.sin(beatFloat * Math.PI)) * 5 + pianistBounce * 6.5;
    const eggySz = clamp(m.vanishY - m.headerTop - 20, 62, 86);
    const poseActive = maestroPoseTimer > 0 || grandSpinTimer > 0 || isFever;

    // Extra Band Members join during Act 2/3 or Combo >= 10!
    if (currentAct >= 2 || combo >= 10 || isFever) {
      drawOutlinedEggy(
        ctx,
        assets.getEggy('green', 'happy'),
        leftX - 38,
        stageFloorY - eggySz * 0.38 - bob * 0.7,
        eggySz * 0.68,
        'rgba(255, 255, 255, 0.62)',
        { rot: Math.sin(beatFloat * Math.PI) * 0.08, shadow: true },
      );
      drawOutlinedEggy(
        ctx,
        assets.getEggy('red', 'pose'),
        rightX + 38,
        stageFloorY - eggySz * 0.38 - bob * 0.7,
        eggySz * 0.68,
        'rgba(255, 255, 255, 0.62)',
        { rot: -Math.sin(beatFloat * Math.PI) * 0.08, shadow: true },
      );
    }

    drawOutlinedEggy(
      ctx,
      assets.getEggy('yellow', poseActive ? 'pose' : 'std'),
      leftX,
      stageFloorY - eggySz * 0.45 - bob * 0.85,
      eggySz * 0.84,
      'rgba(255, 255, 255, 0.70)',
      { rot: -Math.sin(beatFloat * Math.PI) * 0.06, shadow: true },
    );

    drawOutlinedEggy(
      ctx,
      assets.getEggy('pink', poseActive ? 'pose' : 'std'),
      rightX,
      stageFloorY - eggySz * 0.45 - bob * 0.85,
      eggySz * 0.84,
      'rgba(255, 255, 255, 0.70)',
      { rot: Math.sin(beatFloat * Math.PI) * 0.06, shadow: true },
    );

    // Center Maestro Pianist: Tuxedo Black Eggy (`蛋小黑`) at the Steinway Concert Grand!
    const px = m.cx + pianistShiftX;
    const py = stageFloorY - eggySz * 0.56 - bob;
    drawOutlinedEggy(
      ctx,
      assets.getEggy('black', poseActive ? 'pose' : 'std'),
      px,
      py,
      eggySz,
      isFever ? 'rgba(253, 224, 71, 0.62)' : 'rgba(255, 251, 235, 0.80)',
      {
        rot: pianistShiftX * 0.012 + Math.sin(beatFloat * Math.PI * 2) * 0.04,
        scaleX: 1 + pianistBounce * 0.05,
        scaleY: 1 - pianistBounce * 0.03,
        shadow: true,
      },
    );
    ctx.fillStyle = '#E11D48';
    ctx.beginPath();
    ctx.moveTo(px, py + 10);
    ctx.lineTo(px - 6, py + 6);
    ctx.lineTo(px - 6, py + 14);
    ctx.closePath();
    ctx.moveTo(px, py + 10);
    ctx.lineTo(px + 6, py + 6);
    ctx.lineTo(px + 6, py + 14);
    ctx.closePath();
    ctx.fill();

    drawConcertGrandPiano(ctx, m.cx, stageFloorY - 9, 0.96, pianistBounce, pianistLane);
  }

  function drawHoldRibbon3D(ctx, lane, tailNorm, headNorm, isHeld, m) {
    const pTail = projectNorm(tailNorm, m);
    const pHead = projectNorm(headNorm, m);
    const eTail = laneEdgesAt(lane, pTail, m);
    const eHead = laneEdgesAt(lane, pHead, m);

    const insetT = eTail.w * 0.16;
    const insetH = eHead.w * 0.16;

    ctx.save();
    fillQuad(
      ctx,
      eTail.x0 + insetT, eTail.x1 - insetT, pTail.y,
      eHead.x1 - insetH, eHead.x0 + insetH, pHead.y,
      isHeld ? 'rgba(16, 185, 129, 0.74)' : 'rgba(16, 185, 129, 0.48)',
    );
    const coreInsetT = eTail.w * 0.33;
    const coreInsetH = eHead.w * 0.33;
    fillQuad(
      ctx,
      eTail.x0 + coreInsetT, eTail.x1 - coreInsetT, pTail.y,
      eHead.x1 - coreInsetH, eHead.x0 + coreInsetH, pHead.y,
      isHeld ? 'rgba(254, 240, 138, 0.55)' : 'rgba(167, 243, 208, 0.35)',
    );

    ctx.strokeStyle = isHeld ? '#ECFDF5' : '#34D399';
    ctx.lineWidth = isHeld ? 2.6 : 1.9;
    ctx.beginPath();
    ctx.moveTo(eTail.x0 + insetT, pTail.y);
    ctx.lineTo(eHead.x0 + insetH, pHead.y);
    ctx.moveTo(eTail.x1 - insetT, pTail.y);
    ctx.lineTo(eHead.x1 - insetH, pHead.y);
    ctx.stroke();

    ctx.strokeStyle = isHeld ? '#FEF08A' : '#D1FAE5';
    ctx.lineWidth = Math.max(2.0, (isHeld ? 4.0 : 2.8) * pHead.scale);
    ctx.beginPath();
    if (isHeld) {
      const steps = 6;
      for (let s = 0; s <= steps; s++) {
        const f = s / steps;
        const lx = lerp(eTail.cx, eHead.cx, f);
        const ly = lerp(pTail.y, pHead.y, f);
        const jitter = (s === 0 || s === steps) ? 0 : Math.sin(uiTime * 42 + s * 2.3) * (5 * lerp(pTail.scale, pHead.scale, f));
        if (s === 0) ctx.moveTo(lx, ly);
        else ctx.lineTo(lx + jitter, ly);
      }
    } else {
      ctx.moveTo(eTail.cx, pTail.y);
      ctx.lineTo(eHead.cx, pHead.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawNoteBrick3D(ctx, lane, norm, type, slideTo, inSweet, m) {
    const pr = projectNorm(norm, m);
    const edge = laneEdgesAt(lane, pr, m);
    const bw = edge.w * 0.88;
    const bh = Math.max(10, 26 * pr.scale);
    const x = edge.cx - bw * 0.5;
    const y = pr.y - bh * 0.5;
    const rad = Math.max(3.5, 6.5 * pr.scale);

    const laneTheme = [
      { spec: '#CFFAFE', face: '#00E5FF', shade: '#0284C7', bevel: '#075985', glow: 'rgba(0, 229, 255, 0.34)' },
      { spec: '#FCE7F3', face: '#F472B6', shade: '#DB2777', bevel: '#831843', glow: 'rgba(244, 114, 182, 0.34)' },
      { spec: '#F3E8FF', face: '#A855F7', shade: '#7E22CE', bevel: '#4C1D95', glow: 'rgba(168, 85, 247, 0.34)' },
    ][lane];

    let specHex = laneTheme.spec;
    let faceHex = laneTheme.face;
    let shadeHex = laneTheme.shade;
    let bevelHex = laneTheme.bevel;
    let glowCol = laneTheme.glow;

    if (type === 'hold') {
      specHex = '#D1FAE5';
      faceHex = '#10B981';
      shadeHex = '#059669';
      bevelHex = '#064E3B';
      glowCol = 'rgba(52, 211, 153, 0.38)';
    } else if (type === 'gliss') {
      specHex = '#FEF9C3';
      faceHex = '#FDE047';
      shadeHex = '#D97706';
      bevelHex = '#78350F';
      glowCol = 'rgba(253, 224, 71, 0.46)';
    }

    ctx.save();

    // Golden 3-Key Glissando Bridge across all 3 piano lanes!
    if (type === 'gliss' && norm > 0.12) {
      const targetLn = (typeof slideTo === 'number' && slideTo >= 0) ? slideTo : (lane === 0 ? 2 : 0);
      const eTarget = laneEdgesAt(targetLn, pr, m);
      const bx0 = Math.min(edge.cx, eTarget.cx);
      const bx1 = Math.max(edge.cx, eTarget.cx);
      const bridgeH = Math.max(5, bh * 0.44);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.34)';
      roundRectPath(ctx, bx0, pr.y - bridgeH * 0.5, bx1 - bx0, bridgeH, bridgeH * 0.5);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = Math.max(1.2, 2.0 * pr.scale);
      ctx.stroke();

      // Ghost golden mini-gems on intermediate & end lanes
      const step = targetLn >= lane ? 1 : -1;
      for (let ln = lane + step; step > 0 ? ln <= targetLn : ln >= targetLn; ln += step) {
        const eSub = laneEdgesAt(ln, pr, m);
        const sw = eSub.w * 0.46;
        const sh = bh * 0.58;
        ctx.fillStyle = '#F59E0B';
        roundRectPath(ctx, eSub.cx - sw * 0.5, pr.y - sh * 0.5, sw, sh, rad * 0.7);
        ctx.fill();
        ctx.strokeStyle = '#FEF9C3';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }

    ctx.fillStyle = inSweet ? 'rgba(255, 255, 255, 0.48)' : glowCol;
    roundRectPath(ctx, x - 3, y - 2.5, bw + 6, bh + 6.5, rad + 2);
    ctx.fill();

    const lipH = Math.max(2.5, 4.8 * pr.scale);
    ctx.fillStyle = bevelHex;
    roundRectPath(ctx, x, y + lipH, bw, bh, rad);
    ctx.fill();

    ctx.fillStyle = shadeHex;
    roundRectPath(ctx, x, y, bw, bh, rad);
    ctx.fill();

    ctx.fillStyle = faceHex;
    roundRectPath(ctx, x, y, bw, Math.max(6, bh * 0.76), rad);
    ctx.fill();

    const specPad = Math.max(3.5, 6 * pr.scale);
    if (bw > specPad * 2 + 4) {
      ctx.fillStyle = specHex;
      roundRectPath(ctx, x + specPad, y + Math.max(1.5, 2 * pr.scale), bw - specPad * 2, Math.max(2, bh * 0.22), Math.max(1.5, rad * 0.5));
      ctx.fill();
    }

    ctx.strokeStyle = inSweet ? '#FFFFFF' : specHex;
    ctx.lineWidth = Math.max(1.4, 2.2 * pr.scale);
    roundRectPath(ctx, x, y, bw, bh, rad);
    ctx.stroke();

    if (type === 'gliss') {
      const goRight = (typeof slideTo === 'number' ? slideTo : 2) >= lane;
      const glissLabel = goRight ? (pr.scale >= 0.56 ? '刮奏 ▶▶' : '▶▶') : (pr.scale >= 0.56 ? '◀◀ 刮奏' : '◀◀');
      const pillW = Math.min(bw * 0.84, Math.max(28, 78 * pr.scale));
      const pillH = Math.max(8, bh * 0.62);
      ctx.fillStyle = '#451A03';
      roundRectPath(ctx, edge.cx - pillW * 0.5, pr.y - pillH * 0.5, pillW, pillH, pillH * 0.5);
      ctx.fill();
      ctx.fillStyle = '#FEF9C3';
      ctx.font = `900 ${Math.max(8.5, Math.round(12 * pr.scale))}px "PingFang SC", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(glissLabel, edge.cx, pr.y + 0.5, pillW - 4);
    } else {
      const coreW = bw * 0.52;
      const coreH = Math.max(3, bh * 0.26);
      ctx.fillStyle = '#FFFFFF';
      roundRectPath(ctx, edge.cx - coreW * 0.5, pr.y - coreH * 0.5, coreW, coreH, coreH * 0.5);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawPianoHighway(ctx, m, beatFloat, clockT) {
    const isFever = feverTimer > 0;
    const preset = getPreset();
    const projTop = projectNorm(0, m);
    const projMid = projectNorm(0.62, m);
    const projFlare = projectNorm(0.86, m);
    const projBot = projectNorm(1, m);
    const pEndLinear = (m.keyBottomY - m.vanishY) / Math.max(1, m.runwayH);
    const endHalfW = m.topHalfW + (m.botHalfW - m.topHalfW) * pEndLinear;
    const projEnd = { p: pEndLinear, y: m.keyBottomY, halfW: endHalfW, scale: endHalfW / m.botHalfW };

    const topL = m.cx - projTop.halfW;
    const topR = m.cx + projTop.halfW;
    const botL = m.cx - projBot.halfW;
    const botR = m.cx + projBot.halfW;
    const endL = m.cx - projEnd.halfW;
    const endR = m.cx + projEnd.halfW;

    ctx.save();

    const railColor = isFever || currentAct === 3 ? '#FEF08A' : '#F59E0B';
    const railGlow = isFever || currentAct === 3 ? 'rgba(253, 224, 71, 0.36)' : 'rgba(180, 83, 9, 0.34)';
    ctx.strokeStyle = railGlow;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(topL - 3, m.vanishY);
    ctx.lineTo(endL - 5, projEnd.y);
    ctx.moveTo(topR + 3, m.vanishY);
    ctx.lineTo(endR + 5, projEnd.y);
    ctx.stroke();

    // Espresso-Mahogany Velvet Runway Bed (Maximizes note gem contrast against sunlit marble!)
    fillQuad(ctx, topL, topR, m.vanishY, endR, endL, projEnd.y, isFever ? '#43142B' : '#2B111C');
    fillQuad(ctx, topL + 3, topR - 3, m.vanishY + 2, botR - 4, botL + 4, m.judgeY, isFever ? '#5B1A3B' : '#421A2B');

    const laneCols = ['0, 229, 255', '244, 114, 182', '192, 132, 252'];
    for (let k = 0; k < LANE_COUNT; k++) {
      const eTop = laneEdgesAt(k, projTop, m);
      const eMid = laneEdgesAt(k, projMid, m);
      const eFlr = laneEdgesAt(k, projFlare, m);
      const eBot = laneEdgesAt(k, projBot, m);

      fillQuad(ctx, eTop.x0, eTop.x1, m.vanishY, eBot.x1, eBot.x0, m.judgeY, `rgba(${laneCols[k]}, 0.045)`);

      if (laneFlash[k] > 0.01) {
        const a = laneFlash[k];
        const gold = laneFlashGold[k] || isFever;
        const rgb = gold ? '253, 224, 71' : laneCols[k];
        fillQuad(ctx, eTop.x0, eTop.x1, m.vanishY, eBot.x1, eBot.x0, m.judgeY, `rgba(${rgb}, ${a * 0.14})`);
        fillQuad(ctx, eMid.x0, eMid.x1, projMid.y, eBot.x1, eBot.x0, m.judgeY, `rgba(${rgb}, ${a * 0.22})`);
        fillQuad(ctx, eFlr.x0, eFlr.x1, projFlare.y, eBot.x1, eBot.x0, m.judgeY, `rgba(${rgb}, ${a * 0.32})`);
      }
    }

    // Scrolling Warm Gold Bar / Beat / 8th-Note Piano Pulse Grid Lines
    const firstSub = Math.max(0, Math.floor((clockT - CROATIAN_PHASE_T0) / CROATIAN_HALF_BEAT_SEC));
    const lastSub = Math.ceil((clockT + preset.leadSec - CROATIAN_PHASE_T0) / CROATIAN_HALF_BEAT_SEC);
    for (let s = firstSub; s <= lastSub; s++) {
      const bt = CROATIAN_PHASE_T0 + s * CROATIAN_HALF_BEAT_SEC;
      const norm = 1 - (bt - clockT) / preset.leadSec;
      if (norm < 0.02 || norm > 1.02) continue;
      const pr = projectNorm(norm, m);
      const isBar = s % 8 === 0;
      const isBeat = s % 2 === 0;
      ctx.strokeStyle = isBar
        ? (isFever ? 'rgba(254, 240, 138, 0.44)' : 'rgba(253, 224, 71, 0.34)')
        : (isBeat ? 'rgba(255, 241, 242, 0.16)' : 'rgba(255, 241, 242, 0.075)');
      ctx.lineWidth = isBar ? 1.9 : (isBeat ? 1.1 : 0.75);
      ctx.beginPath();
      ctx.moveTo(m.cx - pr.halfW, pr.y);
      ctx.lineTo(m.cx + pr.halfW, pr.y);
      ctx.stroke();
    }

    // 2 Inner Lane Dividers (Brushed Gold)
    ctx.strokeStyle = isFever ? 'rgba(254, 240, 138, 0.50)' : 'rgba(253, 224, 71, 0.42)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let d = 1; d < LANE_COUNT; d++) {
      const eT = laneEdgesAt(d, projTop, m);
      const eE = laneEdgesAt(d, projEnd, m);
      ctx.moveTo(eT.x0, m.vanishY);
      ctx.lineTo(eE.x0, projEnd.y);
    }
    ctx.stroke();

    // Horizon & Outer 24K Gold Rails
    ctx.strokeStyle = railColor;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(topL - 2, m.vanishY);
    ctx.lineTo(topR + 2, m.vanishY);
    ctx.moveTo(topL, m.vanishY);
    ctx.lineTo(endL, projEnd.y);
    ctx.moveTo(topR, m.vanishY);
    ctx.lineTo(endR, projEnd.y);
    ctx.stroke();

    // 3 Grand Piano Key Pads below `judgeY` (Ivory-Pearl / Espresso-Gold / Ivory-Pearl with 6px deep key travel!)
    for (let k = 0; k < LANE_COUNT; k++) {
      const eJ = laneEdgesAt(k, projBot, m);
      const eEnd = laneEdgesAt(k, projEnd, m);
      const press = laneKeyPress[k];
      const pressShift = press * 6.0;
      const active = press > 0.22;
      const goldActive = active && (isFever || laneFlashGold[k]);

      const padTopY = m.judgeY + 7 + pressShift;
      const padBotY = projEnd.y - 2 + pressShift;
      const padMidY = lerp(padTopY, padBotY, 0.74);

      const x0T = eJ.x0 + 3;
      const x1T = eJ.x1 - 3;
      const x0B = eEnd.x0 + 4;
      const x1B = eEnd.x1 - 4;
      const x0M = lerp(x0T, x0B, 0.74);
      const x1M = lerp(x1T, x1B, 0.74);

      const isCenterEbony = k === 1;
      const faceHex = active
        ? (goldActive ? '#FDE047' : (k === 0 ? '#00E5FF' : (k === 1 ? '#F472B6' : '#C084FC')))
        : (isCenterEbony ? '#291522' : '#FFFDF9');
      const lowerHex = active
        ? (goldActive ? '#D97706' : '#0284C7')
        : (isCenterEbony ? '#180B13' : '#E7D8C5');

      fillQuad(ctx, x0T, x1T, padTopY + 3, x1B, x0B, padBotY + 3, '#1B0911');
      fillQuad(ctx, x0T, x1T, padTopY, x1M, x0M, padMidY, faceHex);
      fillQuad(ctx, x0M, x1M, padMidY, x1B, x0B, padBotY, lowerHex);

      // Golden key-bed reflection glow when pressed!
      if (active) {
        fillQuad(ctx, x0T + 3, x1T - 3, padTopY + 1, x1M - 3, x0M + 3, lerp(padTopY, padMidY, 0.45), 'rgba(255, 255, 255, 0.36)');
      }

      ctx.strokeStyle = active ? '#FFFFFF' : '#F59E0B';
      ctx.lineWidth = active ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.moveTo(x0T, padTopY);
      ctx.lineTo(x1T, padTopY);
      ctx.lineTo(x1B, padBotY);
      ctx.lineTo(x0B, padBotY);
      ctx.closePath();
      ctx.stroke();

      const keyCx = (eJ.cx + eEnd.cx) * 0.5;
      const keyCy = (padTopY + padBotY) * 0.5 + 1;
      ctx.fillStyle = active ? '#2B111C' : (isCenterEbony ? '#FEF08A' : '#451A03');
      ctx.font = '900 14.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(KEY_LABELS[k], keyCx, keyCy);
    }

    // Glowing Golden Judgment Line & 3 Target Receptor Slots
    const imminentLane = [false, false, false];
    if (phase === 'playing') {
      for (let i = 0; i < activeChart.length; i++) {
        if (noteStates[i] !== 0) continue;
        const dtNote = activeChart[i].time - songTime;
        if (dtNote >= -0.08 && dtNote <= 0.34) {
          imminentLane[activeChart[i].lane] = true;
        }
      }
    }

    ctx.strokeStyle = isFever ? 'rgba(254, 240, 138, 0.68)' : 'rgba(253, 224, 71, 0.58)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(botL - 2, m.judgeY);
    ctx.lineTo(botR + 2, m.judgeY);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    for (let k = 0; k < LANE_COUNT; k++) {
      const eJ = laneEdgesAt(k, projBot, m);
      const pop = laneHitPop[k];
      const slotW = eJ.w * (0.86 + pop * 0.06);
      const slotH = 19 + pop * 6;

      ctx.save();
      ctx.translate(eJ.cx, m.judgeY);
      if (imminentLane[k] || pop > 0.1) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.36)';
        roundRectPath(ctx, -slotW * 0.5 - 3, -slotH * 0.5 - 3, slotW + 6, slotH + 6, 8);
        ctx.fill();
      }
      ctx.fillStyle = '#2B111C';
      roundRectPath(ctx, -slotW * 0.5, -slotH * 0.5, slotW, slotH, 6);
      ctx.fill();
      ctx.strokeStyle = (pop > 0.15 || imminentLane[k]) ? '#FFFBEB' : '#F59E0B';
      ctx.lineWidth = (pop > 0.15 || imminentLane[k]) ? 2.6 : 1.9;
      ctx.stroke();
      ctx.restore();
    }

    if (phase === 'ready') {
      drawHoldRibbon3D(ctx, 2, 0.18, 0.44, false, m);
      drawNoteBrick3D(ctx, 2, 0.44, 'hold', -1, false, m);
      drawNoteBrick3D(ctx, 1, 0.64, 'tap', -1, true, m);
      drawNoteBrick3D(ctx, 0, 0.84, 'gliss', 2, true, m);
      ctx.restore();
      return;
    }

    for (let i = 0; i < activeChart.length; i++) {
      const st = noteStates[i];
      if (st === 2 || st === 3) continue;
      const n = activeChart[i];
      if (n.type !== 'hold' || !(n.dur > 0)) continue;

      const headNormRaw = 1 - (n.time - songTime) / preset.leadSec;
      const tailNormRaw = 1 - (n.time + n.dur - songTime) / preset.leadSec;
      if (headNormRaw < 0 || tailNormRaw > 1.12) continue;

      const headNorm = st === 1 ? 1.0 : clamp(headNormRaw, 0, 1.12);
      const tailNorm = clamp(tailNormRaw, 0, 1.0);
      if (headNorm > tailNorm + 0.01) {
        drawHoldRibbon3D(ctx, n.lane, tailNorm, headNorm, st === 1, m);
      }
    }

    for (let i = activeChart.length - 1; i >= 0; i--) {
      const st = noteStates[i];
      if (st === 2 || st === 3) continue;
      const n = activeChart[i];
      const rawNorm = 1 - (n.time - songTime) / preset.leadSec;
      if (st !== 1 && (rawNorm < 0.01 || rawNorm > 1.13)) continue;

      const drawNorm = st === 1 ? 1.0 : rawNorm;
      const inSweet = st === 1 || Math.abs(n.time - songTime) <= preset.perfectWin;
      drawNoteBrick3D(ctx, n.lane, drawNorm, n.type, n.slideTo, inSweet, m);
    }

    ctx.restore();
  }

  function drawHudAndOverlays(ctx, w, m) {
    const { safe, cx } = m;
    const hudY = safe.top + 18;
    const isFever = feverTimer > 0;
    const rightEdge = Math.min(w - 10, safe.right - 6);

    // Subtle warm sunset-bronze veil above gameplay safe area so Douyin white status bar & username stay crisp
    ctx.fillStyle = 'rgba(92, 42, 16, 0.24)';
    ctx.fillRect(0, 0, w, Math.max(0, safe.top - 4));

    // Top-Left Score Badge (Warm Champagne-Ivory & Gold)
    drawBadge(ctx, safe.left + 52, hudY, `🎹 ${score.toLocaleString()}`, {
      bg: 'rgba(255, 251, 235, 0.94)',
      color: '#92400E',
      border: '#D97706',
      fontSize: 13,
      h: 27,
      padX: 9,
      maxWidth: 102,
    });

    // Top-Right Early Cash-Out Chip (No duplicate sound button! Douyin native 🔊 lives bottom-right)
    if (phase === 'playing') {
      cashOutRect = drawCashOutChip(ctx, rightEdge - 42, hudY, '🏆提前结算', {
        w: 82,
        h: 27,
        bg: '#FFFBEB',
        bgBottom: '#FDE68A',
        border: '#D97706',
        text: '#78350F',
      });
    } else {
      cashOutRect = null;
    }

    // Roomy Center Movement / FEVER Pill!
    const centerLeft = safe.left + 106;
    const centerRight = cashOutRect ? (rightEdge - 88) : rightEdge;
    const centerPillX = (centerLeft + centerRight) * 0.5;
    const maxCenterW = Math.max(82, centerRight - centerLeft);
    const actLabel = isFever
      ? `👑 FEVER×2 · ${Math.ceil(feverTimer)}s`
      : (ACT_INFO[currentAct] || ACT_INFO[1]).label;

    if (maxCenterW >= 74) {
      drawBadge(ctx, centerPillX, hudY, actLabel, {
        bg: (isFever || currentAct === 3) ? '#B45309' : 'rgba(255, 251, 235, 0.94)',
        color: (isFever || currentAct === 3) ? '#FFFBEB' : '#7C2D12',
        border: (isFever || currentAct === 3) ? '#FEF08A' : '#F59E0B',
        fontSize: 11.2,
        h: 27,
        padX: 8,
        maxWidth: maxCenterW,
      });
    }

    // Finite Song Progress Bar + Exact Time Indicator (`00:00 / 03:29`)
    const barW = Math.min(safe.width - 16, 344);
    const barX = (w - barW) * 0.5;
    const barY = safe.top + 36;
    const songProg = (phase === 'playing' || phase === 'finishing')
      ? clamp(songTime / CROATIAN_DURATION, 0, 1)
      : (phase === 'over' ? 1 : 0);

    ctx.fillStyle = 'rgba(120, 53, 15, 0.22)';
    roundRectPath(ctx, barX, barY, barW, 6, 3);
    ctx.fill();
    if (songProg > 0) {
      const fillW = Math.max(6, barW * songProg);
      ctx.fillStyle = (isFever || currentAct === 3) ? '#FDE047' : '#D97706';
      roundRectPath(ctx, barX, barY, fillW, 6, 3);
      ctx.fill();
    }
    // Movement milestone ticks on progress bar (Act 2 @ 61.5s, Act 3 @ 124.5s)
    for (const mSec of [61.5, 124.5]) {
      const mx = barX + (mSec / CROATIAN_DURATION) * barW;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(mx - 0.8, barY - 1, 1.6, 8);
    }

    ctx.save();
    ctx.font = '800 10px "PingFang SC", system-ui, sans-serif';
    ctx.fillStyle = currentAct === 3 || isFever ? '#FFFBEB' : '#7C2D12';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText('《克罗地亚狂想曲》马克西姆原声全曲', barX + 2, barY + 8);
    ctx.textAlign = 'right';
    ctx.fillStyle = currentAct === 3 || isFever ? '#FEF08A' : '#9A3412';
    ctx.fillText(`${formatMMSS(songTime)} / ${formatMMSS(CROATIAN_DURATION)}`, barX + barW - 2, barY + 8);
    ctx.restore();

    if (phase === 'ready') {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const diffs = [DIFF_PRESETS.easy, DIFF_PRESETS.master];
      for (let i = 0; i < 2; i++) {
        const r = diffPillRects[i];
        const active = diffKey === diffs[i].id;
        ctx.fillStyle = active ? (i === 0 ? '#D97706' : '#E11D48') : 'rgba(255, 251, 235, 0.94)';
        roundRectPath(ctx, r.x, r.y, r.w, r.h, 16);
        ctx.fill();
        ctx.strokeStyle = active ? '#FEF08A' : '#D97706';
        ctx.lineWidth = active ? 2.2 : 1.4;
        ctx.stroke();
        ctx.fillStyle = active ? '#FFFBEB' : '#78350F';
        ctx.font = '900 12.5px "PingFang SC", system-ui, sans-serif';
        ctx.fillText(diffs[i].label, r.x + r.w * 0.5, r.y + r.h * 0.5 + 0.5);
      }

      const legY = startBtnRect.y - 28;
      drawBadge(ctx, cx, legY, '🎹 马克西姆原声全曲：点三键卡点 · 金色刮奏一划三连爆!', {
        bg: 'rgba(255, 251, 235, 0.95)',
        color: '#92400E',
        border: '#D97706',
        fontSize: 11.5,
        h: 27,
        padX: 12,
        maxWidth: safe.width - 12,
      });

      const pulse = 1 + Math.sin(uiTime * 5.0) * 0.028;
      ctx.save();
      ctx.translate(cx, startBtnRect.y + startBtnRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -(startBtnRect.y + startBtnRect.h * 0.5));
      drawPillButton(ctx, startBtnRect, '开弹《克罗地亚狂想曲》 ▶', {
        icon: '🎹',
        bg: '#D97706',
        bgBottom: '#9A3412',
        text: '#FFFBEB',
        border: '#FDE68A',
        fontSize: 18,
        shimmer: uiTime,
      });
      ctx.restore();

      drawFeedFingerCue(ctx, cx, startBtnRect.y + startBtnRect.h + 26, uiTime, '点击任意处立即奏响钢琴神曲!', {
        light: true,
        ringColor: '253, 224, 71',
        badgeBg: 'rgba(255, 251, 235, 0.96)',
        badgeColor: '#78350F',
        badgeBorder: '#D97706',
      });
      ctx.restore();
      return;
    }

    const centerY = m.vanishY + m.runwayH * 0.34;
    if (combo >= 2) {
      const cScale = 1 + comboPop * 0.24;
      ctx.save();
      ctx.translate(cx, centerY - 26);
      ctx.scale(cScale, cScale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = '900 13px "PingFang SC", system-ui, sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#2B111C';
      ctx.strokeText('COMBO', 0, -17);
      ctx.fillStyle = isFever ? '#FDE047' : '#FEF08A';
      ctx.fillText('COMBO', 0, -17);

      ctx.font = '900 36px "Arial Black", "PingFang SC", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#2B111C';
      ctx.strokeText(`${combo}`, 0, 8);
      ctx.fillStyle = isFever ? '#FEF08A' : '#FFFFFF';
      ctx.fillText(`${combo}`, 0, 8);
      ctx.restore();
    }

    if (centerJudge.timer > 0) {
      const jScale = 1 + Math.sin(centerJudge.pop * Math.PI) * 0.30;
      ctx.save();
      ctx.globalAlpha = Math.min(1, centerJudge.timer * 3.2);
      ctx.translate(cx, centerY + 18);
      ctx.scale(jScale, jScale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (centerJudge.text === 'PERFECT') {
        drawFivePointStar(ctx, -68, -1, 7.5, 3.2, '#FDE047');
        drawFivePointStar(ctx, 68, -1, 7.5, 3.2, '#FDE047');
      }

      ctx.font = '900 27px "Arial Black", "PingFang SC", system-ui, sans-serif';
      ctx.lineWidth = 6.5;
      ctx.strokeStyle = '#2B111C';
      ctx.strokeText(centerJudge.text, 0, 0);
      ctx.fillStyle = centerJudge.color;
      ctx.fillText(centerJudge.text, 0, 0);

      if (centerJudge.sub) {
        ctx.font = '900 12.5px "PingFang SC", system-ui, sans-serif';
        ctx.lineWidth = 4;
        ctx.strokeText(centerJudge.sub, 0, 21);
        ctx.fillStyle = '#FEF08A';
        ctx.fillText(centerJudge.sub, 0, 21);
      }
      ctx.restore();
    }

    if (stageBanner.timer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, stageBanner.timer * 2.5);
      drawBadge(ctx, cx, m.vanishY + 18, stageBanner.text, {
        bg: 'rgba(255, 251, 235, 0.96)',
        color: '#92400E',
        border: '#D97706',
        fontSize: 12,
        h: 26,
        padX: 12,
        maxWidth: safe.width - 20,
      });
      ctx.restore();
    }
  }

  function computeGradeCard() {
    const totalJudged = Math.max(1, perfectCount + greatCount + goodCount + missCount);
    const hitCount = perfectCount + greatCount + goodCount;
    const hitRate = hitCount / totalJudged;
    const maestroImg = assets.getEggy('black', 'pose');
    const finishTag = earlyFinish ? '提前谢幕' : '《克罗地亚狂想曲》全曲完奏';

    if (!earlyFinish && (missCount === 0 || hitRate >= 0.92)) {
      return {
        title: '👑 SSS · 克罗地亚钢琴大师!',
        badge: `${finishTag} · 最高 ${maxCombo} 连击 (${Math.round(hitRate * 100)}%)`,
        subtitle: `PERFECT ${perfectCount} · GREAT ${greatCount} · MISS ${missCount}`,
        img: maestroImg,
        accent: '#D97706',
      };
    }
    if (hitRate >= 0.75) {
      return {
        title: '🎹 SS · 皇家首席蛋仔琴师!',
        badge: `${finishTag} · 最高 ${maxCombo} 连击 (${Math.round(hitRate * 100)}%)`,
        subtitle: `PERFECT ${perfectCount} · GREAT ${greatCount} · MISS ${missCount}`,
        img: maestroImg,
        accent: '#B45309',
      };
    }
    return {
      title: '✨ S · 狂想曲谢幕通关!',
      badge: `${finishTag} · 最高 ${maxCombo} 连击 (${Math.round(hitRate * 100)}%)`,
      subtitle: `PERFECT ${perfectCount} · GREAT ${greatCount} · 再弹一曲冲击SSS!`,
      img: maestroImg,
      accent: '#E11D48',
    };
  }

  function drawSparks(ctx) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < sparks.length; i++) {
      const p = sparks[i];
      ctx.globalAlpha = Math.min(1, p.life * 1.8);
      ctx.font = `900 ${Math.round(p.size)}px system-ui, sans-serif`;
      ctx.fillStyle = p.col;
      ctx.fillText(p.glyph, p.x, p.y);
    }
    ctx.restore();
  }

  function draw(ctx, w, h) {
    if (!layoutReady) layout(w, h);
    const actCfg = ACT_INFO[currentAct] || ACT_INFO[1];
    const isFever = feverTimer > 0;
    const actSkyTop = isFever ? '#FEF08A' : actCfg.skyTop;
    const actSkyMid = isFever ? '#F59E0B' : actCfg.skyMid;
    const actSkyBot = isFever ? '#9F1239' : actCfg.skyBot;

    drawCachedBg(ctx, w, h, actSkyTop, actSkyBot, actSkyMid);

    const m = getHighwayMetrics();
    const clockT = (phase === 'playing' || phase === 'finishing') ? songTime : uiTime;
    const beatFloat = (clockT - CROATIAN_PHASE_T0) / CROATIAN_BEAT_SEC;
    const energy = phase === 'playing'
      ? sampleRealEnergy(songTime)
      : (0.36 + Math.abs(Math.sin(beatFloat * Math.PI)) * 0.25);

    ctx.save();
    juice.applyShake(ctx, w, h);
    drawStageBackdropAndBand(ctx, w, m, energy, beatFloat);
    drawPianoHighway(ctx, m, beatFloat, clockT);
    drawSparks(ctx);
    juice.draw(ctx);
    ctx.restore();

    if (stageFlash > 0.02) {
      ctx.fillStyle = `rgba(255, 251, 235, ${stageFlash * 0.20})`;
      ctx.fillRect(0, 0, w, h);
    }

    drawHudAndOverlays(ctx, w, m);

    if (phase === 'over') {
      const grade = computeGradeCard();
      const res = drawResultCard(ctx, w, h, {
        title: grade.title,
        scoreText: `${score.toLocaleString()} 分`,
        badge: grade.badge,
        subtitle: grade.subtitle,
        img: grade.img,
        accent: grade.accent,
        btnLabel: '再弹一曲!',
        extraBtnLabel: diffKey === 'easy' ? '🔥 挑战狂想大师谱面' : '🌱 切换轻松畅弹谱面',
        theme: 'light',
      });
      resultBtnRect = res.btnRect;
      resultExtraBtnRect = res.extraRect;
    } else {
      resultBtnRect = null;
      resultExtraBtnRect = null;
    }
  }

  function restart() {
    resetShow(audio.unlocked);
  }

  function cancel() {
    activePointers.clear();
    glissQueue.length = 0;
    croatianAudio.stopBgm();
  }

  return {
    playable() { return true; },
    layout,
    update,
    pointer,
    draw,
    restart,
    cancel,
  };
}
