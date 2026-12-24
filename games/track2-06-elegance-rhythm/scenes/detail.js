import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  roundRectPath,
  hitRect,
  drawSprite,
  drawBadge,
  drawSoundButton,
  drawResultCard,
  createJuice,
} from '../../../shared/canvas-ui.js';
import {
  ELEGANCE_BPM,
  ELEGANCE_BEAT_SEC,
  ELEGANCE_DURATION,
  ELEGANCE_BEATMAP,
} from '../beatmap.js';

const BGM_URL = './assets/elegance_bgm.mp3';

// 3 Hot-Swappable Gentleman Swagger Prop Styles ("小选项")
const STYLE_OPTIONS = [
  { id: 'classic', label: '💐玫瑰公文包', accent: '#FB7185', fx: ['#FDE047', '#FB7185', '#F9A8D4', '#FFFFFF'] },
  { id: 'dual_fish', label: '🐟黄金双咸鱼', accent: '#38BDF8', fx: ['#38BDF8', '#FDE047', '#BAE6FD', '#FFFFFF'] },
  { id: 'top_hat', label: '🎩爵士礼帽秀', accent: '#FDE047', fx: ['#FDE047', '#C084FC', '#FEF08A', '#FFFFFF'] },
];

const STAGE_THEMES = [
  null,
  {
    name: '第一幕 · 晚风霓虹巷',
    bgTop: '#080d21',
    bgMid: '#18143c',
    bgBot: '#090f24',
    spot: 'rgba(56, 189, 248, 0.24)',
    tileA: 'rgba(56, 189, 248, 0.20)',
    tileB: 'rgba(244, 114, 182, 0.14)',
  },
  {
    name: '第二幕 · 雨夜小丑同台',
    bgTop: '#140826',
    bgMid: '#2b1148',
    bgBot: '#0d0c24',
    spot: 'rgba(244, 114, 182, 0.28)',
    tileA: 'rgba(244, 114, 182, 0.24)',
    tileB: 'rgba(168, 85, 247, 0.18)',
  },
  {
    name: '第三幕 · 红毯墨镜男团',
    bgTop: '#1b0819',
    bgMid: '#3b0d2c',
    bgBot: '#12091e',
    spot: 'rgba(251, 113, 133, 0.30)',
    tileA: 'rgba(251, 113, 133, 0.26)',
    tileB: 'rgba(56, 189, 248, 0.22)',
  },
  {
    name: '终幕高潮 · 金色维也纳殿堂',
    bgTop: '#1f1106',
    bgMid: '#45210a',
    bgBot: '#170d1c',
    spot: 'rgba(253, 224, 71, 0.36)',
    tileA: 'rgba(253, 224, 71, 0.30)',
    tileB: 'rgba(244, 114, 182, 0.24)',
  },
];

const APPROACH_SEC = 1.15; // Ring shrink approach lead time
const PERFECT_WIN = 0.14;  // +-140ms PERFECT
const GREAT_WIN = 0.25;    // +-250ms GREAT

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function drawBriefcase(ctx, x, y, tilt = 0, scale = 1, slipFish = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  // Peeking blue salted-fish tail (pops higher on comical slip!)
  const popY = slipFish * 9;
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.moveTo(7, -11 - popY);
  ctx.lineTo(18, -22 - popY);
  ctx.lineTo(13, -10 - popY);
  ctx.lineTo(21, -13 - popY);
  ctx.lineTo(11, -6 - popY);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, -12, 6, Math.PI, 0);
  ctx.stroke();

  ctx.fillStyle = '#1E293B';
  roundRectPath(ctx, -15, -12, 30, 22, 5);
  ctx.fill();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = '#FDE047';
  roundRectPath(ctx, -3.5, -3, 7, 4.5, 2);
  ctx.fill();
  ctx.restore();
}

