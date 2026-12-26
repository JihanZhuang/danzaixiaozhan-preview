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

function makeSnakePath(lanes, dur) {
  if (!lanes || lanes.length < 2) {
    const ln = lanes && lanes.length === 1 ? lanes[0] : 1;
    return { path: [{ dt: 0, lane: ln }, { dt: dur, lane: ln }], bendTimes: [] };
  }
  if (lanes.length === 2) {
    const [a, b] = lanes;
    const tHold1 = +(dur * 0.28).toFixed(3);
    const tBendEnd = +(dur * 0.68).toFixed(3);
    return {
      path: [
        { dt: 0, lane: a },
        { dt: tHold1, lane: a },
        { dt: tBendEnd, lane: b },
        { dt: dur, lane: b },
      ],
      bendTimes: [tBendEnd],
    };
  }
  const [a, b, c] = lanes;
  const t1 = +(dur * 0.16).toFixed(3);
  const t2 = +(dur * 0.44).toFixed(3);
  const t3 = +(dur * 0.58).toFixed(3);
  const t4 = +(dur * 0.84).toFixed(3);
  return {
    path: [
      { dt: 0, lane: a },
      { dt: t1, lane: a },
      { dt: t2, lane: b },
      { dt: t3, lane: b },
      { dt: t4, lane: c },
      { dt: dur, lane: c },
    ],
    bendTimes: [t2, t4],
  };
}

function getSnakeLaneAt(note, tSec) {
  const path = note && note.path;
  if (!path || path.length === 0) return note ? note.lane : 1;
  const dt = clamp(tSec - note.time, 0, note.dur || 0.001);
  if (dt <= path[0].dt) return path[0].lane;
  for (let i = 1; i < path.length; i++) {
    if (dt <= path[i].dt) {
      const p0 = path[i - 1];
      const p1 = path[i];
      const span = Math.max(0.0001, p1.dt - p0.dt);
      return p0.lane + (p1.lane - p0.lane) * ((dt - p0.dt) / span);
    }
  }
  return path[path.length - 1].lane;
}

function enrichChartWithPatterns(rawChart, isMaster) {
  const src = rawChart.map((n) => ({ ...n }));
  const out = [];
  let snakeCount = 0;
  let flickCount = 0;
  let chordCount = 0;
  let rapidCount = 0;

  const twoLaneSnakes = [
    [0, 1],
    [2, 1],
    [1, 2],
    [1, 0],
    [0, 1],
    [2, 1],
  ];
  const threeLaneSnakes = [
    [0, 1, 2],
    [2, 1, 0],
    [0, 1, 0],
    [2, 1, 2],
    [1, 0, 1],
    [1, 2, 1],
  ];

  for (let i = 0; i < src.length; i++) {
    const n = src[i];
    const nextN = i + 1 < src.length ? src[i + 1] : null;
    const prevOut = out.length > 0 ? out[out.length - 1] : null;
    const prevEnd = prevOut ? (prevOut.time + (prevOut.dur || 0)) : -99;
    const prevGap = n.time - prevEnd;
    const nextGap = nextN ? (nextN.time - n.time) : 2.2;

    // 1. Opening Signature Showcase (first 30s) — experience flick, snake-bend, chord & rapid right away!
    if (Math.abs(n.time - 2.585) < 0.03 && nextGap >= 0.55) {
      out.push({ ...n, type: 'flick', lane: 2, slideDir: -1 });
      flickCount++;
      continue;
    }
    if (Math.abs(n.time - 3.835) < 0.03) {
      // In Master mode, merge beat 3.835 + 4.460 into ONE beat-locked 0->1 snake!
      let skipNext = false;
      let dur = 0.96;
      if (isMaster && nextN && Math.abs(nextN.time - 4.460) < 0.03) {
        const afterNext = i + 2 < src.length ? src[i + 2].time : n.time + 1.5;
        dur = Math.min(0.98, afterNext - n.time - 0.24);
        skipNext = true;
      } else {
        dur = Math.min(0.96, nextGap - 0.24);
      }
      if (dur >= 0.65) {
        const sp = makeSnakePath([0, 1], dur);
        out.push({
          ...n,
          lane: 0,
          type: 'snake',
          dur,
          path: sp.path,
          bendTimes: sp.bendTimes,
          cue: '〰️ 长按画折线 · 按住左键顺折线滑到中键!',
        });
        snakeCount++;
        if (skipNext) i++;
        continue;
      }
    }
    if (Math.abs(n.time - 6.335) < 0.03 && nextGap >= 0.55) {
      out.push({ ...n, type: 'flick', lane: 1, slideDir: 1 });
      flickCount++;
      continue;
    }
    if (Math.abs(n.time - 7.585) < 0.03) {
      let skipNext = false;
      let dur = 0.96;
      if (isMaster && nextN && Math.abs(nextN.time - 8.210) < 0.03) {
        const afterNext = i + 2 < src.length ? src[i + 2].time : n.time + 1.5;
        dur = Math.min(0.98, afterNext - n.time - 0.24);
        skipNext = true;
      } else {
        dur = Math.min(0.96, nextGap - 0.24);
      }
      if (dur >= 0.65) {
        const sp = makeSnakePath([2, 1], dur);
        out.push({ ...n, lane: 2, type: 'snake', dur, path: sp.path, bendTimes: sp.bendTimes });
        snakeCount++;
        if (skipNext) i++;
        continue;
      }
    }
    if (Math.abs(n.time - 8.835) < 0.03 && nextGap >= 0.55 && prevGap >= 0.22) {
      out.push({ ...n, type: 'chord', lane: 0, pairLane: 2, cue: '✨ 双键黄金和弦 · 点亮双轨星光!' });
      chordCount++;
      continue;
    }

    // 2. Transform Hold Notes (Easy + Master) into Snake 折线 (2-bend & 3-bend S-curve) & Rapid Star Drums!
    if (n.type === 'hold' && n.dur > 0) {
      const safeDur = Math.min(Math.max(n.dur, 0.94), nextGap - 0.20);
      // Final curtain-call long hold -> celebratory sweeping 0->1->2 golden snake!
      if (n.time >= 205.0 && safeDur >= 0.80) {
        const sp = makeSnakePath([0, 1, 2], safeDur);
        out.push({ ...n, lane: 0, type: 'snake', dur: safeDur, path: sp.path, bendTimes: sp.bendTimes });
        snakeCount++;
        continue;
      }
      if (safeDur >= 0.66) {
        const slot = (snakeCount + rapidCount) % 5;
        if ((slot === 3 || Math.abs(n.time - 25.085) < 0.05) && n.time >= 22 && safeDur >= 0.72) {
          // Climax Staccato Rapid Star Drum!
          const rDur = Math.min(0.92, safeDur);
          out.push({
            ...n,
            type: 'rapid',
            dur: rDur,
            hitsTarget: isMaster ? 5 : 4,
            cue: n.cue || (rapidCount === 0 ? '⭐ 高潮连打星键 · 狂点音符拉满连击!' : ''),
          });
          rapidCount++;
          continue;
        }
        if (slot !== 4) {
          const useThree = (n.time >= 14.5 && (snakeCount % 2 === 0 || n.time >= 60)) && safeDur >= 0.84;
          const seq = useThree
            ? threeLaneSnakes[snakeCount % threeLaneSnakes.length]
            : twoLaneSnakes[snakeCount % twoLaneSnakes.length];
          const sp = makeSnakePath(seq, safeDur);
          out.push({
            ...n,
            lane: seq[0],
            type: 'snake',
            dur: safeDur,
            path: sp.path,
            bendTimes: sp.bendTimes,
          });
          snakeCount++;
          continue;
        }
      }
      out.push(n);
      continue;
    }

    // 3. Weave beat-locked merged Snakes (单折 & S形双折) & Rapid Star Drums across Acts 1/2/3 in BOTH Easy & Master!
    if (n.type === 'tap' && n.time > 14 && n.time < 201 && prevGap >= 0.24 && nextN && nextN.type === 'tap' && !nextN.cue) {
      const afterNext = i + 2 < src.length ? src[i + 2] : null;
      const mergeSpan = afterNext ? (afterNext.time - n.time) : 1.3;
      const stride = isMaster ? 17 : 15;
      if (i % stride === 6 && mergeSpan >= 1.12 && mergeSpan <= 1.55) {
        const dur = Math.min(1.00, mergeSpan - 0.22);
        if ((snakeCount + rapidCount) % 4 === 3 && n.time >= 24) {
          out.push({
            ...n,
            type: 'rapid',
            dur: Math.min(0.90, dur),
            hitsTarget: isMaster ? 5 : 4,
            cue: rapidCount === 0 ? '⭐ 高潮连打星键 · 狂点音符拉满连击!' : '',
          });
          rapidCount++;
        } else {
          const seq = n.time >= 45
            ? threeLaneSnakes[snakeCount % threeLaneSnakes.length]
            : twoLaneSnakes[snakeCount % twoLaneSnakes.length];
          const sp = makeSnakePath(seq, dur);
          out.push({ ...n, lane: seq[0], type: 'snake', dur, path: sp.path, bendTimes: sp.bendTimes });
          snakeCount++;
        }
        i++; // consumed merged next beat cleanly!
        continue;
      }
    }

    // 4. Musical Accents across the full 03:29 track: Directional Flicks (◀/▶) & Twin-Key Golden Chords!
    if (n.type === 'tap' && n.time > 11 && prevGap >= 0.44 && nextGap >= 0.54) {
      const barPhase = ((n.time - CROATIAN_PHASE_T0) % (CROATIAN_BEAT_SEC * 4) + CROATIAN_BEAT_SEC * 4) % (CROATIAN_BEAT_SEC * 4);
      const isDownbeat = barPhase < 0.08 || barPhase > CROATIAN_BEAT_SEC * 4 - 0.08;
      if (isDownbeat && i % 6 === 0) {
        const pairLane = n.lane === 0 ? 2 : (n.lane === 2 ? 0 : (chordCount % 2 === 0 ? 2 : 0));
        out.push({ ...n, type: 'chord', pairLane });
        chordCount++;
        continue;
      }
      if (i % 8 === 4) {
        const slideDir = n.lane === 0 ? 1 : (n.lane === 2 ? -1 : (flickCount % 2 === 0 ? 1 : -1));
        out.push({ ...n, type: 'flick', slideDir });
        flickCount++;
        continue;
      }
    }

    out.push(n);
  }
  return out;
}

const ENHANCED_EASY_3K = enrichChartWithPatterns(CROATIAN_EASY_3K, false);
const ENHANCED_MASTER_3K = enrichChartWithPatterns(CROATIAN_MASTER_3K, true);

const DIFF_PRESETS = {
  easy: {
    id: 'easy',
    label: `🎹 舒缓跟拍 (${ENHANCED_EASY_3K.length}音)`,
    leadSec: 1.85,
    perfectWin: 0.135,
    greatWin: 0.220,
    goodWin: 0.290,
    missAfter: 0.295,
    goodKeepsCombo: true,
    chart: ENHANCED_EASY_3K,
  },
  master: {
    id: 'master',
    label: `🔥 钢琴进阶 (${ENHANCED_MASTER_3K.length}音)`,
    leadSec: 1.48,
    perfectWin: 0.110,
    greatWin: 0.190,
    goodWin: 0.255,
    missAfter: 0.260,
    goodKeepsCombo: false,
    chart: ENHANCED_MASTER_3K,
  },
};

// Rotating Solo Eggy Dancer Roster — ONLY ONE Eggy performs on the runway at a time!
const DANCER_ROSTER = [
  { id: 'yellow', name: '蛋小黄', runFrames: ['walk', 'std'], dancePose: 'pose', aura: 'rgba(253, 224, 71, 0.46)', accent: '#F59E0B', beam: '253, 224, 71' },
  { id: 'pink',   name: '蛋小粉', runFrames: ['walk', 'std'], dancePose: 'pose', aura: 'rgba(244, 114, 182, 0.46)', accent: '#EC4899', beam: '244, 114, 182' },
  { id: 'blue',   name: '蛋小蓝', runFrames: ['walk', 'std'], dancePose: 'pose', aura: 'rgba(56, 189, 248, 0.46)', accent: '#0284C7', beam: '56, 189, 248' },
  { id: 'red',    name: '蛋小红', runFrames: ['run1', 'run2'], dancePose: 'cheer', aura: 'rgba(251, 113, 133, 0.48)', accent: '#E11D48', beam: '251, 113, 133' },
  { id: 'black',  name: '蛋小黑', runFrames: ['walk', 'std'], dancePose: 'pose', aura: 'rgba(192, 132, 252, 0.46)', accent: '#7C3AED', beam: '192, 132, 252' },
];
const SWAP_EVERY_HITS = 10;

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
  if (progress._croatianAudio && progress._croatianAudio._v4Croatian) {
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

  // Hardware clock progress watchdog: NEVER let a stalled/buffering HTML audio element freeze songTime!
  let lastHwVal = -1;
  let lastHwMoveMs = 0;

  function nowMs() {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  function resetClockWatchdog() {
    lastHwVal = -1;
    lastHwMoveMs = 0;
  }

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
    const now = nowMs();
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

    // CRITICAL: When HTML <audio> BGM is playing on mobile WebView/Safari, NEVER play an HTML <audio> SFX!
    // Mobile audio sessions only allow 1 active HTML media channel — playing an HTML SFX pauses/stalls bgmHtml!
    if (usingHtmlBgm) return;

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
    resetClockWatchdog();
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
        resetClockWatchdog();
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
        resetClockWatchdog();
        return true;
      } catch (_) {}
    }
    prefetchKey('bgm');
    return false;
  }

  function tryPromoteToWebAudio(currentSongTime) {
    if (!usingHtmlBgm || !buffers.bgm || !audio || !audio.unlocked) return false;
    return startBgm(currentSongTime);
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
  function isUsingHtmlBgm() { return usingHtmlBgm; }

  function isBgmActive() {
    if (bgmSource) return true;
    if (usingHtmlBgm && bgmHtml && !bgmHtml.paused) return true;
    return false;
  }

  // Returns hardware clock ONLY when genuinely advancing forward; returns -1 if stalled/buffering!
  function getHardwareTime() {
    const tNow = nowMs();
    const ac = getAc();
    if (bgmSource && ac && Number.isFinite(ac.currentTime) && ac.currentTime > bgmStartCtxTime) {
      const outLat = (typeof ac.outputLatency === 'number' ? ac.outputLatency : 0)
        + (typeof ac.baseLatency === 'number' ? ac.baseLatency : 0);
      const val = Math.max(0, ac.currentTime - bgmStartCtxTime - Math.min(0.12, outLat));
      if (val > lastHwVal + 0.001) {
        lastHwVal = val;
        lastHwMoveMs = tNow;
        return val;
      }
      return (lastHwMoveMs > 0 && tNow - lastHwMoveMs < 180) ? val : -1;
    }
    if (usingHtmlBgm && bgmHtml && !bgmHtml.paused && Number.isFinite(bgmHtml.currentTime)) {
      const val = bgmHtml.currentTime;
      if (val > 0.02 && val > lastHwVal + 0.002) {
        lastHwVal = val;
        lastHwMoveMs = tNow;
        return val;
      }
      return (lastHwVal > 0.02 && lastHwMoveMs > 0 && tNow - lastHwMoveMs < 220) ? val : -1;
    }
    return -1;
  }

  preloadAll();

  const bank = {
    _v4Croatian: true,
    preloadAll,
    playSfx,
    startBgm,
    tryPromoteToWebAudio,
    stopBgm,
    syncMute,
    isBgmReady,
    isUsingHtmlBgm,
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
  for (let i = 0; i < DANCER_ROSTER.length; i++) {
    const d = DANCER_ROSTER[i];
    for (let f = 0; f < d.runFrames.length; f++) assets.getEggy(d.id, d.runFrames[f]);
    assets.getEggy(d.id, d.dancePose);
  }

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

  // Note states: 0 = pending, 1 = holding/active(hold|snake|rapid), 2 = hit/done, 3 = missed
  let activeChart = DIFF_PRESETS[diffKey].chart;
  let noteStates = new Uint8Array(activeChart.length);
  let holdTickTimers = new Float32Array(activeChart.length);
  let holdElapsed = new Float32Array(activeChart.length);
  let snakeBendPassed = new Uint8Array(activeChart.length);
  let rapidHits = new Uint8Array(activeChart.length);

  // 3-Lane visual & pointer state
  const laneFlash = [0, 0, 0];
  const laneFlashGold = [false, false, false];
  const laneKeyPress = [0, 0, 0];
  const laneHitPop = [0, 0, 0];
  const laneMissFlash = [0, 0, 0];
  const activePointers = new Map(); // pointerId -> { lane, laneFloat, startX, lastX }

  // Scheduled golden glissando cascade steps [{ timeLeft, lane }]
  const glissQueue = [];

  // Single Rotating Hero Eggy on Upper Golden Concert Spotlight Turntable (ZERO key/note occlusion!)
  let dancerIdx = 0;
  let hitsSinceSwap = 0;
  let runnerLane = 1;       // Target lane 0..2 mapped onto upper stage podium (supports smooth float for snake!)
  let runnerPosLane = 1.0;  // Smooth spring-interpolated stage coordinate [0..2]
  let runnerVelLane = 0;
  let runnerJump = 0;       // 0..1 celebratory leap on hits
  let runnerPoseTimer = 0;  // Holds celebratory dance pose right after tapping
  let runnerSpinTimer = 0;  // Full spin flourish on glissando / swap / FEVER / snake bend
  let swapAnim = 0;         // 1..0 elastic pop-in animation when swapping Eggies
  let swapBeamTimer = 0;    // Vertical spotlight pillar when swapping Eggies
  let stageFlash = 0;
  const runnerTrails = [];  // [{ lanePos, dancerIdx, alpha }]
  const stageOrbs = [];     // [{ lane, p, gold, isHit }] Rising energy orbs shooting from piano key -> Eggy turntable!

  const sparks = [];

  // UI Hitboxes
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

  function getCurrentDancer() {
    return DANCER_ROSTER[dancerIdx % DANCER_ROSTER.length];
  }

  function getHighwayMetrics() {
    const safe = bridge.getSafeRect();
    const cx = viewW * 0.5;
    const headerTop = safe.top + 54;
    const availH = Math.max(380, safe.bottom - headerTop);

    // Upper Solo Spotlight Turntable sits cleanly ABOVE vanishY -> 100% zero occlusion on keys & falling notes!
    const vanishY = Math.round(headerTop + clamp(availH * 0.22, 102, 126));
    const keyPadH = 64;
    const judgeY = Math.round(safe.bottom - keyPadH - 12);
    const keyBottomY = judgeY + keyPadH;

    const botHalfW = Math.min(viewW * 0.468, safe.width * 0.488);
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
      runwayH: Math.max(220, judgeY - vanishY),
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

  // Continuous lane coordinate [0..2] for smooth 3D folded snake ribbons!
  function laneEdgesAtFloat(laneFloat, proj, m) {
    const leftEdge = m.cx - proj.halfW;
    const laneW = (proj.halfW * 2) / LANE_COUNT;
    const clampedF = clamp(laneFloat, 0, LANE_COUNT - 1);
    const x0 = leftEdge + clampedF * laneW;
    const x1 = x0 + laneW;
    return { x0, x1, cx: (x0 + x1) * 0.5, w: laneW };
  }

  function runnerXAt(laneFloat, m) {
    const stageSpan = Math.min(76, m.topHalfW * 0.96);
    return m.cx + (laneFloat - 1.0) * stageSpan;
  }

  function spawnStageOrb(lane, gold = false, isHit = true) {
    stageOrbs.push({ lane, p: 0, gold, isHit });
    while (stageOrbs.length > 14) stageOrbs.shift();
  }

  function xToLane(px, m) {
    const left = m.cx - m.botHalfW;
    const rel = (px - left) / Math.max(1, m.botHalfW * 2);
    return clamp(Math.floor(rel * LANE_COUNT), 0, LANE_COUNT - 1);
  }

  function xToLaneFloat(px, m) {
    const left = m.cx - m.botHalfW;
    const laneW = Math.max(1, (m.botHalfW * 2) / LANE_COUNT);
    return clamp((px - left) / laneW - 0.5, 0, LANE_COUNT - 1);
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

  function triggerDancerSwap(m, customPrefix = '') {
    const prevIdx = dancerIdx;
    dancerIdx = (dancerIdx + 1) % DANCER_ROSTER.length;
    hitsSinceSwap = 0;
    swapAnim = 1.0;
    swapBeamTimer = 0.92;
    runnerJump = 1.0;
    runnerPoseTimer = 0.72;
    runnerSpinTimer = 0.52;
    stageFlash = Math.max(stageFlash, 0.54);

    const nextDancer = getCurrentDancer();
    const rx = runnerXAt(runnerPosLane, m);
    const stageY = m.vanishY - 14;

    // Push a golden departure silhouette of the previous Eggy on the turntable
    runnerTrails.push({ lanePos: runnerPosLane, dancerIdx: prevIdx, alpha: 0.65 });
    while (runnerTrails.length > 5) runnerTrails.shift();

    juice.ring(rx, stageY - 16, 76, '#FDE047');
    juice.ring(rx, stageY - 16, 50, nextDancer.accent);
    juice.burst(rx, stageY - 18, 16, ['#FDE047', '#FFFBEB', nextDancer.accent, '#38BDF8'], 230, 6.2);
    spawnNoteSparks(rx, stageY - 22, 10, true);
    croatianAudio.playSfx('tap_flourish', 0.52, currentAct === 3 ? 1.06 : 1.02, 20);

    stageBanner = {
      text: customPrefix
        ? `${customPrefix} · 【${nextDancer.name}】闪耀接棒!`
        : `✨ 换场登场 · 【${nextDancer.name}】接棒舞台领舞!`,
      color: '#92400E',
      timer: 1.75,
    };
  }

  function moveRunnerToLane(lane, m, isHit = true, isGliss = false, isFever = false) {
    if (Math.abs(lane - runnerPosLane) > 0.25) {
      runnerTrails.push({ lanePos: runnerPosLane, dancerIdx, alpha: 0.55 });
      while (runnerTrails.length > 5) runnerTrails.shift();
    }
    runnerLane = lane;
    spawnStageOrb(lane, isGliss || isFever, isHit);
    if (isHit) {
      runnerJump = Math.max(runnerJump, isGliss ? 1.0 : 0.78);
      runnerPoseTimer = isGliss ? 0.68 : 0.36;
      if (isGliss) {
        runnerSpinTimer = 0.58;
        stageFlash = Math.max(stageFlash, 0.75);
      } else if (isFever) {
        stageFlash = Math.max(stageFlash, 0.26);
      }
    } else {
      runnerJump = Math.max(runnerJump, 0.35);
    }
  }

  function playPianoHitSfx(lane, ntype, tier, extraRate = 1.0) {
    const baseRate = (currentAct === 3 ? 1.0595 : 1.0) * extraRate; // +1 semitone in Act 3 C# minor!
    if (ntype === 'gliss' || ntype === 'flick' || ntype === 'snake_bend') {
      croatianAudio.playSfx('tap_flourish', 0.60, baseRate, 8);
      return;
    }
    if (ntype === 'chord') {
      croatianAudio.playSfx('tap_flourish', 0.48, baseRate * 1.02, 8);
      croatianAudio.playSfx('tap_snap', 0.50, baseRate, 8);
      return;
    }
    const key = lane === 0 ? 'tap_clap' : (lane === 1 ? 'tap_snap' : 'tap_brush');
    croatianAudio.playSfx(key, tier === 'PERFECT' ? 0.54 : 0.42, baseRate, 8);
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

  function awardHit(noteIdx, tier, m, isHoldTick = false, isGliss = false, timingOffsetSec = 0, customSub = '') {
    const note = activeChart[noteIdx];
    const isSnake = note.type === 'snake';
    const isFlick = note.type === 'flick';
    const isChord = note.type === 'chord' && typeof note.pairLane === 'number';
    const isRapid = note.type === 'rapid';
    const laneFloat = isSnake ? getSnakeLaneAt(note, songTime) : note.lane;
    const lane = clamp(Math.round(laneFloat), 0, LANE_COUNT - 1);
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
      const gain = isHoldTick ? 0.06 : (isGliss ? 0.24 : (isChord || isFlick || isSnake ? 0.16 : 0.125));
      feverGauge = clamp(feverGauge + gain, 0, 1);
      if (feverGauge >= 1) {
        feverGauge = 0;
        feverTimer = 7.0;
        justEnteredFever = true;
        juice.flash('#FDE047', 0.16, 0.10);
        triggerDancerSwap(m, '👑 FEVER×2 双倍华彩');
      }
    }

    const isFever = feverTimer > 0;
    const feverMult = isFever ? 2 : 1;
    const basePts = isHoldTick
      ? (isSnake ? 210 : 180)
      : (isGliss
        ? 460
        : (isChord
          ? 480
          : (isFlick
            ? 420
            : (tier === 'PERFECT' ? 350 : (tier === 'GREAT' ? 240 : 150)))));
    score += Math.round((basePts + Math.min(combo, 90) * 16) * feverMult);

    laneFlash[lane] = 1.0;
    laneFlashGold[lane] = isGliss || isChord || isFlick || isSnake || isFever;
    laneHitPop[lane] = 1.0;
    if (isChord) {
      laneFlash[note.pairLane] = 1.0;
      laneFlashGold[note.pairLane] = true;
      laneHitPop[note.pairLane] = 1.0;
    }

    const projJ = projectNorm(1.0, m);
    const edge = isSnake ? laneEdgesAtFloat(laneFloat, projJ, m) : laneEdgesAt(lane, projJ, m);

    if (!isHoldTick) {
      playPianoHitSfx(lane, isGliss ? 'gliss' : note.type, tier);
      moveRunnerToLane(laneFloat, m, true, isGliss || isFlick || isChord, isFever);
      if (isChord) {
        spawnStageOrb(note.pairLane, true, true);
      }

      // Rotate to next solo Eggy dancer with flashy swap spectacle every 10 hits (or on golden glissando)!
      hitsSinceSwap++;
      const shouldSwap = !justEnteredFever && (hitsSinceSwap >= SWAP_EVERY_HITS || (isGliss && hitsSinceSwap >= 4));
      if (shouldSwap) {
        triggerDancerSwap(m, isGliss ? '✨ 黄金刮奏换场' : '');
      }

      if (isGliss) {
        const toLane = (typeof note.slideTo === 'number' && note.slideTo >= 0) ? note.slideTo : (lane === 0 ? 2 : 0);
        scheduleGlissCascade(lane, toLane, m);
        juice.ring(edge.cx, m.judgeY, 78, '#FDE047');
        juice.burst(edge.cx, m.judgeY, 18, ['#FDE047', '#FFFBEB', '#F59E0B', '#FB7185'], 290, 7.5);
        juice.punch(5.5, toLane > lane ? 1 : -1, 0.35, 0.014);
        spawnNoteSparks(edge.cx, m.judgeY - 22, 12, true);
      } else if (isFlick) {
        const dir = note.slideDir || 1;
        juice.slash(edge.cx, m.judgeY, dir * 0.24, 136, '#FB923C', 9.0, true);
        juice.ring(edge.cx, m.judgeY, 64, '#FB923C');
        juice.burst(edge.cx, m.judgeY, 14, ['#FB923C', '#FDE047', '#FFFBEB', '#F97316'], 270, 6.8);
        juice.punch(4.5, dir, -0.2, 0.011);
        spawnNoteSparks(edge.cx, m.judgeY - 18, 9, true);
      } else if (isChord) {
        const ePair = laneEdgesAt(note.pairLane, projJ, m);
        const midX = (edge.cx + ePair.cx) * 0.5;
        juice.slash(midX, m.judgeY, 0, Math.abs(ePair.cx - edge.cx) + 88, '#FDE047', 8.5, true);
        juice.ring(edge.cx, m.judgeY, 58, '#FDE047');
        juice.ring(ePair.cx, m.judgeY, 58, '#FDE047');
        juice.burst(edge.cx, m.judgeY, 11, ['#FDE047', '#FFFBEB', '#F59E0B'], 250, 6.6);
        juice.burst(ePair.cx, m.judgeY, 11, ['#FDE047', '#FFFBEB', '#F59E0B'], 250, 6.6);
        juice.punch(4.8, 0, 1, 0.012);
        spawnNoteSparks(midX, m.judgeY - 20, 10, true);
      } else if (isRapid) {
        juice.ring(edge.cx, m.judgeY, 66, '#F43F5E');
        juice.burst(edge.cx, m.judgeY, 15, ['#F43F5E', '#FDE047', '#FFFBEB', '#FB7185'], 265, 6.8);
        juice.punch(4.0, 0, 1, 0.010);
        spawnNoteSparks(edge.cx, m.judgeY - 18, 9, true);
      } else {
        const laneMainCol = lane === 0 ? '#00E5FF' : (lane === 1 ? '#F472B6' : '#C084FC');
        const mainAccent = isSnake ? '#22D3EE' : (note.type === 'hold' ? '#34D399' : (isFever ? '#FDE047' : laneMainCol));
        if (tier === 'PERFECT') {
          juice.slash(edge.cx, m.judgeY, 0, 96, isFever || isSnake ? '#FEF08A' : '#FFFFFF', 6.5, true);
          juice.punch(3.0, 0, 1, 0.008);
        }
        juice.ring(edge.cx, m.judgeY, (note.type === 'hold' || isSnake) ? 60 : 50, mainAccent);
        juice.burst(
          edge.cx,
          m.judgeY,
          12,
          isSnake
            ? ['#22D3EE', '#FDE047', '#A5F3FC', '#FFFFFF']
            : (note.type === 'hold'
              ? ['#34D399', '#A7F3D0', '#FDE047', '#FFFFFF']
              : (isFever ? ['#FDE047', '#FEF08A', '#38BDF8', '#FFFFFF'] : [laneMainCol, '#FFFBEB', '#FDE047'])),
          240,
          6.2,
        );
        if (combo % 5 === 0) {
          spawnNoteSparks(edge.cx, m.judgeY - 16, 6, isFever);
        }
      }

      // Combo Milestone Energy Wave (`10 / 25 / 50 / 100` COMBO)!
      if (combo === 10 || combo === 25 || combo === 50 || combo === 100 || (combo > 100 && combo % 50 === 0)) {
        stageFlash = Math.max(stageFlash, 0.48);
        juice.slash(m.cx, m.judgeY, 0, m.botHalfW * 2.1, '#FDE047', 9.0, true);
        juice.ring(m.cx, m.judgeY, 108, '#F59E0B');
        spawnNoteSparks(m.cx, m.judgeY - 22, 12, true);
        if (!justEnteredFever && !shouldSwap && !note.cue) {
          stageBanner = {
            text: combo >= 50 ? `🔥 ${combo} 连击 · 跑道舞神附体!` : `🎹 ${combo} 连击 · 节拍满分!`,
            color: '#B45309',
            timer: 1.5,
          };
        }
      }
    } else {
      runnerLane = laneFloat;
      runnerPoseTimer = Math.max(runnerPoseTimer, 0.25);
      juice.burst(
        edge.cx,
        m.judgeY,
        6,
        isSnake ? ['#22D3EE', '#FDE047', '#FFFBEB'] : ['#34D399', '#A7F3D0', '#FEF08A'],
        190,
        5.2,
      );
    }

    let timingHint = '';
    if (!isHoldTick && !isGliss && !isFlick && !isChord && !isRapid && tier !== 'PERFECT' && Math.abs(timingOffsetSec) > 0.055) {
      timingHint = timingOffsetSec < 0 ? '⚡ 偏快一点' : '⏳ 偏慢一点';
    }

    const defaultSub = isGliss
      ? (isFever ? '✨ 黄金刮奏 ×2!' : '✨ 黄金钢琴刮奏!')
      : (isFlick
        ? (note.slideDir < 0 ? '⚡ 左滑华彩!' : '⚡ 右滑华彩!')
        : (isChord
          ? '✨ 双键黄金和弦!'
          : (isSnake && !isHoldTick
            ? '〰️ 顺折线滑动!'
            : (isRapid && !isHoldTick
              ? '⭐ 狂点连打!'
              : (timingHint || (isFever ? 'FEVER ×2' : ''))))));
    const subText = customSub || defaultSub;

    if (tier === 'PERFECT') showCenterJudge('PERFECT', '#FDE047', '#FFFBEB', subText);
    else if (tier === 'GREAT') showCenterJudge('GREAT', '#34D399', '#ECFDF5', subText);
    else showCenterJudge('GOOD', '#38BDF8', '#E0F2FE', timingHint);

    if (note.cue && !isHoldTick && !justEnteredFever && !shouldSwap) {
      stageBanner = { text: note.cue, color: '#9A3412', timer: 1.85 };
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
    runnerSpinTimer = 0.85;
    runnerJump = 1.0;
    const m = getHighwayMetrics();
    spawnNoteSparks(m.cx, m.judgeY - 24, 22, true);
    juice.ring(m.cx, m.judgeY, 150, '#FDE047');
    juice.burst(m.cx, m.judgeY - 20, 28, ['#FDE047', '#FFFBEB', '#F472B6', '#38BDF8'], 320, 8);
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
    snakeBendPassed = new Uint8Array(activeChart.length);
    rapidHits = new Uint8Array(activeChart.length);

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

    dancerIdx = 0;
    hitsSinceSwap = 0;
    runnerLane = 1;
    runnerPosLane = 1.0;
    runnerVelLane = 0;
    runnerJump = 0;
    runnerPoseTimer = 0;
    runnerSpinTimer = 0;
    swapAnim = 0.8;
    swapBeamTimer = 0.65;
    runnerTrails.length = 0;
    stageOrbs.length = 0;

    if (progress.feedTaps > 0 && !progress._croatianBonusApplied) {
      progress._croatianBonusApplied = true;
      feverGauge = clamp(progress.feedTaps * 0.14, 0, 0.42);
    } else {
      feverGauge = 0;
    }

    centerJudge = { text: '', sub: '', color: '#FDE047', border: '#FFFBEB', timer: 0, pop: 0 };
    comboPop = 0;
    stageBanner = {
      text: `✨ 【${getCurrentDancer().name}】登场 · 点按 / 轻滑 / 长按画折线 / 双键和弦!`,
      color: '#92400E',
      timer: 2.3,
    };
    activePointers.clear();
    sparks.length = 0;
    for (let k = 0; k < LANE_COUNT; k++) {
      laneFlash[k] = 0;
      laneFlashGold[k] = false;
      laneKeyPress[k] = 0;
      laneHitPop[k] = 0;
      laneMissFlash[k] = 0;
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

  function getMinPointerDistToLane(targetLaneFloat) {
    let best = Infinity;
    for (const info of activePointers.values()) {
      const d = Math.abs(info.laneFloat - targetLaneFloat);
      if (d < best) best = d;
    }
    return best;
  }

  function pumpActiveRapid(m) {
    for (let i = 0; i < activeChart.length; i++) {
      if (noteStates[i] !== 1) continue;
      const n = activeChart[i];
      if (n.type !== 'rapid') continue;
      rapidHits[i] = Math.min(25, rapidHits[i] + 1);
      const cnt = rapidHits[i];
      const isFever = feverTimer > 0;
      combo++;
      if (combo > maxCombo) maxCombo = combo;
      comboPop = 1.0;
      score += Math.round((150 + cnt * 28) * (isFever ? 2 : 1));
      laneFlash[n.lane] = 1.0;
      laneFlashGold[n.lane] = true;
      laneHitPop[n.lane] = 1.0;
      moveRunnerToLane(n.lane, m, true, cnt >= (n.hitsTarget || 4), isFever);
      playPianoHitSfx(n.lane, 'rapid', 'PERFECT', 1.0 + Math.min(0.32, cnt * 0.055));
      const projJ = projectNorm(1.0, m);
      const edge = laneEdgesAt(n.lane, projJ, m);
      juice.ring(edge.cx, m.judgeY, 54 + Math.min(34, cnt * 7), '#FDE047');
      juice.burst(edge.cx, m.judgeY, 10, ['#F43F5E', '#FDE047', '#FFFBEB', '#FB7185'], 260, 6.2);
      juice.punch(3.5, 0, -1, 0.008);
      spawnNoteSparks(edge.cx, m.judgeY - 16, 6, true);
      const reached = cnt >= (n.hitsTarget || 4);
      showCenterJudge(reached ? 'MAX!!' : 'PERFECT', '#FDE047', '#FFFBEB', `⭐ 星键连打 ×${cnt}!`);
      return true;
    }
    return false;
  }

  function trySwipeFlick(swipeDir, px, m) {
    const preset = getPreset();
    let bestIdx = -1;
    let bestAbs = Infinity;
    for (let i = 0; i < activeChart.length; i++) {
      if (noteStates[i] !== 0) continue;
      const n = activeChart[i];
      if (n.type !== 'flick' && n.type !== 'gliss') continue;
      const diff = Math.abs(n.time - songTime);
      if (diff > preset.greatWin * 1.15) continue;
      if (n.type === 'flick' && n.slideDir && n.slideDir !== swipeDir) continue;
      if (diff < bestAbs) {
        bestAbs = diff;
        bestIdx = i;
      }
    }
    if (bestIdx < 0) return false;
    const hitNote = activeChart[bestIdx];
    noteStates[bestIdx] = 2;
    if (hitNote.type === 'gliss') {
      awardHit(bestIdx, 'PERFECT', m, false, true, songTime - hitNote.time);
    } else {
      awardHit(bestIdx, 'PERFECT', m, false, false, songTime - hitNote.time, swipeDir < 0 ? '⚡ 华丽左滑!' : '⚡ 华丽右滑!');
    }
    return true;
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
        if (!isSweep && n.lane !== targetLane && Math.abs(n.lane - targetLane) > 1) continue;
      } else if (n.type === 'chord') {
        if (n.lane !== targetLane && n.pairLane !== targetLane) continue;
      } else {
        if (n.lane !== targetLane) continue;
        if (isSweep && n.type !== 'flick' && diff > preset.perfectWin * 1.15) continue;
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
            if (n.lane !== adj && n.pairLane !== adj) continue;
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
        moveRunnerToLane(targetLane, m, false, false, false);
        laneFlash[targetLane] = 0.50;
        laneFlashGold[targetLane] = feverTimer > 0;
        const freeKey = targetLane === 0 ? 'tap_clap' : (targetLane === 1 ? 'tap_snap' : 'tap_brush');
        croatianAudio.playSfx(freeKey, 0.20, currentAct === 3 ? 1.06 : 1.0, 28);
      }
      return false;
    }

    const hitNote = activeChart[bestIdx];
    const isGliss = hitNote.type === 'gliss';
    const isFlick = hitNote.type === 'flick';
    const signedOffset = songTime - hitNote.time;
    let tier = 'GOOD';
    if (bestAbs <= preset.perfectWin || ((isGliss || isFlick) && (isSweep || bestAbs <= preset.greatWin))) {
      tier = 'PERFECT';
    } else if (bestAbs <= preset.greatWin) {
      tier = 'GREAT';
    }

    if ((hitNote.type === 'hold' || hitNote.type === 'snake') && hitNote.dur > 0) {
      noteStates[bestIdx] = 1;
      holdElapsed[bestIdx] = 0;
      holdTickTimers[bestIdx] = 0;
      snakeBendPassed[bestIdx] = 0;
      awardHit(bestIdx, tier, m, false, false, signedOffset);
    } else if (hitNote.type === 'rapid' && hitNote.dur > 0) {
      noteStates[bestIdx] = 1;
      rapidHits[bestIdx] = 1;
      awardHit(bestIdx, tier, m, false, false, signedOffset, '⭐ 星键连打 ×1!');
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
      y: Math.round(m.vanishY + m.runwayH * 0.44 - 26),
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
      const laneFloat = xToLaneFloat(pt.x, m);
      activePointers.set(pt.id ?? 0, { lane, laneFloat, startX: pt.x, lastX: pt.x });
      laneKeyPress[lane] = 1.0;

      // If a climax rapid star drum is active on the judge line, every tap pumps it!
      if (pumpActiveRapid(m)) return;

      tryHitLane(lane, pt.x, false, m);
      return;
    }

    if (type === 'pointermove') {
      if (phase !== 'playing') return;
      const pid = pt.id ?? 0;
      const info = activePointers.get(pid);
      if (!info) return;

      const stepDx = pt.x - info.lastX;
      const totalDx = pt.x - info.startX;
      const lane = xToLane(pt.x, m);
      info.laneFloat = xToLaneFloat(pt.x, m);
      info.lastX = pt.x;

      if (Math.abs(stepDx) >= 12 || Math.abs(totalDx) >= 22) {
        const swipeDir = Math.abs(stepDx) >= 6 ? Math.sign(stepDx) : Math.sign(totalDx);
        if (swipeDir !== 0 && trySwipeFlick(swipeDir, pt.x, m)) {
          info.startX = pt.x;
        }
      }

      if (lane !== info.lane) {
        info.lane = lane;
        laneKeyPress[lane] = 1.0;
        laneFlash[lane] = Math.max(laneFlash[lane], 0.82);
        laneFlashGold[lane] = true;
        moveRunnerToLane(info.laneFloat, m, false, false, false);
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

    // Smooth responsive runway dancer lane dash + jump/spin/swap FX decay
    const prevPos = runnerPosLane;
    runnerPosLane += (runnerLane - runnerPosLane) * (1 - Math.exp(-22 * dt));
    runnerVelLane = dt > 0.0001 ? (runnerPosLane - prevPos) / dt : 0;
    runnerJump = Math.max(0, runnerJump - dt * 4.2);
    if (runnerPoseTimer > 0) runnerPoseTimer = Math.max(0, runnerPoseTimer - dt);
    if (runnerSpinTimer > 0) runnerSpinTimer = Math.max(0, runnerSpinTimer - dt);
    if (swapAnim > 0) swapAnim = Math.max(0, swapAnim - dt * 1.9);
    if (swapBeamTimer > 0) swapBeamTimer = Math.max(0, swapBeamTimer - dt);

    for (let i = runnerTrails.length - 1; i >= 0; i--) {
      runnerTrails[i].alpha -= dt * 2.8;
      if (runnerTrails[i].alpha <= 0) runnerTrails.splice(i, 1);
    }

    const mStage = getHighwayMetrics();
    for (let i = stageOrbs.length - 1; i >= 0; i--) {
      const orb = stageOrbs[i];
      orb.p += dt * 4.2;
      if (orb.p >= 1) {
        if (orb.isHit) {
          const sx = runnerXAt(orb.lane, mStage);
          const sy = mStage.vanishY - 10;
          const col = orb.gold ? '#FDE047' : (orb.lane === 0 ? '#00E5FF' : (orb.lane === 1 ? '#F472B6' : '#C084FC'));
          juice.ring(sx, sy, orb.gold ? 52 : 38, col);
        }
        stageOrbs.splice(i, 1);
      }
    }

    stageFlash = Math.max(0, stageFlash - dt * 2.4);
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
      laneFlash[k] = held ? Math.max(laneFlash[k], 0.56) : Math.max(0, laneFlash[k] - dt * 2.45);
      laneKeyPress[k] = held ? 1.0 : Math.max(0, laneKeyPress[k] - dt * 4.8);
      laneHitPop[k] = Math.max(0, laneHitPop[k] - dt * 4.4);
      laneMissFlash[k] = Math.max(0, laneMissFlash[k] - dt * 3.0);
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

    const m = mStage;

    // Process golden glissando cascade steps (dancer zips across all 3 spotlight pads!)
    for (let i = glissQueue.length - 1; i >= 0; i--) {
      const g = glissQueue[i];
      g.timeLeft -= dt;
      if (g.timeLeft <= 0) {
        const ln = clamp(g.lane, 0, LANE_COUNT - 1);
        moveRunnerToLane(ln, m, true, true, feverTimer > 0);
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

    // Start WebAudio BGM once decoded, or promote from stalled HTML <audio> fallback seamlessly!
    if (!bgmStarted && audio.unlocked && croatianAudio.isBgmReady()) {
      bgmStarted = croatianAudio.startBgm(songTime);
    } else if (bgmStarted && croatianAudio.isUsingHtmlBgm() && croatianAudio.isBgmReady()) {
      const checkHw = croatianAudio.getHardwareTime();
      if (checkHw < 0 || Math.abs(checkHw - songTime) > 0.20) {
        croatianAudio.tryPromoteToWebAudio(songTime);
      }
    }

    // STRICTLY MONOTONIC PLAYBACK CLOCK: songTime ALWAYS advances forward and NEVER snaps backwards or freezes!
    const prevSong = songTime;
    songTime += dt;
    const hwT = croatianAudio.getHardwareTime();
    if (hwT >= 0 && croatianAudio.isBgmActive()) {
      const drift = hwT - songTime;
      if (drift > 0.015 && drift < 0.35) {
        songTime += drift * 0.14;
      } else if (drift < -0.015 && drift > -0.28) {
        songTime = Math.max(prevSong + dt * 0.45, songTime + drift * 0.10);
      } else if (Math.abs(drift) >= 0.45 && croatianAudio.isBgmReady()) {
        croatianAudio.startBgm(songTime);
      }
    }

    if (feverTimer > 0) feverTimer = Math.max(0, feverTimer - dt);

    // Exact 96.000 BPM Act Transitions: Bar 25 (61.335s) & Bar 50 Key Modulation (123.835s)!
    const nextAct = songTime >= 123.835 ? 3 : (songTime >= 61.335 ? 2 : 1);
    if (nextAct !== currentAct) {
      currentAct = nextAct;
      const actMeta = ACT_INFO[currentAct] || ACT_INFO[1];
      triggerDancerSwap(m, actMeta.banner.replace(/!$/, ''));
    }

    const preset = getPreset();

    for (let i = 0; i < activeChart.length; i++) {
      const st = noteStates[i];
      const n = activeChart[i];

      if (st === 1) {
        const endT = n.time + n.dur;

        if (n.type === 'rapid') {
          laneFlash[n.lane] = 0.92;
          laneFlashGold[n.lane] = true;
          if (songTime >= endT - 0.03) {
            noteStates[i] = 2;
            const hits = Math.max(1, rapidHits[i]);
            awardHit(i, 'PERFECT', m, false, false, 0, `⭐ 连打×${hits} 华丽收尾!`);
          }
          continue;
        }

        const isSnake = n.type === 'snake';
        const keepAlive = isAnyFingerPressed();

        if (isSnake) {
          const curLaneF = getSnakeLaneAt(n, songTime);
          const nearLane = clamp(Math.round(curLaneF), 0, LANE_COUNT - 1);
          const fingerDist = getMinPointerDistToLane(curLaneF);
          const wellTracked = keepAlive && fingerDist <= 0.95;

          if (keepAlive) {
            holdElapsed[i] += dt;
            holdTickTimers[i] += dt;
            runnerLane = curLaneF;
            laneFlash[nearLane] = 0.95;
            laneFlashGold[nearLane] = wellTracked || feverTimer > 0;
            laneKeyPress[nearLane] = 1.0;

            // Corner Bend Bonus Burst! Celebrate every corner turn on beat!
            const bends = n.bendTimes || [];
            const elapsedRel = songTime - n.time;
            if (snakeBendPassed[i] < bends.length && elapsedRel >= bends[snakeBendPassed[i]]) {
              snakeBendPassed[i]++;
              const projJ = projectNorm(1.0, m);
              const eCur = laneEdgesAtFloat(curLaneF, projJ, m);
              playPianoHitSfx(nearLane, 'snake_bend', 'PERFECT', 1.0 + snakeBendPassed[i] * 0.06);
              runnerSpinTimer = Math.max(runnerSpinTimer, 0.36);
              runnerJump = Math.max(runnerJump, 0.85);
              spawnStageOrb(nearLane, true, true);
              juice.ring(eCur.cx, m.judgeY, 68, '#FDE047');
              juice.burst(eCur.cx, m.judgeY, 12, ['#22D3EE', '#FDE047', '#FFFBEB', '#34D399'], 250, 6.2);
              spawnNoteSparks(eCur.cx, m.judgeY - 16, 7, true);
              score += (feverTimer > 0 ? 440 : 220);
              combo++;
              if (combo > maxCombo) maxCombo = combo;
              comboPop = 1.0;
              showCenterJudge(
                'PERFECT',
                '#FDE047',
                '#FFFBEB',
                snakeBendPassed[i] >= 2 ? '✨ S形连弯滑行!' : '✨ 折线丝滑过弯!',
              );
            }

            if (holdTickTimers[i] >= CROATIAN_HALF_BEAT_SEC && songTime < endT - 0.05) {
              holdTickTimers[i] -= CROATIAN_HALF_BEAT_SEC;
              awardHit(i, wellTracked ? 'PERFECT' : 'GREAT', m, true, false, 0, wellTracked ? '〰️ 折线完美贴合!' : '👉 顺折线滑动!');
            }
          }
          if (songTime >= endT - 0.04) {
            noteStates[i] = 2;
            awardHit(i, 'PERFECT', m, false, false, 0, '✨ 折线华丽完奏!');
          } else if (!keepAlive) {
            if (holdElapsed[i] >= n.dur * 0.45 || endT - songTime <= 0.30) {
              noteStates[i] = 2;
              awardHit(i, 'GREAT', m, false, false, 0, '〰️ 折线完成!');
            } else if (songTime - n.time > 0.30) {
              noteStates[i] = 2;
            }
          }
          continue;
        }

        // Standard Straight Hold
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
        if ((n.type === 'gliss' || n.type === 'hold' || n.type === 'snake') && Math.abs(songTime - n.time) <= autoWin) {
          if (n.type === 'gliss' ? isAnyFingerPressed() : isLaneCurrentlyHeld(n.lane)) {
            if ((n.type === 'hold' || n.type === 'snake') && n.dur > 0) {
              noteStates[i] = 1;
              holdElapsed[i] = 0;
              holdTickTimers[i] = 0;
              snakeBendPassed[i] = 0;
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
          laneMissFlash[n.lane] = 0.72;
          if (n.type === 'chord' && typeof n.pairLane === 'number') {
            laneMissFlash[n.pairLane] = 0.72;
          }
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

  function drawStageBackdrop(ctx, w, m, energy, beatFloat) {
    const isFever = feverTimer > 0;
    const stageFloorY = m.vanishY - 6;
    const leftX = m.cx - Math.min(92, m.botHalfW * 0.62);
    const rightX = m.cx + Math.min(92, m.botHalfW * 0.62);
    const beatPulse = Math.pow(Math.abs(Math.cos(beatFloat * Math.PI)), 2.2);

    // Sunlit Adriatic Sunset Halo & Classical Mediterranean Marble Colonnade
    ctx.save();
    ctx.fillStyle = isFever ? 'rgba(254, 240, 138, 0.44)' : 'rgba(255, 251, 235, 0.54)';
    ctx.beginPath();
    ctx.arc(m.cx, stageFloorY - 26, 48 + beatPulse * 12 + energy * 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isFever ? 'rgba(245, 158, 11, 0.24)' : 'rgba(253, 224, 71, 0.22)';
    ctx.beginPath();
    ctx.arc(m.cx, stageFloorY - 26, 78 + beatPulse * 14 + energy * 12, 0, Math.PI * 2);
    ctx.fill();

    const archCount = 5;
    const archSpan = Math.min(w - 20, 354);
    const startX = (w - archSpan) * 0.5;
    const colStep = archSpan / archCount;
    const colH = Math.max(54, stageFloorY - m.headerTop - 4);
    const archTopY = stageFloorY - colH;

    ctx.fillStyle = isFever ? 'rgba(255, 247, 237, 0.34)' : 'rgba(255, 251, 245, 0.50)';
    ctx.strokeStyle = isFever ? 'rgba(253, 224, 71, 0.44)' : 'rgba(217, 119, 6, 0.26)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i <= archCount; i++) {
      const px = startX + i * colStep;
      ctx.fillRect(px - 4.5, archTopY + 10, 9, colH - 10);
      ctx.fillRect(px - 7, archTopY + 7, 14, 4);
      ctx.fillRect(px - 7, stageFloorY - 4, 14, 4);
      if (i < archCount) {
        const midX = px + colStep * 0.5;
        ctx.beginPath();
        ctx.arc(midX, archTopY + 18, colStep * 0.40, Math.PI, 0);
        ctx.stroke();
      }
    }
    ctx.fillStyle = isFever ? 'rgba(254, 243, 199, 0.42)' : 'rgba(255, 251, 235, 0.58)';
    ctx.fillRect(startX - 8, archTopY + 3, archSpan + 16, 5);
    ctx.restore();

    // Warm Golden Sunbeam Spotlights
    const centerAlpha = 0.20 + beatPulse * 0.14 + (isFever ? 0.10 : 0);
    fillQuad(ctx, m.cx - 20, m.cx + 20, m.headerTop - 4, m.cx + 76, m.cx - 76, stageFloorY, `rgba(255, 251, 235, ${centerAlpha.toFixed(3)})`);
    fillQuad(ctx, leftX - 12, leftX + 12, m.headerTop, leftX + 42, leftX - 42, stageFloorY, 'rgba(251, 146, 60, 0.14)');
    fillQuad(ctx, rightX - 12, rightX + 12, m.headerTop, rightX + 42, rightX - 42, stageFloorY, 'rgba(244, 114, 182, 0.14)');

    // Concert Equalizer Skyline pulsing strictly on the 96 BPM beat!
    const eqCount = 18;
    const eqSpan = Math.min(w - 28, m.topHalfW * 3.0);
    const eqStep = eqSpan / eqCount;
    const eqStartX = m.cx - eqSpan * 0.5;
    for (let i = 0; i < eqCount; i++) {
      const wave = Math.abs(Math.sin(beatFloat * Math.PI + i * 0.52));
      const barH = 5 + beatPulse * 14 + energy * 14 + wave * 9;
      const bx = eqStartX + i * eqStep + 1.5;
      const bw = Math.max(3, eqStep - 3);
      ctx.fillStyle = currentAct === 3 || isFever ? 'rgba(124, 45, 18, 0.42)' : 'rgba(159, 18, 57, 0.26)';
      ctx.fillRect(bx, stageFloorY - barH, bw, barH);
      ctx.fillStyle = isFever ? '#FDE047' : (i % 3 === 0 ? '#D97706' : (i % 3 === 1 ? '#E11D48' : '#F59E0B'));
      ctx.fillRect(bx, stageFloorY - barH, bw, Math.min(barH, 3.5));
    }
  }

  /**
   * Zero-Occlusion Upper Golden Concert Spotlight Turntable (Single Rotating Hero Eggy)!
   * Sits cleanly ABOVE the runway horizon (`m.vanishY`) and couples 1:1 with the 3 bottom piano keys:
   * tapping Left/Center/Right lights up matching stage LED pads, overhead spotlights, and moves/dances Eggy!
   */
  function drawUpperSpotlightStage(ctx, m, beatFloat) {
    const dancer = getCurrentDancer();
    const isFever = feverTimer > 0;
    const stageFloorY = m.vanishY - 6;
    const podiumRx = Math.min(118, m.topHalfW * 1.52);
    const podiumRy = 14.5;
    const rx = runnerXAt(runnerPosLane, m);

    // Exact 96 BPM continuous concert groove
    const beatFrac = ((beatFloat % 1) + 1) % 1;
    const beatBounce = Math.sin(beatFrac * Math.PI);
    const runStep = Math.floor(Math.abs(beatFloat * 2)) % dancer.runFrames.length;
    const sway = Math.sin(beatFloat * Math.PI) * 0.085;

    const jumpLift = Math.sin(clamp(runnerJump, 0, 1) * Math.PI) * 18;
    const swapLift = swapAnim > 0 ? Math.sin(swapAnim * Math.PI) * 24 : 0;
    const totalLift = beatBounce * 5.5 + jumpLift + swapLift;

    const eggySz = 74;
    const drawY = stageFloorY - totalLift;

    ctx.save();

    // 1. 3D Golden Concert Turntable Base & Rim
    ctx.fillStyle = isFever ? '#4C1732' : '#3B1827';
    ctx.beginPath();
    ctx.ellipse(m.cx, stageFloorY + 4.5, podiumRx + 2.5, podiumRy + 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isFever ? '#6B1F46' : '#5B213A';
    ctx.beginPath();
    ctx.ellipse(m.cx, stageFloorY, podiumRx, podiumRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isFever ? '#FEF08A' : '#F59E0B';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // 2. 3 Key-Coupled Colored Stage LED Pads + Reactive Overhead Spotlight Cones!
    const keyHex = ['#00E5FF', '#F472B6', '#C084FC'];
    const keyRgb = ['0, 229, 255', '244, 114, 182', '192, 132, 252'];
    for (let k = 0; k < LANE_COUNT; k++) {
      const sx = runnerXAt(k, m);
      const isOccupied = runnerLane === k;
      const act = Math.max(laneFlash[k], laneKeyPress[k]);
      const gold = laneFlashGold[k] || isFever;
      const col = gold ? '#FDE047' : keyHex[k];

      ctx.fillStyle = act > 0.08
        ? col
        : (isOccupied ? `rgba(${keyRgb[k]}, 0.42)` : 'rgba(255, 251, 235, 0.14)');
      ctx.beginPath();
      ctx.ellipse(sx, stageFloorY + 1, 24 + act * 8 + (isOccupied ? 2 : 0), 6.2 + act * 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = (act > 0.08 || isOccupied) ? '#FFFFFF' : 'rgba(253, 224, 71, 0.34)';
      ctx.lineWidth = act > 0.08 ? 2.1 : (isOccupied ? 1.5 : 1.0);
      ctx.stroke();

      const coneAlpha = Math.max(act * 0.34, isOccupied ? 0.11 : 0);
      if (coneAlpha > 0.04) {
        fillQuad(
          ctx,
          sx - 14, sx + 14, m.headerTop + 2,
          sx + 32, sx - 32, stageFloorY + 2,
          `rgba(${gold ? '253, 224, 71' : keyRgb[k]}, ${coneAlpha.toFixed(3)})`,
        );
      }
    }

    // 3. Flashy Vertical Character-Swap Spotlight Beam on the upper turntable!
    if (swapBeamTimer > 0.01) {
      const bAlpha = Math.min(1, swapBeamTimer / 0.55);
      const beamHalfW = 26 + (1 - bAlpha) * 20;
      fillQuad(
        ctx,
        rx - beamHalfW * 0.52, rx + beamHalfW * 0.52, m.headerTop,
        rx + beamHalfW, rx - beamHalfW, stageFloorY + 5,
        `rgba(${dancer.beam}, ${(bAlpha * 0.36).toFixed(3)})`,
      );
      fillQuad(
        ctx,
        rx - beamHalfW * 0.22, rx + beamHalfW * 0.22, m.headerTop,
        rx + beamHalfW * 0.42, rx - beamHalfW * 0.42, stageFloorY + 3,
        `rgba(255, 251, 235, ${(bAlpha * 0.48).toFixed(3)})`,
      );
    }

    // 4. Soft grounded shadow + fading dash afterimages on the turntable
    const shScale = Math.max(0.56, 1 - totalLift * 0.012);
    ctx.fillStyle = 'rgba(15, 6, 12, 0.46)';
    ctx.beginPath();
    ctx.ellipse(rx, stageFloorY + 1.5, 21 * shScale, 6.5 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < runnerTrails.length; i++) {
      const tr = runnerTrails[i];
      const td = DANCER_ROSTER[tr.dancerIdx % DANCER_ROSTER.length];
      const tx = runnerXAt(tr.lanePos, m);
      const tImg = assets.getEggy(td.id, td.dancePose);
      ctx.save();
      ctx.globalAlpha = clamp(tr.alpha * 0.45, 0, 0.45);
      drawSprite(ctx, tImg, tx, stageFloorY - 2, eggySz * 0.88, eggySz * 0.88, { anchorY: 0.88 });
      ctx.restore();
    }

    // 5. Active Single Hero Eggy Sprite (runs on beat, leaps/dances on keypresses, elastic pop-in on swaps!)
    const poseKey = (runnerPoseTimer > 0.02 || runnerSpinTimer > 0.02 || swapAnim > 0.1 || isFever)
      ? dancer.dancePose
      : dancer.runFrames[runStep];
    const heroImg = assets.getEggy(dancer.id, poseKey);

    const dashLean = clamp(runnerVelLane * 0.042, -0.28, 0.28);
    const spinRot = runnerSpinTimer > 0.01 ? (1 - runnerSpinTimer / 0.58) * Math.PI * 2 : 0;
    const swapPop = swapAnim > 0.01 ? Math.sin(swapAnim * Math.PI) * 0.30 : 0;
    const squashX = 1 + (1 - beatBounce) * 0.06 + swapPop - runnerJump * 0.07;
    const squashY = 1 - (1 - beatBounce) * 0.05 + swapPop * 0.75 + runnerJump * 0.09;

    ctx.fillStyle = isFever || swapAnim > 0.15 ? 'rgba(254, 240, 138, 0.52)' : 'rgba(255, 251, 235, 0.36)';
    ctx.beginPath();
    ctx.arc(rx, drawY - eggySz * 0.44, eggySz * 0.40 * (1 + swapPop * 0.35), 0, Math.PI * 2);
    ctx.fill();

    drawSprite(ctx, heroImg, rx, drawY + 2, eggySz, eggySz, {
      anchorY: 0.90,
      rot: spinRot + dashLean + sway,
      scaleX: squashX,
      scaleY: squashY,
      flipX: runnerVelLane < -1.2,
    });

    if (swapAnim > 0.05) {
      const rRing = 22 + (1 - swapAnim) * 52;
      ctx.strokeStyle = `rgba(254, 240, 138, ${(swapAnim * 0.92).toFixed(3)})`;
      ctx.lineWidth = 3.2 * swapAnim + 1;
      ctx.beginPath();
      ctx.arc(rx, drawY - eggySz * 0.44, rRing, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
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

  function drawSnakeRibbon3D(ctx, note, tailNorm, headNorm, isHeld, preset, m) {
    const slices = 18;
    const leftPts = [];
    const rightPts = [];
    const midPts = [];

    for (let s = 0; s <= slices; s++) {
      const f = s / slices;
      const norm = lerp(tailNorm, headNorm, f);
      const tAt = songTime + (1 - norm) * preset.leadSec;
      const laneF = getSnakeLaneAt(note, tAt);
      const pr = projectNorm(norm, m);
      const ed = laneEdgesAtFloat(laneF, pr, m);
      const inset = ed.w * 0.17;
      const coreInset = ed.w * 0.34;
      leftPts.push({ x: ed.x0 + inset, y: pr.y, cx0: ed.x0 + coreInset, cx1: ed.x1 - coreInset, scale: pr.scale });
      rightPts.push({ x: ed.x1 - inset, y: pr.y });
      midPts.push({ x: ed.cx, y: pr.y, scale: pr.scale });
    }

    ctx.save();
    // 1. Multi-slice 3D perspective folded ribbon body & glowing core
    for (let s = 0; s < slices; s++) {
      const aL = leftPts[s];
      const aR = rightPts[s];
      const bL = leftPts[s + 1];
      const bR = rightPts[s + 1];

      fillQuad(
        ctx,
        aL.x, aR.x, aL.y,
        bR.x, bL.x, bL.y,
        isHeld ? 'rgba(250, 204, 21, 0.76)' : 'rgba(6, 182, 212, 0.56)',
      );
      fillQuad(
        ctx,
        aL.cx0, aL.cx1, aL.y,
        bL.cx1, bL.cx0, bL.y,
        isHeld ? 'rgba(255, 251, 235, 0.72)' : 'rgba(103, 232, 249, 0.48)',
      );
    }

    // 2. Smooth neon outer folded rails
    ctx.strokeStyle = isHeld ? '#FEF9C3' : '#22D3EE';
    ctx.lineWidth = isHeld ? 2.8 : 2.1;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let s = 0; s <= slices; s++) {
      if (s === 0) ctx.moveTo(leftPts[s].x, leftPts[s].y);
      else ctx.lineTo(leftPts[s].x, leftPts[s].y);
    }
    ctx.stroke();

    ctx.beginPath();
    for (let s = 0; s <= slices; s++) {
      if (s === 0) ctx.moveTo(rightPts[s].x, rightPts[s].y);
      else ctx.lineTo(rightPts[s].x, rightPts[s].y);
    }
    ctx.stroke();

    // 3. Center luminous zig-zag spine
    ctx.strokeStyle = isHeld ? '#FFFBEB' : '#ECFEFF';
    ctx.lineWidth = isHeld ? 3.6 : 2.4;
    ctx.beginPath();
    for (let s = 0; s <= slices; s++) {
      const jitter = (isHeld && s > 0 && s < slices) ? Math.sin(uiTime * 40 + s * 1.9) * 2.8 * midPts[s].scale : 0;
      if (s === 0) ctx.moveTo(midPts[s].x, midPts[s].y);
      else ctx.lineTo(midPts[s].x + jitter, midPts[s].y);
    }
    ctx.stroke();

    // 4. Diamond Corner Bend Nodes (◆) + Diagonal Direction Chevrons (▶ / ◀)!
    const path = note.path || [];
    for (let pIdx = 1; pIdx < path.length; pIdx++) {
      const p0 = path[pIdx - 1];
      const p1 = path[pIdx];
      const tNode = note.time + p1.dt;
      const nNode = 1 - (tNode - songTime) / preset.leadSec;

      // Diagonal slide chevron at midpoint of any lane-change segment
      if (p1.lane !== p0.lane) {
        const tMid = note.time + (p0.dt + p1.dt) * 0.5;
        const nMid = 1 - (tMid - songTime) / preset.leadSec;
        if (nMid > 0.05 && nMid < 0.99) {
          const prM = projectNorm(nMid, m);
          const edM = laneEdgesAtFloat((p0.lane + p1.lane) * 0.5, prM, m);
          const dirRight = p1.lane > p0.lane;
          ctx.fillStyle = '#FFFBEB';
          ctx.strokeStyle = '#083344';
          ctx.lineWidth = 2.6;
          ctx.font = `900 ${Math.max(10, Math.round(14 * prM.scale))}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const chev = dirRight ? '▶▶' : '◀◀';
          ctx.strokeText(chev, edM.cx, prM.y);
          ctx.fillText(chev, edM.cx, prM.y);
        }
      }

      // Glowing corner diamond node at every bend vertex (not final tail cap)
      if (pIdx < path.length - 1 && nNode > 0.04 && nNode < 0.99) {
        const prN = projectNorm(nNode, m);
        const edN = laneEdgesAtFloat(p1.lane, prN, m);
        const r = Math.max(5.5, 11.5 * prN.scale);
        ctx.fillStyle = isHeld ? '#FDE047' : '#FFFBEB';
        ctx.strokeStyle = isHeld ? '#B45309' : '#0891B2';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(edN.cx, prN.y - r);
        ctx.lineTo(edN.cx + r, prN.y);
        ctx.lineTo(edN.cx, prN.y + r);
        ctx.lineTo(edN.cx - r, prN.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // 5. Tail End Cap Ring
    const pCap = projectNorm(tailNorm, m);
    const eCap = laneEdgesAtFloat(getSnakeLaneAt(note, songTime + (1 - tailNorm) * preset.leadSec), pCap, m);
    ctx.fillStyle = isHeld ? '#FEF08A' : '#A5F3FC';
    ctx.beginPath();
    ctx.arc(eCap.cx, pCap.y, Math.max(4, 9 * pCap.scale), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawNoteBrick3D(ctx, note, norm, inSweet, isHeld, rapidCnt, m) {
    const type = note.type;
    const isSnake = type === 'snake';
    const isFlick = type === 'flick';
    const isChord = type === 'chord' && typeof note.pairLane === 'number';
    const isRapid = type === 'rapid';

    const laneFloat = (isSnake && isHeld) ? getSnakeLaneAt(note, songTime) : note.lane;
    const lane = clamp(Math.round(laneFloat), 0, LANE_COUNT - 1);
    const pr = projectNorm(norm, m);
    const edge = isSnake ? laneEdgesAtFloat(laneFloat, pr, m) : laneEdgesAt(lane, pr, m);
    const bw = edge.w * 0.88;
    const bh = Math.max(10, (isRapid ? 30 : 26) * pr.scale);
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
    } else if (isSnake) {
      specHex = isHeld ? '#FEF9C3' : '#CFFAFE';
      faceHex = isHeld ? '#FACC15' : '#06B6D4';
      shadeHex = isHeld ? '#D97706' : '#0891B2';
      bevelHex = isHeld ? '#78350F' : '#164E63';
      glowCol = isHeld ? 'rgba(250, 204, 21, 0.54)' : 'rgba(34, 211, 238, 0.46)';
    } else if (isFlick) {
      specHex = '#FFEDD5';
      faceHex = '#FB923C';
      shadeHex = '#EA580C';
      bevelHex = '#7C2D12';
      glowCol = 'rgba(251, 146, 60, 0.48)';
    } else if (isChord || type === 'gliss') {
      specHex = '#FEF9C3';
      faceHex = '#FDE047';
      shadeHex = '#D97706';
      bevelHex = '#78350F';
      glowCol = 'rgba(253, 224, 71, 0.46)';
    } else if (isRapid) {
      specHex = '#FFE4E6';
      faceHex = '#F43F5E';
      shadeHex = '#BE123C';
      bevelHex = '#881337';
      glowCol = 'rgba(244, 63, 94, 0.52)';
    }

    const drawSingleCapsule = (capX, capCx, capW) => {
      ctx.fillStyle = inSweet ? 'rgba(255, 255, 255, 0.48)' : glowCol;
      roundRectPath(ctx, capX - 3, y - 2.5, capW + 6, bh + 6.5, rad + 2);
      ctx.fill();

      const lipH = Math.max(2.5, 4.8 * pr.scale);
      ctx.fillStyle = bevelHex;
      roundRectPath(ctx, capX, y + lipH, capW, bh, rad);
      ctx.fill();

      ctx.fillStyle = shadeHex;
      roundRectPath(ctx, capX, y, capW, bh, rad);
      ctx.fill();

      ctx.fillStyle = faceHex;
      roundRectPath(ctx, capX, y, capW, Math.max(6, bh * 0.76), rad);
      ctx.fill();

      const specPad = Math.max(3.5, 6 * pr.scale);
      if (capW > specPad * 2 + 4) {
        ctx.fillStyle = specHex;
        roundRectPath(ctx, capX + specPad, y + Math.max(1.5, 2 * pr.scale), capW - specPad * 2, Math.max(2, bh * 0.22), Math.max(1.5, rad * 0.5));
        ctx.fill();
      }

      ctx.strokeStyle = inSweet ? '#FFFFFF' : specHex;
      ctx.lineWidth = Math.max(1.4, 2.2 * pr.scale);
      roundRectPath(ctx, capX, y, capW, bh, rad);
      ctx.stroke();

      return capCx;
    };

    ctx.save();

    // 1. Golden 3-Key Glissando Bridge across all 3 piano lanes!
    if (type === 'gliss' && norm > 0.12) {
      const targetLn = (typeof note.slideTo === 'number' && note.slideTo >= 0) ? note.slideTo : (lane === 0 ? 2 : 0);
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

    // 2. Twin-Key Golden Chord Connector Bar + Paired Brick!
    if (isChord) {
      const ePair = laneEdgesAt(note.pairLane, pr, m);
      const bx0 = Math.min(edge.cx, ePair.cx);
      const bx1 = Math.max(edge.cx, ePair.cx);
      const barH = Math.max(5, bh * 0.36);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.78)';
      roundRectPath(ctx, bx0, pr.y - barH * 0.5, bx1 - bx0, barH, barH * 0.5);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.2, 1.8 * pr.scale);
      ctx.stroke();

      const pairW = ePair.w * 0.88;
      drawSingleCapsule(ePair.cx - pairW * 0.5, ePair.cx, pairW);
      // Center shimmer badge on pair brick
      const pw = pairW * 0.50;
      const ph = Math.max(3, bh * 0.28);
      ctx.fillStyle = '#FFFBEB';
      roundRectPath(ctx, ePair.cx - pw * 0.5, pr.y - ph * 0.5, pw, ph, ph * 0.5);
      ctx.fill();
    }

    // 3. Directional Flick Protruding Neon Arrow Wing!
    if (isFlick && norm > 0.14) {
      const dir = note.slideDir || 1;
      const wingW = Math.max(12, 26 * pr.scale);
      const wingH = Math.max(10, bh * 0.92);
      const tipX = dir > 0 ? (x + bw + wingW) : (x - wingW);
      const baseX = dir > 0 ? (x + bw - 2) : (x + 2);
      ctx.fillStyle = '#FDE047';
      ctx.strokeStyle = '#7C2D12';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(baseX, pr.y - wingH * 0.56);
      ctx.lineTo(tipX, pr.y);
      ctx.lineTo(baseX, pr.y + wingH * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 4. Primary 3D Capsule
    drawSingleCapsule(x, edge.cx, bw);

    // 5. Iconic Center Emblem / Pill per Note Type
    if (type === 'gliss') {
      const goRight = (typeof note.slideTo === 'number' ? note.slideTo : 2) >= lane;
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
    } else if (isFlick) {
      const dir = note.slideDir || 1;
      const flickLabel = dir < 0 ? (pr.scale >= 0.52 ? '◀ 左滑' : '◀') : (pr.scale >= 0.52 ? '右滑 ▶' : '▶');
      const pillW = Math.min(bw * 0.82, Math.max(24, 70 * pr.scale));
      const pillH = Math.max(8, bh * 0.64);
      ctx.fillStyle = '#431407';
      roundRectPath(ctx, edge.cx - pillW * 0.5, pr.y - pillH * 0.5, pillW, pillH, pillH * 0.5);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.font = `900 ${Math.max(8.5, Math.round(12 * pr.scale))}px "PingFang SC", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(flickLabel, edge.cx, pr.y + 0.5, pillW - 4);
    } else if (isSnake) {
      const pEnd = note.path && note.path.length >= 3 ? note.path[2].lane : lane;
      const dirRight = pEnd >= note.lane;
      const snakeLabel = isHeld
        ? '〰️ 滑动'
        : (pr.scale >= 0.52 ? (dirRight ? '折线 ▶' : '◀ 折线') : '〰️');
      const pillW = Math.min(bw * 0.84, Math.max(26, 72 * pr.scale));
      const pillH = Math.max(8, bh * 0.64);
      ctx.fillStyle = isHeld ? '#78350F' : '#083344';
      roundRectPath(ctx, edge.cx - pillW * 0.5, pr.y - pillH * 0.5, pillW, pillH, pillH * 0.5);
      ctx.fill();
      ctx.fillStyle = '#FEF9C3';
      ctx.font = `900 ${Math.max(8.5, Math.round(11.8 * pr.scale))}px "PingFang SC", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(snakeLabel, edge.cx, pr.y + 0.5, pillW - 4);
    } else if (isChord) {
      const ePair = laneEdgesAt(note.pairLane, pr, m);
      const midX = (edge.cx + ePair.cx) * 0.5;
      const pillW = Math.max(36, 54 * pr.scale);
      const pillH = Math.max(11, 18 * pr.scale);
      ctx.fillStyle = '#451A03';
      roundRectPath(ctx, midX - pillW * 0.5, pr.y - pillH * 0.5, pillW, pillH, pillH * 0.5);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#FEF9C3';
      ctx.font = `900 ${Math.max(8.5, Math.round(11 * pr.scale))}px "PingFang SC", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('双键 ♫', midX, pr.y + 0.5, pillW - 6);
    } else if (isRapid) {
      const pulse = 1 + Math.sin(uiTime * 22) * 0.12;
      drawFivePointStar(ctx, edge.cx, pr.y, Math.max(8, 16 * pr.scale) * pulse, Math.max(3.5, 7 * pr.scale) * pulse, '#FEF08A');
      const rLabel = isHeld ? `连打 ×${Math.max(1, rapidCnt)}` : (pr.scale >= 0.52 ? '★ 连打' : '★');
      const pillW = Math.min(bw * 0.86, Math.max(28, 76 * pr.scale));
      const pillH = Math.max(9, bh * 0.58);
      ctx.fillStyle = 'rgba(136, 19, 55, 0.90)';
      roundRectPath(ctx, edge.cx - pillW * 0.5, pr.y - pillH * 0.5, pillW, pillH, pillH * 0.5);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.font = `900 ${Math.max(8.5, Math.round(11.5 * pr.scale))}px "PingFang SC", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(rLabel, edge.cx, pr.y + 0.5, pillW - 4);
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

      if (laneMissFlash[k] > 0.01) {
        fillQuad(ctx, eFlr.x0, eFlr.x1, projFlare.y, eBot.x1, eBot.x0, m.judgeY, `rgba(239, 68, 68, ${(laneMissFlash[k] * 0.22).toFixed(3)})`);
      }

      if (laneFlash[k] > 0.01) {
        const a = laneFlash[k];
        const gold = laneFlashGold[k] || isFever;
        const rgb = gold ? '253, 224, 71' : laneCols[k];
        fillQuad(ctx, eTop.x0, eTop.x1, m.vanishY, eBot.x1, eBot.x0, m.judgeY, `rgba(${rgb}, ${a * 0.18})`);
        fillQuad(ctx, eMid.x0, eMid.x1, projMid.y, eBot.x1, eBot.x0, m.judgeY, `rgba(${rgb}, ${a * 0.26})`);
        fillQuad(ctx, eFlr.x0, eFlr.x1, projFlare.y, eBot.x1, eBot.x0, m.judgeY, `rgba(${rgb}, ${a * 0.36})`);
        // Glowing central energy conduit beam shooting from pressed piano key straight up into the Eggy stage!
        ctx.strokeStyle = `rgba(${rgb}, ${(a * 0.85).toFixed(3)})`;
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(eBot.cx, m.judgeY);
        ctx.lineTo(eTop.cx, m.vanishY - 4);
        ctx.stroke();
      }
    }

    // Crisp 96.000 BPM Quarter-Note (1-2-3-4) Beat Grid Lines (ZERO messy sub-lines -> crystal-clear pulse!)
    const firstBeat = Math.max(0, Math.floor((clockT - CROATIAN_PHASE_T0) / CROATIAN_BEAT_SEC));
    const lastBeat = Math.ceil((clockT + preset.leadSec - CROATIAN_PHASE_T0) / CROATIAN_BEAT_SEC);
    for (let b = firstBeat; b <= lastBeat; b++) {
      const bt = CROATIAN_PHASE_T0 + b * CROATIAN_BEAT_SEC;
      const norm = 1 - (bt - clockT) / preset.leadSec;
      if (norm < 0.02 || norm > 1.02) continue;
      const pr = projectNorm(norm, m);
      const isBar = b % 4 === 0;
      ctx.strokeStyle = isBar
        ? (isFever ? 'rgba(254, 240, 138, 0.56)' : 'rgba(253, 224, 71, 0.44)')
        : 'rgba(255, 241, 242, 0.22)';
      ctx.lineWidth = isBar ? 2.4 : 1.3;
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

    // 3 Unobstructed Sleek Grand Piano Keys below `judgeY` (ZERO Eggy occlusion!)
    for (let k = 0; k < LANE_COUNT; k++) {
      const eJ = laneEdgesAt(k, projBot, m);
      const eEnd = laneEdgesAt(k, projEnd, m);
      const press = laneKeyPress[k];
      const pressShift = press * 5.0;
      const active = press > 0.22;
      const goldActive = active && (isFever || laneFlashGold[k]);

      const padTopY = m.judgeY + 6 + pressShift;
      const padBotY = projEnd.y - 2 + pressShift;
      const padMidY = lerp(padTopY, padBotY, 0.76);

      const x0T = eJ.x0 + 3;
      const x1T = eJ.x1 - 3;
      const x0B = eEnd.x0 + 4;
      const x1B = eEnd.x1 - 4;
      const x0M = lerp(x0T, x0B, 0.76);
      const x1M = lerp(x1T, x1B, 0.76);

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

      const keyCx = (eJ.cx + eEnd.cx) * 0.5 - (k === 2 ? 12 : 0);
      const keyCy = lerp(padTopY, padMidY, 0.54);
      ctx.fillStyle = active ? '#2B111C' : (isCenterEbony ? '#FEF08A' : '#451A03');
      ctx.font = '900 14px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(KEY_LABELS[k], keyCx, keyCy);
    }

    // Glowing Beat-Pulsing Golden Judgment Line & 3 Target Receptor Slots
    const imminentLane = [false, false, false];
    if (phase === 'playing') {
      for (let i = 0; i < activeChart.length; i++) {
        if (noteStates[i] !== 0) continue;
        const n = activeChart[i];
        const dtNote = n.time - songTime;
        if (dtNote >= -0.08 && dtNote <= 0.36) {
          imminentLane[n.lane] = true;
          if (n.type === 'chord' && typeof n.pairLane === 'number') {
            imminentLane[n.pairLane] = true;
          }
        }
      }
    }

    const downbeatGlow = Math.pow(Math.abs(Math.cos(beatFloat * Math.PI)), 3.0);
    ctx.strokeStyle = isFever
      ? `rgba(254, 240, 138, ${(0.58 + downbeatGlow * 0.30).toFixed(3)})`
      : `rgba(253, 224, 71, ${(0.48 + downbeatGlow * 0.32).toFixed(3)})`;
    ctx.lineWidth = 7 + downbeatGlow * 3.5;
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

    // Rising Keypress Energy Orbs zipping straight from Piano Key -> Upper Spotlight Turntable!
    for (let i = 0; i < stageOrbs.length; i++) {
      const orb = stageOrbs[i];
      const norm = 1.0 - orb.p;
      const pr = projectNorm(clamp(norm, 0, 1), m);
      const ed = laneEdgesAt(orb.lane, pr, m);
      const col = orb.gold ? '#FDE047' : (orb.lane === 0 ? '#00E5FF' : (orb.lane === 1 ? '#F472B6' : '#C084FC'));
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(ed.cx, pr.y, Math.max(4, 10 * pr.scale), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ed.cx, pr.y, Math.max(2, 4.8 * pr.scale), 0, Math.PI * 2);
      ctx.fill();
    }

    if (phase === 'ready') {
      ctx.restore();
      return;
    }

    // Pass 1: Straight Hold Ribbons & 3D Folded Snake Ribbons!
    for (let i = 0; i < activeChart.length; i++) {
      const st = noteStates[i];
      if (st === 2 || st === 3) continue;
      const n = activeChart[i];
      if ((n.type !== 'hold' && n.type !== 'snake') || !(n.dur > 0)) continue;

      const headNormRaw = 1 - (n.time - songTime) / preset.leadSec;
      const tailNormRaw = 1 - (n.time + n.dur - songTime) / preset.leadSec;
      if (headNormRaw < 0 || tailNormRaw > 1.05) continue;

      const headNorm = st === 1 ? 1.0 : clamp(headNormRaw, 0, 1.05);
      const tailNorm = clamp(tailNormRaw, 0, 1.0);
      if (headNorm > tailNorm + 0.01) {
        if (n.type === 'snake') {
          drawSnakeRibbon3D(ctx, n, tailNorm, headNorm, st === 1, preset, m);
        } else {
          drawHoldRibbon3D(ctx, n.lane, tailNorm, headNorm, st === 1, m);
        }
      }
    }

    // Pass 2: 3D Note Head Capsules (tap / hold / snake / flick / chord / rapid / gliss)
    for (let i = activeChart.length - 1; i >= 0; i--) {
      const st = noteStates[i];
      if (st === 2) continue;
      const n = activeChart[i];
      const rawNorm = 1 - (n.time - songTime) / preset.leadSec;
      if (st !== 1 && (rawNorm < 0.01 || rawNorm > 1.045)) continue;

      if (st === 3) {
        const fade = clamp(1 - (rawNorm - 0.995) / 0.05, 0, 0.42);
        if (fade > 0.03) {
          ctx.save();
          ctx.globalAlpha = fade;
          drawNoteBrick3D(ctx, n, rawNorm, false, false, 0, m);
          ctx.restore();
        }
        continue;
      }

      const drawNorm = st === 1 ? 1.0 : rawNorm;
      const inSweet = st === 1 || Math.abs(n.time - songTime) <= preset.perfectWin;
      drawNoteBrick3D(ctx, n, drawNorm, inSweet, st === 1, rapidHits[i], m);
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
    // Exact 96.000 BPM Movement milestone ticks on progress bar (Act 2 @ 61.335s, Act 3 @ 123.835s)
    for (const mSec of [61.335, 123.835]) {
      const mx = barX + (mSec / CROATIAN_DURATION) * barW;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(mx - 0.8, barY - 1, 1.6, 8);
    }

    const curDancer = getCurrentDancer();
    ctx.save();
    ctx.font = '800 10px "PingFang SC", system-ui, sans-serif';
    ctx.fillStyle = currentAct === 3 || isFever ? '#FFFBEB' : '#7C2D12';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText(`⭐ 领舞：${curDancer.name} · 《克罗地亚狂想曲》`, barX + 2, barY + 8);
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
      drawBadge(ctx, cx, legY, '🎵 点按 · 左右轻滑 · 长按画折线 · 双键和弦 · 连打星键!', {
        bg: 'rgba(255, 251, 235, 0.95)',
        color: '#92400E',
        border: '#D97706',
        fontSize: 10.8,
        h: 27,
        padX: 10,
        maxWidth: safe.width - 10,
      });

      const pulse = 1 + Math.sin(uiTime * 5.0) * 0.028;
      ctx.save();
      ctx.translate(cx, startBtnRect.y + startBtnRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -(startBtnRect.y + startBtnRect.h * 0.5));
      drawPillButton(ctx, startBtnRect, '开跳《克罗地亚狂想曲》 ▶', {
        icon: '🎹',
        bg: '#D97706',
        bgBottom: '#9A3412',
        text: '#FFFBEB',
        border: '#FDE68A',
        fontSize: 18,
        shimmer: uiTime,
      });
      ctx.restore();

      drawFeedFingerCue(ctx, cx, startBtnRect.y + startBtnRect.h + 24, uiTime, '点击任意处跟拍起舞!', {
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
    const dancer = getCurrentDancer();
    const maestroImg = assets.getEggy(dancer.id, dancer.dancePose);
    const finishTag = earlyFinish ? '提前谢幕' : '《克罗地亚狂想曲》全曲完奏';

    if (!earlyFinish && (missCount === 0 || hitRate >= 0.92)) {
      return {
        title: '👑 SSS · 克罗地亚舞神大师!',
        badge: `${finishTag} · 最高 ${maxCombo} 连击 (${Math.round(hitRate * 100)}%)`,
        subtitle: `PERFECT ${perfectCount} · GREAT ${greatCount} · MISS ${missCount}`,
        img: maestroImg,
        accent: '#D97706',
      };
    }
    if (hitRate >= 0.75) {
      return {
        title: '🎹 SS · 皇家首席蛋仔领舞!',
        badge: `${finishTag} · 最高 ${maxCombo} 连击 (${Math.round(hitRate * 100)}%)`,
        subtitle: `PERFECT ${perfectCount} · GREAT ${greatCount} · MISS ${missCount}`,
        img: maestroImg,
        accent: '#B45309',
      };
    }
    return {
      title: '✨ S · 狂想曲谢幕通关!',
      badge: `${finishTag} · 最高 ${maxCombo} 连击 (${Math.round(hitRate * 100)}%)`,
      subtitle: `PERFECT ${perfectCount} · GREAT ${greatCount} · 再跳一曲冲击SSS!`,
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
    drawStageBackdrop(ctx, w, m, energy, beatFloat);
    drawUpperSpotlightStage(ctx, m, beatFloat);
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
        btnLabel: '再跳一曲!',
        extraBtnLabel: diffKey === 'easy' ? '🔥 挑战钢琴进阶谱面' : '🎹 切换舒缓跟拍谱面',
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
    stageOrbs.length = 0;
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