function drawRoseBouquet(ctx, x, y, tilt = 0, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  ctx.fillStyle = '#F9A8D4';
  ctx.beginPath();
  ctx.moveTo(0, 16);
  ctx.lineTo(-13, -5);
  ctx.lineTo(13, -5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FDF2F8';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(0, 5, 3.2, 0, Math.PI * 2);
  ctx.fill();

  const roses = [
    [-6.5, -8.5, '#FB7185'],
    [6.5, -8, '#F43F5E'],
    [0, -12.5, '#E11D48'],
  ];
  for (let i = 0; i < roses.length; i++) {
    const [rx, ry, col] = roses[i];
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(rx, ry, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFE4E6';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(rx, ry, 2.8, 0, Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawJazzCane(ctx, x, y, tilt = 0, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(0, 24);
  ctx.stroke();

  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Golden pommel orb
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(0, -12, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawSingleRose(ctx, x, y, tilt = 0, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  ctx.strokeStyle = '#15803D';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(0, 14);
  ctx.stroke();

  ctx.fillStyle = '#E11D48';
  ctx.beginPath();
  ctx.arc(0, -7, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFE4E6';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, -7, 3, 0, Math.PI * 1.5);
  ctx.stroke();
  ctx.restore();
}

function drawGentlemanWear(ctx, cx, cy, scale = 1, withTopHat = false, bowColor = '#E11D48') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Dark gentleman sunglasses
  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, -21, -16, 18, 10.5, 3.2);
  ctx.fill();
  roundRectPath(ctx, 3, -16, 18, 10.5, 3.2);
  ctx.fill();
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-3, -12);
  ctx.lineTo(3, -12);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-17, -8);
  ctx.lineTo(-11.5, -13.5);
  ctx.moveTo(7, -8);
  ctx.lineTo(12.5, -13.5);
  ctx.stroke();

  // Bow-tie
  ctx.fillStyle = bowColor;
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.lineTo(-9.5, 12.5);
  ctx.lineTo(-9.5, 23.5);
  ctx.closePath();
  ctx.moveTo(0, 18);
  ctx.lineTo(9.5, 12.5);
  ctx.lineTo(9.5, 23.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(0, 18, 3, 0, Math.PI * 2);
  ctx.fill();

  // Silk Top Hat option
  if (withTopHat) {
    ctx.fillStyle = '#1E1B4B';
    roundRectPath(ctx, -26, -34, 52, 7, 3.5);
    ctx.fill();
    roundRectPath(ctx, -17, -58, 34, 26, 4);
    ctx.fill();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Gold ribbon band
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(-16, -39, 32, 5);
  }
  ctx.restore();
}

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio());
  const assets = progress.assets || (progress.assets = createAssetBank());
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_pose'], ['eggies', 'yellow_sit'],
    ['eggies', 'pink_pose'],
    ['eggies', 'blue_pose'],
    ['eggies', 'black_pose'],
    ['hunters', 'clown'],
    ['props', 'prop_fish'],
  ]);

  let W = 390;
  let H = 720;
  let layoutReady = false;
  let idleT = 0;

  // Dedicated Zero-Drift WebAudio + HTMLAudio Fallback BGM Player
  let bgmCtx = null;
  let bgmBuffer = null;
  let bgmDecoding = false;
  let bgmSource = null;
  let bgmGain = null;
  let bgmStartCtxTime = 0;
  let bgmPausedOffset = 0;
  let bgmHtml = null;
  let usingHtmlFallback = false;
  let isInterrupted = false;

  // Game Phase: 'ready' | 'playing' | 'result'
  let phase = 'ready';
  let songTime = 0;
  let styleIdx = 0; // 0: classic, 1: dual_fish, 2: top_hat
  let currentStage = 1;

  // Scoring & Rhythm Stats
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let perfectCount = 0;
  let greatCount = 0;
  let missCount = 0;

  // Dance Choreography Animation State
  let stepSide = 1;
  let stepHop = 0;       // 0..1 snappy gentleman step bounce
  let spinActive = false;
  let spinNoteIdx = -1;
  let spinAngle = 0;     // 0..2pi wide-arm 360 pirouette!
  let spinTickAccum = 0;
  let bowPose = 0;       // 0..1 final gentleman bow
  let slipTimer = 0;     // 0..0.32 comical puddle slip recovery
  let flashPop = 0;      // Red-carpet camera flash pulse
  let pointerHolding = false;
  let activePointerId = null;

  // Single crisp Rhythm Judgment Banner (replaces cleanly on every beat — zero overlapping floatText clutter!)
  const judgeCallout = { text: '', color: '#FDE047', timer: 0, pop: 0, size: 22 };
  const FIRST_SPIN_IDX = ELEGANCE_BEATMAP.findIndex((n) => n.type === 'spin');
  let introBeat1Fired = false;

  function showJudgeCallout(text, color = '#FDE047', size = 22, dur = 0.85) {
    judgeCallout.text = text;
    judgeCallout.color = color;
    judgeCallout.size = size;
    judgeCallout.timer = dur;
    judgeCallout.pop = 1.0;
  }

  // Per-note runtime status: 0 = pending, 1 = active_spin, 2 = hit, 3 = missed
  const noteStates = new Uint8Array(ELEGANCE_BEATMAP.length);

  // Zero-alloc rain drops & puddle ripples & floating rose petals
  const raindrops = Array.from({ length: 26 }, (_, i) => ({
    x: (i * 67) % 390,
    y: (i * 97) % 720,
    len: 12 + (i % 4) * 4,
    spd: 340 + (i % 5) * 45,
  }));
  const petals = []; // { x, y, vx, vy, rot, vrot, col, size, life }

  let soundRect = null;
  let resultBtnRect = null;
  const styleRects = [
    { x: 0, y: 0, w: 108, h: 32 },
    { x: 0, y: 0, w: 108, h: 32 },
    { x: 0, y: 0, w: 108, h: 32 },
  ];
  let bgCacheKey = '';
  let bgGrad = null;

  function ensureBgmContext() {
    if (bgmCtx) return bgmCtx;
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    try {
      bgmCtx = new AC();
    } catch (_) {
      bgmCtx = null;
    }
    return bgmCtx;
  }

  function preloadBgmBuffer() {
    if (bgmBuffer || bgmDecoding) return;
    const ac = ensureBgmContext();
    if (!ac || typeof fetch !== 'function') return;
    bgmDecoding = true;
    fetch(BGM_URL)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => (arr ? ac.decodeAudioData(arr) : null))
      .then((buf) => {
        if (buf) bgmBuffer = buf;
      })
      .catch(() => {})
      .finally(() => {
        bgmDecoding = false;
      });
  }

  function stopBgmPlayback(resetOffset = false) {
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
      bgmPausedOffset = 0;
      usingHtmlFallback = false;
    }
  }

  function syncBgmMuteGain() {
    const vol = audio.muted ? 0 : 0.78;
    if (bgmGain && bgmCtx) {
      try { bgmGain.gain.value = vol; } catch (_) {}
    }
    if (bgmHtml) {
      try { bgmHtml.volume = vol; } catch (_) {}
    }
  }

  function startBgmPlayback(fromOffset = 0) {
    stopBgmPlayback(false);
    const ac = ensureBgmContext();
    if (ac && ac.state === 'suspended') {
      try { ac.resume(); } catch (_) {}
    }

    if (ac && bgmBuffer) {
      try {
        const src = ac.createBufferSource();
        const gain = ac.createGain();
        src.buffer = bgmBuffer;
        gain.gain.value = audio.muted ? 0 : 0.78;
        src.connect(gain);
        gain.connect(ac.destination);
        const safeOffset = clamp(fromOffset, 0, Math.max(0, bgmBuffer.duration - 0.05));
        bgmStartCtxTime = ac.currentTime - safeOffset;
        src.start(0, safeOffset);
        bgmSource = src;
        bgmGain = gain;
        usingHtmlFallback = false;
        return;
      } catch (_) {}
    }

    // Immediate HTMLAudioElement fallback if decodeAudioData hasn't completed yet on first tap!
    preloadBgmBuffer();
    if (!bgmHtml) {
      bgmHtml = new Audio(BGM_URL);
      bgmHtml.preload = 'auto';
    }
    try {
      bgmHtml.currentTime = clamp(fromOffset, 0, ELEGANCE_DURATION);
      bgmHtml.volume = audio.muted ? 0 : 0.78;
      const p = bgmHtml.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
      usingHtmlFallback = true;
    } catch (_) {
      usingHtmlFallback = false;
    }
  }

  // Bind host & browser audio interruption hooks cleanly
  function onInterruptBegin() {
    isInterrupted = true;
    if (phase === 'playing') {
      bgmPausedOffset = songTime;
      stopBgmPlayback(false);
    }
  }

  function onInterruptEnd() {
    if (!isInterrupted) return;
    isInterrupted = false;
    if (phase === 'playing' && bridge.isDetailActive?.()) {
      startBgmPlayback(bgmPausedOffset);
    }
  }

  if (typeof window !== 'undefined') {
    if (window.dy && typeof window.dy.onAudioInterruptionBegin === 'function') {
      try { window.dy.onAudioInterruptionBegin(onInterruptBegin); } catch (_) {}
    }
    if (window.dy && typeof window.dy.onAudioInterruptionEnd === 'function') {
      try { window.dy.onAudioInterruptionEnd(onInterruptEnd); } catch (_) {}
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) onInterruptBegin();
        else onInterruptEnd();
      });
    }
  }

  function spawnPetals(cx, cy, count = 10) {
    const pal = STYLE_OPTIONS[styleIdx].fx;
    for (let i = 0; i < count; i++) {
      if (petals.length >= 56) break;
      const ang = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
      const sp = 95 + Math.random() * 195;
      petals.push({
        x: cx + (Math.random() - 0.5) * 34,
        y: cy + (Math.random() - 0.5) * 18,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 45,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 11,
        col: pal[i % pal.length],
        size: 5 + (i % 3) * 2,
        life: 0.85 + Math.random() * 0.35,
      });
    }
  }

  function resetShow(autoStart = false) {
    stopBgmPlayback(true);
    noteStates.fill(0);
    petals.length = 0;
    juice.clear();
    judgeCallout.timer = 0;
    judgeCallout.pop = 0;

    songTime = 0;
    bgmPausedOffset = 0;
    currentStage = 1;
    score = 0;
    combo = 0;
    maxCombo = 0;
    perfectCount = 0;
    greatCount = 0;
    missCount = 0;

    stepSide = 1;
    stepHop = 0;
    spinActive = false;
    spinNoteIdx = -1;
    spinAngle = 0;
    spinTickAccum = 0;
    bowPose = 0;
    slipTimer = 0;
    flashPop = 0;
    pointerHolding = false;
    activePointerId = null;
    introBeat1Fired = false;
    bgCacheKey = '';

    if (autoStart) {
      phase = 'playing';
      startBgmPlayback(0);
      stepHop = 0.85;
      juice.ring(W * 0.5, getStageFloorY() + 8, 86, '#FDE047');
    } else {
      phase = 'ready';
      preloadBgmBuffer();
    }
  }

  function getStageFloorY() {
    const safe = bridge.getSafeRect();
    return Math.round(clamp(safe.top + (safe.bottom - safe.top) * 0.61, 360, H - 155));
  }

  function updateStyleButtonsLayout() {
    const safe = bridge.getSafeRect();
    const gap = 8;
    const totalW = Math.min(safe.width - 6, 356);
    const pillW = Math.floor((totalW - gap * 2) / 3);
    const startX = (W - (pillW * 3 + gap * 2)) * 0.5;
    const pillY = safe.bottom - 38;
    for (let i = 0; i < 3; i++) {
      styleRects[i].x = startX + i * (pillW + gap);
      styleRects[i].y = pillY;
      styleRects[i].w = pillW;
      styleRects[i].h = 32;
    }
  }

  function awardHit(noteIdx, absErr) {
    const note = ELEGANCE_BEATMAP[noteIdx];
    const isPerfect = absErr <= PERFECT_WIN;
    const floorY = getStageFloorY();
    const cx = W * 0.5;

    combo++;
    if (combo > maxCombo) maxCombo = combo;
    if (isPerfect) perfectCount++;
    else greatCount++;

    const stageMult = 1 + (currentStage - 1) * 0.25;
    const pts = Math.round((isPerfect ? 160 : 100) * stageMult + Math.min(120, combo * 6));
    score += pts;
    progress.score = score;

    slipTimer = 0;
    stepSide = -stepSide;
    stepHop = 1.0;
    if (currentStage >= 3) flashPop = 0.75;

    if (note.type === 'spin') {
      noteStates[noteIdx] = 1; // active_spin
      spinActive = true;
      spinNoteIdx = noteIdx;
      spinAngle = 0;
      spinTickAccum = 0;
      audio.play('combo', 0.78, 1.24);
      juice.ring(cx, floorY + 8, 108, '#FB7185');
      showJudgeCallout(`🌹 ${note.cue || '展臂360°优雅转圈!'}`, '#FDE047', 23);
      spawnPetals(cx, floorY - 38, 14);
      return;
    }

    noteStates[noteIdx] = 2;
    if (note.type === 'bow') {
      bowPose = 1.0;
      flashPop = 1.0;
      score += 380;
      audio.play('win', 0.85, 1.08);
      audio.play('firework', 0.78, 1.05);
      juice.addShake(12);
      juice.ring(cx, floorY + 8, 145, '#FDE047');
      spawnPetals(cx, floorY - 48, 26);
      showJudgeCallout('🎩 完美优雅谢幕! +540', '#FDE047', 24);
      return;
    }

    // Crisp musical accompaniment tap feedback
    const sfxName = styleIdx === 1 ? 'fish_slap' : (isPerfect ? 'combo' : 'pop');
    const pitch = styleIdx === 1 ? 1.18 : (1.02 + (noteIdx % 5) * 0.06);
    audio.play(sfxName, isPerfect ? 0.56 : 0.48, pitch);

    juice.addShake(isPerfect ? 5.5 : 3);
    juice.ring(cx, floorY + 8, isPerfect ? 92 : 74, isPerfect ? '#FDE047' : '#38BDF8');
    spawnPetals(cx, floorY - 26, isPerfect ? 10 : 6);

    const tag = note.cue
      ? `✨ ${note.cue}! +${pts}`
      : (isPerfect
        ? (combo >= 5 ? `👑 优雅PERFECT ×${combo}!` : `👑 优雅PERFECT +${pts}`)
        : `✨ 丝滑卡点 +${pts}`);
    showJudgeCallout(tag, isPerfect ? '#FDE047' : '#7DD3FC', isPerfect ? 22 : 19);
  }

  function tryHitCurrentNote() {
    let bestIdx = -1;
    let bestAbs = 1e9;

    for (let i = 0; i < ELEGANCE_BEATMAP.length; i++) {
      if (noteStates[i] !== 0) continue;
      const note = ELEGANCE_BEATMAP[i];
      const delta = songTime - note.time;
      const absD = Math.abs(delta);
      // Allow catching a spin hold even if tapped slightly after its start!
      if (note.type === 'spin' && delta > 0 && delta <= note.dur * 0.65) {
        bestIdx = i;
        bestAbs = Math.min(absD, GREAT_WIN * 0.8);
        break;
      }
      if (absD <= GREAT_WIN && absD < bestAbs) {
        bestAbs = absD;
        bestIdx = i;
      }
    }

    if (bestIdx >= 0) {
      awardHit(bestIdx, bestAbs);
      return true;
    }

    // Free rhythmic freestyle bounce between notes (zero penalty so tapping along to sub-beats feels joyful!)
    stepSide = -stepSide;
    stepHop = 0.65;
    audio.play('click', 0.28, 1.2);
    juice.ring(W * 0.5, getStageFloorY() + 8, 52, 'rgba(253, 224, 71, 0.45)');
    return false;
  }

  function completeSpinHold(noteIdx, fullHold) {
    if (noteIdx < 0 || noteIdx >= ELEGANCE_BEATMAP.length) return;
    noteStates[noteIdx] = 2;
    spinActive = false;
    spinNoteIdx = -1;

    const floorY = getStageFloorY();
    const cx = W * 0.5;
    const bonus = fullHold ? 280 : 140;
    score += bonus;
    progress.score = score;
    flashPop = 0.9;
    stepHop = 0.95;

    audio.play('win', 0.72, 1.18);
    juice.addShake(fullHold ? 10 : 5);
    juice.ring(cx, floorY + 8, 128, '#FDE047');
    spawnPetals(cx, floorY - 44, fullHold ? 20 : 10);
    showJudgeCallout(
      fullHold ? `🌹 360°满分优雅回旋! +${bonus}` : `✨ 潇洒转圈 +${bonus}`,
      '#FDE047',
      23,
    );
  }

  function computeEnding() {
    const totalNotes = ELEGANCE_BEATMAP.length;
    const hitTotal = perfectCount + greatCount;
    const acc = Math.round((hitTotal / Math.max(1, totalNotes)) * 100);

    if (missCount === 0 || (acc >= 92 && perfectCount >= 26)) {
      return {
        title: '👑 优雅之神 · 永不过时',
        badge: `🎩 命中率 ${acc}% · 最高 ${maxCombo} 连击 (${perfectCount} Perfect)`,
        subtitle: '手拎咸鱼公文包与玫瑰花，连惊魂小丑都被你的360°舞步折服!',
        img: assets.getEggy('yellow', 'pose'),
        accent: '#FDE047',
      };
    }
    if (acc >= 70) {
      return {
        title: '🌹 红毯墨镜华尔兹大师',
        badge: `✨ 命中率 ${acc}% · 最高 ${maxCombo} 连击`,
        subtitle: '踩准八音盒缩圈点屏、遇到玫瑰金环长按即可触发满分360°回旋!',
        img: assets.getHunter('clown'),
        accent: '#FB7185',
      };
    }
    return {
      title: '🕶️ 只要我不尴尬绅士蛋',
      badge: `🎵 完成纯享演出 · 最高 ${maxCombo} 连击`,
      subtitle: '跟着84BPM电钢琴节拍看准脚下金圈重合点一下，轻松全连!',
      img: assets.getEggy('yellow', 'sit'),
      accent: '#38BDF8',
    };
  }

  function layout(w, h) {
    W = w;
    H = h;
    bgCacheKey = '';
    updateStyleButtonsLayout();
    if (!layoutReady) {
      layoutReady = true;
      preloadBgmBuffer();
    }
  }

  function update(dt) {
    if (!layoutReady) layout(W, H);
    idleT += dt;
    stepHop = Math.max(0, stepHop - dt * 3.4);
    slipTimer = Math.max(0, slipTimer - dt * 3.2);
    flashPop = Math.max(0, flashPop - dt * 2.8);
    if (judgeCallout.timer > 0) {
      judgeCallout.timer = Math.max(0, judgeCallout.timer - dt);
    }
    if (judgeCallout.pop > 0) {
      judgeCallout.pop = Math.max(0, judgeCallout.pop - dt * 5.2);
    }
    if (bowPose > 0 && phase !== 'result') {
      bowPose = Math.max(0.35, bowPose - dt * 0.6);
    }
    juice.update(dt);

    // Update rain & rose petals
    for (let i = 0; i < raindrops.length; i++) {
      const r = raindrops[i];
      r.y += r.spd * dt;
      r.x -= 36 * dt;
      if (r.y > H) {
        r.y = -15;
        r.x = (r.x + W + 47) % W;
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
      p.vy += 320 * dt;
      p.rot += p.vrot * dt;
    }

    if (phase !== 'playing' || isInterrupted) return;

    // Sample-accurate musical clock!
    if (!usingHtmlFallback && bgmCtx && bgmSource) {
      songTime = Math.max(songTime, bgmCtx.currentTime - bgmStartCtxTime);
    } else if (usingHtmlFallback && bgmHtml && !bgmHtml.paused) {
      songTime = Math.max(songTime, bgmHtml.currentTime);
    } else {
      songTime += dt;
    }

    // Crisp Beat-1 (0.714s) intro pulse during the 1.43s 2-beat intro before Note #1!
    if (!introBeat1Fired && songTime >= ELEGANCE_BEAT_SEC * 0.96) {
      introBeat1Fired = true;
      stepHop = Math.max(stepHop, 0.52);
      const floorY = getStageFloorY();
      juice.ring(W * 0.5, floorY + 10, 104, '#FDE047');
      showJudgeCallout('🎵 预备 · 踩拍!', '#FDE047', 22, 0.62);
    }

    // Check stage evolution transitions (Bars 0..2 = Stg 1, 3..5 = Stg 2, 6..8 = Stg 3, 9..11 = Stg 4)
    const nextStage = songTime >= 35.6 * ELEGANCE_BEAT_SEC
      ? 4
      : (songTime >= 23.6 * ELEGANCE_BEAT_SEC
        ? 3
        : (songTime >= 11.6 * ELEGANCE_BEAT_SEC ? 2 : 1));
    if (nextStage > currentStage) {
      currentStage = nextStage;
      bgCacheKey = '';
      flashPop = 1.0;
      const floorY = getStageFloorY();
      juice.ring(W * 0.5, floorY - 24, 150, '#FDE047');
      spawnPetals(W * 0.5, floorY - 50, 18);
    }

    // Active 360° Wide-Arm Spin Hold update!
    if (spinActive && spinNoteIdx >= 0) {
      const sn = ELEGANCE_BEATMAP[spinNoteIdx];
      const endT = sn.time + sn.dur;
      spinAngle += dt * Math.PI * 2.5;
      if (pointerHolding) {
        spinTickAccum += dt;
        if (spinTickAccum >= 0.14) {
          spinTickAccum -= 0.14;
          score += 30;
          progress.score = score;
          spawnPetals(W * 0.5, getStageFloorY() - 36, 3);
        }
      }
      if (songTime >= endT) {
        completeSpinHold(spinNoteIdx, pointerHolding);
      } else if (!pointerHolding && songTime >= sn.time + 0.30) {
        completeSpinHold(spinNoteIdx, false);
      }
    }

    // Auto-start spin if player was ALREADY holding finger down right across spin start!
    if (!spinActive && pointerHolding) {
      for (let i = 0; i < ELEGANCE_BEATMAP.length; i++) {
        if (noteStates[i] !== 0) continue;
        const n = ELEGANCE_BEATMAP[i];
        if (n.type === 'spin' && Math.abs(songTime - n.time) <= PERFECT_WIN) {
          awardHit(i, 0.04);
          break;
        }
      }
    }

    // Check missed notes (gentle slapstick recovery, never game over!)
    for (let i = 0; i < ELEGANCE_BEATMAP.length; i++) {
      if (noteStates[i] !== 0) continue;
      const n = ELEGANCE_BEATMAP[i];
      const lateLimit = n.type === 'spin' ? n.time + Math.min(0.45, n.dur * 0.5) : n.time + GREAT_WIN;
      if (songTime > lateLimit) {
        noteStates[i] = 3;
        missCount++;
        combo = 0;
        slipTimer = 1.0;
        audio.play('boing', 0.38, 0.86);
        showJudgeCallout('🎩 只要我不尴尬!', '#FDA4AF', 19);
      }
    }

    // End of show -> Grand Result Card!
    if (songTime >= ELEGANCE_DURATION - 0.15) {
      stopBgmPlayback(true);
      phase = 'result';
      progress.score = score;
      audio.play('win', 0.85);
      audio.play('firework', 0.78);
    }
  }

  function pointer(type, pt) {
    if (type === 'pointerdown') {
      audio.unlock();
      preloadBgmBuffer();

      if (soundRect && hitRect(pt, soundRect)) {
        audio.toggleMute();
        syncBgmMuteGain();
        if (!audio.muted) audio.play('click', 0.6);
        return;
      }

      if (phase === 'result') {
        if (resultBtnRect && hitRect(pt, resultBtnRect)) {
          audio.play('click', 0.72, 1.1);
          resetShow(true);
        }
        return;
      }

      // Check 3 bottom swagger style option pills ("小选项")
      let switchedStyle = false;
      for (let i = 0; i < styleRects.length; i++) {
        if (hitRect(pt, styleRects[i])) {
          styleIdx = i;
          switchedStyle = true;
          audio.play('pop', 0.55, 1.12 + i * 0.1);
          spawnPetals(W * 0.5, getStageFloorY() - 36, 8);
          break;
        }
      }

      pointerHolding = true;
      activePointerId = pt.id;

      if (phase === 'ready') {
        // If user tapped a style pill while on ready screen, preview the new style; tapping stage starts the show!
        if (!switchedStyle) {
          resetShow(true);
        } else {
          stepHop = 0.85;
          stepSide = -stepSide;
        }
        return;
      }

      if (phase === 'playing') {
        // Even if player tapped a style pill mid-song, STILL check if a beat is in window so combo never breaks!
        if (switchedStyle) {
          for (let i = 0; i < ELEGANCE_BEATMAP.length; i++) {
            if (noteStates[i] === 0 && Math.abs(songTime - ELEGANCE_BEATMAP[i].time) <= GREAT_WIN) {
              tryHitCurrentNote();
              break;
            }
          }
        } else {
          tryHitCurrentNote();
        }
      }
    } else if (type === 'pointerup' || type === 'pointercancel') {
      if (activePointerId === null || pt.id === activePointerId) {
        pointerHolding = false;
        activePointerId = null;
      }
    }
  }

  function drawDancerProps(ctx, x, y, armSpread, sway, scale = 1, isSpinning = false) {
    const fishImg = assets.getProp('prop_fish');
    const slip = slipTimer;

    // Left & Right hand offsets (spread wide horizontally during 360° pirouette!)
    const lx = x - (38 + armSpread * 22) * scale;
    const rx = x + (39 + armSpread * 22) * scale;
    const hy = y + (8 - armSpread * 10) * scale;
    const spinWobble = isSpinning ? Math.sin(spinAngle * 2) * 0.25 : 0;

    if (styleIdx === 0) {
      // 💐 玫瑰公文包 (Classic Yellow-Shirt Gentleman)
      drawBriefcase(ctx, lx, hy + stepSide * 3, sway - 0.16 - armSpread * 0.35 + spinWobble, 0.94 * scale, slip);
      drawRoseBouquet(ctx, rx, hy - stepSide * 3, sway + 0.22 + armSpread * 0.35 - spinWobble, 0.98 * scale);
    } else if (styleIdx === 1) {
      // 🐟 黄金双咸鱼
      const rotL = isSpinning ? -spinAngle * 1.8 : sway - 0.55 - armSpread * 0.5;
      const rotR = isSpinning ? spinAngle * 1.8 : sway + 0.55 + armSpread * 0.5;
      drawSprite(ctx, fishImg, lx, hy, 48 * scale, 48 * scale, { rot: rotL });
      drawSprite(ctx, fishImg, rx, hy, 48 * scale, 48 * scale, { rot: rotR });
    } else {
      // 🎩 爵士礼帽秀 (Golden Jazz Cane + Single Crimson Rose)
      drawJazzCane(ctx, lx, hy + 4 * scale, sway - 0.2 - armSpread * 0.45, 0.95 * scale);
      drawSingleRose(ctx, rx, hy - 2 * scale, sway + 0.25 + armSpread * 0.35, 1.15 * scale);
    }
  }

  function drawStageEnvironment(ctx, w, h, floorY) {
    const theme = STAGE_THEMES[currentStage] || STAGE_THEMES[1];
    const key = `${w}|${h}|${currentStage}`;
    if (key !== bgCacheKey) {
      bgCacheKey = key;
      bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, theme.bgTop);
      bgGrad.addColorStop(0.55, theme.bgMid);
      bgGrad.addColorStop(1, theme.bgBot);
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const beatPulse = phase === 'playing'
      ? Math.abs(Math.sin((songTime / ELEGANCE_BEAT_SEC) * Math.PI))
      : Math.abs(Math.sin((idleT * (ELEGANCE_BPM / 60)) * Math.PI));

    // Overhead Stage Spotlight Cones
    ctx.save();
    const beamCount = currentStage >= 4 ? 3 : (currentStage >= 2 ? 2 : 1);
    for (let b = 0; b < beamCount; b++) {
      const bx = beamCount === 1 ? cx : (cx + (b - (beamCount - 1) * 0.5) * 96);
      const swayX = Math.sin((phase === 'playing' ? songTime : idleT) * 1.8 + b) * 22;
      ctx.fillStyle = theme.spot;
      ctx.beginPath();
      ctx.moveTo(bx - 18, 0);
      ctx.lineTo(bx + 18, 0);
      ctx.lineTo(bx + swayX + 96, floorY + 70);
      ctx.lineTo(bx + swayX - 96, floorY + 70);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 2.5D Neon Rain-Puddle Checkerboard Runway
    const horizonY = Math.max(115, floorY - 195);
    const botY = h - 44;
    ctx.save();
    for (let row = 0; row < 6; row++) {
      const p0 = Math.pow(row / 6, 1.45);
      const p1 = Math.pow((row + 1) / 6, 1.45);
      const y0 = horizonY + p0 * (botY - horizonY);
      const y1 = horizonY + p1 * (botY - horizonY);
      const w0 = 56 + p0 * (w * 0.56);
      const w1 = 56 + p1 * (w * 0.56);

      for (let col = -2; col < 2; col++) {
        const isLit = ((row + col) & 1) === 0;
        ctx.fillStyle = isLit ? theme.tileA : theme.tileB;
        if (currentStage === 4 && isLit) {
          ctx.globalAlpha = 0.55 + beatPulse * 0.45;
        }
        ctx.beginPath();
        ctx.moveTo(cx + (col / 2) * w0, y0);
        ctx.lineTo(cx + ((col + 1) / 2) * w0, y0);
        ctx.lineTo(cx + ((col + 1) / 2) * w1, y1);
        ctx.lineTo(cx + (col / 2) * w1, y1);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    // Diagonal evening rain streaks (Stages 1 & 2) or golden stardust (Stages 3 & 4)
    if (currentStage <= 2) {
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i < raindrops.length; i++) {
        const r = raindrops[i];
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - 4, r.y + r.len);
      }
      ctx.stroke();
    } else {
      ctx.fillStyle = currentStage === 4 ? 'rgba(253, 224, 71, 0.45)' : 'rgba(249, 168, 212, 0.35)';
      for (let i = 0; i < raindrops.length; i++) {
        const r = raindrops[i];
        ctx.beginPath();
        ctx.arc(r.x, r.y, 1.8 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawRhythmRingsAndRunwayNotes(ctx, w, floorY) {
    const cx = w * 0.5;
    const ringY = floorY + 10;
    const targetRx = 52;
    const targetRy = 20;
    const horizonY = Math.max(120, floorY - 190);

    ctx.save();

    // Base Golden Footstep Target Halo right around Eggy's feet!
    const pulse = phase === 'playing'
      ? Math.abs(Math.sin((songTime / ELEGANCE_BEAT_SEC) * Math.PI))
      : Math.abs(Math.sin(idleT * 4.4));

    ctx.fillStyle = spinActive
      ? 'rgba(244, 114, 182, 0.24)'
      : 'rgba(253, 224, 71, 0.14)';
    ctx.beginPath();
    ctx.ellipse(cx, ringY, targetRx + pulse * 4, targetRy + pulse * 1.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = spinActive ? '#FB7185' : '#FDE047';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.ellipse(cx, ringY, targetRx, targetRy, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (phase === 'ready') {
      // Beat-synced demo shrinking ring + animated concentric tap-hand ripple right on Eggy's golden footstep ring!
      const beatCycle = (idleT * (ELEGANCE_BPM / 60)) % 1;
      const demoFrac = 1 - beatCycle;
      const drx = targetRx + demoFrac * 68;
      const dry = targetRy + demoFrac * 26;
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.28 + (1 - demoFrac) * 0.72})`;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.ellipse(cx, ringY, drx, dry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Concentric golden hit ripple when demo ring reaches the footstep ring
      for (let k = 0; k < 2; k++) {
        const rp = (beatCycle + k * 0.45) % 1;
        ctx.strokeStyle = `rgba(253, 224, 71, ${(1 - rp) * 0.78})`;
        ctx.lineWidth = 2.8 - rp * 1.4;
        ctx.beginPath();
        ctx.ellipse(cx, ringY, targetRx + rp * 34, targetRy + rp * 13, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Animated tapping 👆 hand right on the golden footstep ring!
      const tapDip = demoFrac < 0.25 ? (1 - demoFrac / 0.25) * 9 : 0;
      ctx.font = '900 28px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(15, 23, 42, 0.7)';
      ctx.shadowBlur = 8;
      ctx.fillText('👆', cx + 34, ringY + 14 - tapDip);
      ctx.shadowBlur = 0;
      ctx.restore();
      return;
    }

    // Draw Beat-1 intro expanding golden ripple on the ring before Note #1!
    if (songTime >= ELEGANCE_BEAT_SEC * 0.90 && songTime <= ELEGANCE_BEAT_SEC * 1.52) {
      const bp = clamp((songTime - ELEGANCE_BEAT_SEC * 0.90) / (ELEGANCE_BEAT_SEC * 0.62), 0, 1);
      ctx.strokeStyle = `rgba(253, 224, 71, ${(1 - bp) * 0.9})`;
      ctx.lineWidth = 4 - bp * 2;
      ctx.beginPath();
      ctx.ellipse(cx, ringY, targetRx + bp * 44, targetRy + bp * 17, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw upcoming shrinking concentric halos + runway musical note beacons!
    let microPromptNote = null;
    for (let i = 0; i < ELEGANCE_BEATMAP.length; i++) {
      const st = noteStates[i];
      if (st === 2 || st === 3) continue;
      const n = ELEGANCE_BEATMAP[i];
      const timeUntil = n.time - songTime;
      if (timeUntil > APPROACH_SEC * 1.45) break;

      if (st === 1 && n.type === 'spin') {
        // Active 360° Spin Hold Progress Ring!
        const prog = clamp((songTime - n.time) / Math.max(0.1, n.dur), 0, 1);
        ctx.strokeStyle = '#FDF2F8';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.ellipse(cx, ringY, targetRx + 10, targetRy + 5, 0, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * prog);
        ctx.stroke();
        continue;
      }

      if (timeUntil >= -GREAT_WIN && timeUntil <= APPROACH_SEC) {
        const frac = clamp(timeUntil / APPROACH_SEC, 0, 1);
        const rx = targetRx + frac * 84;
        const ry = targetRy + frac * 33;
        const isSpin = n.type === 'spin';
        const isBow = n.type === 'bow';
        const inSweetSpot = Math.abs(timeUntil) <= PERFECT_WIN;

        ctx.strokeStyle = inSweetSpot
          ? '#FFFFFF'
          : (isSpin ? '#FB7185' : (isBow ? '#FDE047' : '#38BDF8'));
        ctx.lineWidth = isSpin || isBow ? 4.8 : (inSweetSpot ? 4.5 : 3.2);
        ctx.globalAlpha = clamp(1.15 - frac * 0.75, 0.25, 1);
        ctx.beginPath();
        ctx.ellipse(cx, ringY, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        if (isSpin) {
          // Second inner rose-gold ring to unmistakably signal "PRESS & HOLD 360° SPIN!"
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.ellipse(cx, ringY, rx + 8, ry + 3.5, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Gliding musical note bead coming down the center neon runway into Eggy's feet
        const ny = ringY - frac * (ringY - horizonY - 18);
        const bScale = 1.05 - frac * 0.45;
        ctx.fillStyle = isSpin ? '#FB7185' : '#FDE047';
        ctx.beginPath();
        ctx.arc(cx, ny, 9 * bScale, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.font = `900 ${Math.round(11 * bScale)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isSpin ? '↻' : '♪', cx, ny + 0.5);
        ctx.globalAlpha = 1;

        // Capture real-time in-ring micro-prompt for first 2 Tap notes and first Rose-Spin Hold note!
        if (!microPromptNote && (i === 0 || i === 1 || i === FIRST_SPIN_IDX)) {
          microPromptNote = { idx: i, isSpin, ry, inSweetSpot, frac };
        }
      }
    }

    // Real-Time In-Ring Micro-Prompt attached directly to the shrinking ring!
    if (microPromptNote && !spinActive) {
      const { isSpin, ry, inSweetSpot } = microPromptNote;
      const tagY = Math.min(styleRects[0].y - 22, ringY + ry + 16);
      const label = isSpin
        ? (inSweetSpot ? '🌹 按住转圈!' : '🌹 长按转圈!')
        : (inSweetSpot ? '👆 点!' : '缩圈重合 · 点!');
      const popSc = inSweetSpot ? 1.08 : 1.0;

      // Short glowing connector tick touching the shrinking ring's front edge
      ctx.strokeStyle = isSpin ? '#FB7185' : (inSweetSpot ? '#4ADE80' : '#38BDF8');
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx, ringY + ry + 1);
      ctx.lineTo(cx, Math.max(ringY + ry + 2, tagY - 12));
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, tagY);
      ctx.scale(popSc, popSc);
      drawBadge(ctx, 0, 0, label, {
        bg: isSpin
          ? 'rgba(190, 24, 93, 0.94)'
          : (inSweetSpot ? 'rgba(22, 163, 74, 0.95)' : 'rgba(15, 23, 42, 0.90)'),
        color: isSpin || inSweetSpot ? '#FFFBEB' : '#7DD3FC',
        border: isSpin ? '#FDE047' : (inSweetSpot ? '#86EFAC' : '#38BDF8'),
        fontSize: 13,
        h: 25,
        padX: 11,
      });
      ctx.restore();
    }

    ctx.restore();
  }

  function drawDancersCast(ctx, w, floorY) {
    const cx = w * 0.5;
    const beatOsc = phase === 'playing'
      ? Math.sin((songTime / ELEGANCE_BEAT_SEC) * Math.PI)
      : Math.sin((idleT * (ELEGANCE_BPM / 60)) * Math.PI);
    const grooveBounce = Math.abs(beatOsc) * 9 + Math.sin(stepHop * Math.PI) * 20;
    const armSpread = spinActive ? 1.0 : (bowPose > 0 ? 0.65 : Math.sin(stepHop * Math.PI) * 0.25);
    const spinScaleX = spinActive ? Math.cos(spinAngle) : 1;
    const slipRot = slipTimer > 0 ? Math.sin(slipTimer * Math.PI * 3) * 0.36 : 0;
    const bowRot = bowPose > 0 ? 0.22 * bowPose : 0;
    const bodySway = (spinActive ? Math.sin(spinAngle) * 0.14 : stepSide * Math.sin(stepHop * Math.PI) * 0.14 + beatOsc * 0.06) + slipRot + bowRot;

    // 1. Stage 3+: V-Formation Sunglasses Eggy Backup Boyband (Pink, Blue, Black)!
    if (currentStage >= 3) {
      const crew = [
        { id: 'pink', ox: -112, oy: -42 },
        { id: 'blue', ox: 112, oy: -42 },
        { id: 'black', ox: -68, oy: -72 },
      ];
      for (let i = 0; i < crew.length; i++) {
        const c = crew[i];
        const bx = cx + c.ox;
        const by = floorY + c.oy - grooveBounce * 0.78;
        drawSprite(ctx, assets.getEggy(c.id, 'pose'), bx, by, 68, 68, {
          scaleX: spinActive ? (Math.abs(spinScaleX) < 0.28 ? 0.28 : Math.abs(spinScaleX)) : 1,
          rot: bodySway * (i % 2 === 0 ? 1 : -1),
          shadow: true,
        });
        if (!spinActive || spinScaleX > 0.15) {
          drawGentlemanWear(ctx, bx, by - 1, 0.64, styleIdx === 2, '#FDE047');
        }
      }
    }

    // 2. Stage 2+: Co-Star Joker / Clown (`惊魂小丑`) Dancing Side-by-Side with Crimson Rose!
    if (currentStage >= 2) {
      const jx = cx + 76;
      const jy = floorY - 56 - grooveBounce * 0.88;
      drawSprite(ctx, assets.getHunter('clown'), jx, jy, 90, 98, {
        scaleX: spinActive ? (Math.abs(spinScaleX) < 0.3 ? 0.3 : Math.abs(spinScaleX)) : 1,
        rot: -bodySway * 0.9,
        shadow: true,
      });
      drawSingleRose(ctx, jx + (28 + armSpread * 16), jy + 6, -bodySway + 0.3, 0.95);
    }

    // 3. Center Spotlight Hero: Gentleman `蛋小黄`!
    const heroX = currentStage >= 2 ? cx - 10 : cx;
    const heroY = floorY - 36 - grooveBounce;
    const heroPose = slipTimer > 0.45 ? 'sit' : 'pose';
    const effScaleX = spinActive
      ? (Math.abs(spinScaleX) < 0.32 ? (spinScaleX >= 0 ? 0.32 : -0.32) : spinScaleX)
      : 1;

    drawSprite(ctx, assets.getEggy('yellow', heroPose), heroX, heroY, 102, 102, {
      scaleX: Math.abs(effScaleX),
      scaleY: 1 + Math.sin(stepHop * Math.PI) * 0.06,
      rot: bodySway,
      shadow: true,
    });

    // Show sunglasses + bow-tie + optional top-hat when facing front during spin
    if (!spinActive || Math.cos(spinAngle) > -0.25) {
      drawGentlemanWear(
        ctx,
        heroX + bodySway * 16,
        heroY - 2,
        0.96,
        styleIdx === 2,
        styleIdx === 1 ? '#0284C7' : '#E11D48',
      );
    }

    // Wide-Arm Handheld Props (Briefcase + Rose Bouquet / Dual Salted Fish / Jazz Cane + Rose)!
    drawDancerProps(ctx, heroX, heroY, armSpread, bodySway, 1.0, spinActive);

    // Floating Rose Petals & Golden Sparkles
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life * 1.6);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawHudAndControls(ctx, w, h, floorY) {
    const safe = bridge.getSafeRect();
    const topY = safe.top + 20;

    // Row 1: Score Badge (Left) + Stage / Combo Badge (Center) + Sound Button (Right)
    drawBadge(ctx, safe.left + 64, topY, `🎵 ${score.toLocaleString()}分`, {
      bg: 'rgba(15, 23, 42, 0.86)',
      color: '#FDE047',
      border: '#FDE047',
      fontSize: 14.5,
      h: 30,
      padX: 11,
    });

    const centerTag = combo >= 3
      ? `🔥 ${combo} 连击 · ×${(1 + (currentStage - 1) * 0.25).toFixed(2)}`
      : STAGE_THEMES[currentStage].name;
    drawBadge(ctx, w * 0.5 + 16, topY, centerTag, {
      bg: combo >= 8 ? 'rgba(190, 24, 93, 0.88)' : 'rgba(15, 23, 42, 0.82)',
      color: '#FFFBEB',
      border: combo >= 8 ? '#FDE047' : 'rgba(255, 255, 255, 0.28)',
      fontSize: 12.5,
      h: 30,
      padX: 10,
    });

    soundRect = drawSoundButton(ctx, safe.right - 22, topY, audio.muted);

    // Slim Song Progress Bar right below Row 1 (y = safe.top + 42, h = 6px — zero visual obstruction!)
    if (phase === 'playing') {
      const barW = Math.min(safe.width - 16, 344);
      const barX = (w - barW) * 0.5;
      const barY = safe.top + 41;
      const prog = clamp(songTime / ELEGANCE_DURATION, 0, 1);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      roundRectPath(ctx, barX, barY, barW, 5, 2.5);
      ctx.fill();

      ctx.fillStyle = currentStage === 4 ? '#FDE047' : '#FB7185';
      roundRectPath(ctx, barX, barY, Math.max(6, barW * prog), 5, 2.5);
      ctx.fill();
    }

    // Single Crisp Rhythm Judgment Callout high above dancers (zero overlap!)
    if (judgeCallout.timer > 0 && phase === 'playing') {
      const jy = Math.max(safe.top + 82, floorY - 144 - (1 - judgeCallout.pop) * 8);
      const sc = 1 + Math.sin(judgeCallout.pop * Math.PI) * 0.16;
      ctx.save();
      ctx.globalAlpha = Math.min(1, judgeCallout.timer * 3.0);
      ctx.translate(w * 0.5, jy);
      ctx.scale(sc, sc);
      ctx.font = `900 ${judgeCallout.size}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(9, 13, 34, 0.92)';
      ctx.strokeText(judgeCallout.text, 0, 0, w - 32);
      ctx.fillStyle = judgeCallout.color;
      ctx.fillText(judgeCallout.text, 0, 0, w - 32);
      ctx.restore();
    }

    // Zero-Reading Frame-1 Beat-Pulsing Start Emblem OR Live Spin Hold Prompt!
    if (phase === 'ready') {
      const promptY = Math.min(styleRects[0].y - 24, floorY + 52);
      const beatPulse = Math.abs(Math.sin((idleT * (ELEGANCE_BPM / 60)) * Math.PI));
      const sc = 1 + beatPulse * 0.045;
      ctx.save();
      ctx.translate(w * 0.5, promptY);
      ctx.scale(sc, sc);
      drawBadge(ctx, 0, 0, '👆 点任意处 · 踩拍开秀', {
        bg: 'rgba(15, 23, 42, 0.92)',
        color: '#FEF08A',
        border: '#FDE047',
        fontSize: 15,
        h: 34,
        padX: 18,
      });
      ctx.restore();
    } else if (spinActive) {
      const promptY = Math.min(styleRects[0].y - 24, floorY + 50);
      drawBadge(ctx, w * 0.5, promptY, '🌹 按住别松 · 360°转圈中!', {
        bg: 'rgba(190, 24, 93, 0.92)',
        color: '#FEF08A',
        border: '#FDE047',
        fontSize: 13.5,
        h: 28,
        padX: 14,
      });
    }

    // Bottom 3 Compact Swagger Prop Sub-Options ("小选项")
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < STYLE_OPTIONS.length; i++) {
      const opt = STYLE_OPTIONS[i];
      const r = styleRects[i];
      const active = styleIdx === i;

      ctx.fillStyle = active ? 'rgba(253, 224, 71, 0.94)' : 'rgba(15, 23, 42, 0.84)';
      roundRectPath(ctx, r.x, r.y, r.w, r.h, 16);
      ctx.fill();

      ctx.strokeStyle = active ? '#FFFBEB' : 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = active ? 2.2 : 1.4;
      ctx.stroke();

      ctx.fillStyle = active ? '#1E1B4B' : '#E2E8F0';
      ctx.font = `${active ? '900' : '700'} 12px "PingFang SC", system-ui, sans-serif`;
      ctx.fillText(opt.label, r.x + r.w * 0.5, r.y + r.h * 0.5 + 0.5, r.w - 10);
    }
    ctx.restore();
  }

  function draw(ctx, w, h) {
    if (!layoutReady) layout(w, h);
    const floorY = getStageFloorY();

    ctx.save();
    juice.applyShake(ctx);
    drawStageEnvironment(ctx, w, h, floorY);
    drawRhythmRingsAndRunwayNotes(ctx, w, floorY);
    drawDancersCast(ctx, w, floorY);
    juice.draw(ctx);
    ctx.restore();

    if (flashPop > 0.01) {
      ctx.fillStyle = `rgba(255, 251, 235, ${flashPop * 0.24})`;
      ctx.fillRect(0, 0, w, h);
    }

    drawHudAndControls(ctx, w, h, floorY);

    if (phase === 'result') {
      const end = computeEnding();
      const res = drawResultCard(ctx, w, h, {
        title: end.title,
        scoreText: `${score.toLocaleString()} 分`,
        badge: end.badge,
        subtitle: end.subtitle,
        img: end.img,
        accent: end.accent,
        btnLabel: '再跳一曲优雅华尔兹!',
      });
      resultBtnRect = res.btnRect;
    } else {
      resultBtnRect = null;
    }
  }

  function restart() {
    resetShow(audio.unlocked);
  }

  function cancel() {
    pointerHolding = false;
    activePointerId = null;
    if (phase === 'playing') {
      bgmPausedOffset = songTime;
    }
    stopBgmPlayback(false);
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
