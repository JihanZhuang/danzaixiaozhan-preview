/**
 * Offline-Rendered Wall Street Funk-House Trading-Floor BGM & Tactile Trade SFX Engine (`蛋仔炒股王`).
 * - Feed Cold-Start Optimized:
 *   * Streams 124 BPM Funk-House BGM via lightweight HTML `<audio>` (no blocking decodeAudioData on Feed boot).
 *   * Defers Feed SFX (`buy`, `win`) raw-byte fetch until 180ms after first paint without creating AudioContext pre-gesture.
 *   * Loads Detail-only `trade_loss.mp3` & `bell_high.mp3` lazily from `./detail/assets/` via `preloadDetail()`.
 *   * Dynamic market-mood adaptation (`setMood(rate, vol)`) smoothly matches trading intensity & bull/bear momentum!
 *   * Zero runtime oscillators, zero `.preload`, zero `AudioContext.state` reads (100% Douyin SDK compliant).
 */
const MARKET_FILES = {
  bgm: './assets/market_bgm.mp3',
  buy: './assets/order_buy.mp3',
  win: './assets/trade_win.mp3',
  loss: './detail/assets/trade_loss.mp3',
  bell: './detail/assets/bell_high.mp3',
};

const FEED_MARKET_KEYS = ['buy', 'win'];
const DETAIL_MARKET_KEYS = ['loss', 'bell'];

export function ensureMarketAudio(progress, sharedAudio) {
  if (progress._marketAudio) {
    return progress._marketAudio;
  }

  const rawBytes = Object.create(null);
  const buffers = Object.create(null);
  const fetching = Object.create(null);
  const decoding = Object.create(null);
  const htmlPools = Object.create(null);
  const lastPlayedAt = Object.create(null);

  let bgmHtml = null;
  let bgmWanted = false;
  let bgmVolume = 0.44;
  let bgmRate = 1.0;
  let appliedVol = -1;
  let appliedRate = -1;
  let interrupted = false;
  let hooksBound = false;
  let feedWarmStarted = false;

  function getAc() {
    if (!sharedAudio?.unlocked) return null;
    return sharedAudio?.getContext?.() || null;
  }

  function isMuted() {
    return Boolean(sharedAudio?.muted);
  }

  function stopBgmNodesOnly() {
    if (bgmHtml) {
      try { bgmHtml.pause(); } catch (_) {}
    }
  }

  function applyBgmParams(force = false) {
    if (!bgmHtml) return;
    const v = isMuted() ? 0 : bgmVolume;
    if (force || Math.abs(v - appliedVol) > 0.005) {
      try { bgmHtml.volume = v; } catch (_) {}
      appliedVol = v;
    }
    if (force || Math.abs(bgmRate - appliedRate) > 0.004) {
      try {
        if ('playbackRate' in bgmHtml) bgmHtml.playbackRate = bgmRate;
      } catch (_) {}
      appliedRate = bgmRate;
    }
  }

  function bindHooks() {
    if (hooksBound || typeof window === 'undefined') return;
    hooksBound = true;
    const onPause = () => {
      interrupted = true;
      stopBgmNodesOnly();
    };
    const onResume = () => {
      interrupted = false;
      if (bgmWanted && !isMuted()) startBgmInternal();
    };
    if (window.dy && typeof window.dy.onAudioInterruptionBegin === 'function') {
      try { window.dy.onAudioInterruptionBegin(onPause); } catch (_) {}
    }
    if (window.dy && typeof window.dy.onAudioInterruptionEnd === 'function') {
      try { window.dy.onAudioInterruptionEnd(onResume); } catch (_) {}
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) onPause();
        else onResume();
      });
    }
  }

  function warmHtml(key) {
    const url = MARKET_FILES[key];
    if (typeof Audio === 'undefined' || !url) return;
    if (key === 'bgm') {
      if (!bgmHtml) {
        try {
          bgmHtml = new Audio(url);
          bgmHtml.loop = true;
        } catch (_) {}
      }
      return;
    }
    if (htmlPools[key]) return;
    const list = [];
    for (let i = 0; i < 2; i++) {
      try { list.push(new Audio(url)); } catch (_) {}
    }
    if (list.length > 0) htmlPools[key] = { list, idx: 0 };
  }

  function decodeKey(key, arr) {
    if (!arr || buffers[key] || decoding[key]) return;
    const ac = getAc();
    if (!ac || typeof ac.decodeAudioData !== 'function') return;
    decoding[key] = true;
    ac.decodeAudioData(arr.slice(0))
      .then((buf) => {
        if (buf) buffers[key] = buf;
      })
      .catch(() => {})
      .finally(() => { decoding[key] = false; });
  }

  function prefetchKey(key) {
    if (buffers[key]) return;
    if (rawBytes[key]) {
      if (sharedAudio?.unlocked) decodeKey(key, rawBytes[key]);
      return;
    }
    if (fetching[key] || typeof fetch !== 'function') return;
    const url = MARKET_FILES[key];
    if (!url) return;
    fetching[key] = true;
    fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((arr) => {
        if (!arr) return;
        rawBytes[key] = arr;
        if (sharedAudio?.unlocked) decodeKey(key, arr);
      })
      .catch(() => {})
      .finally(() => { fetching[key] = false; });
  }

  function preloadFeed() {
    bindHooks();
    if (feedWarmStarted && !sharedAudio?.unlocked) return;
    feedWarmStarted = true;
    for (let i = 0; i < FEED_MARKET_KEYS.length; i++) prefetchKey(FEED_MARKET_KEYS[i]);
  }

  function preloadDetail() {
    bindHooks();
    preloadFeed();
    for (let i = 0; i < DETAIL_MARKET_KEYS.length; i++) prefetchKey(DETAIL_MARKET_KEYS[i]);
  }

  function startBgmInternal() {
    if (isMuted() || interrupted || !bgmWanted) return;
    bindHooks();
    warmHtml('bgm');
    if (bgmHtml && bgmHtml.paused) {
      try {
        bgmHtml.loop = true;
        applyBgmParams(true);
        const p = bgmHtml.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (_) {}
    }
  }

  function ensureBgm(vol = 0.44) {
    bgmWanted = true;
    bgmVolume = Math.max(0.1, Math.min(0.88, vol));
    if (isMuted()) { stopBgmNodesOnly(); return; }
    if (bgmHtml && !bgmHtml.paused) {
      applyBgmParams(false);
      return;
    }
    startBgmInternal();
  }

  function setMood(targetRate = 1.0, targetVol = 0.44, dt = 0.016) {
    const clampedRate = Math.max(0.95, Math.min(1.07, targetRate));
    const clampedVol = Math.max(0.28, Math.min(0.62, targetVol));
    const k = 1 - Math.exp(-Math.max(0.001, dt) * 3.8);
    bgmRate += (clampedRate - bgmRate) * k;
    bgmVolume += (clampedVol - bgmVolume) * k;
    if (bgmHtml && !bgmHtml.paused && !isMuted()) {
      applyBgmParams(false);
    }
  }

  function stopBgm() {
    bgmWanted = false;
    bgmRate = 1.0;
    appliedRate = -1;
    stopBgmNodesOnly();
  }

  function playSfx(key, volume = 0.84, rate = 1.0, minGapMs = 35) {
    if (!sharedAudio?.unlocked || isMuted() || interrupted) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = lastPlayedAt[key] || 0;
    if (now - prev < minGapMs) return;
    lastPlayedAt[key] = now;

    const vol = Math.max(0.05, Math.min(0.95, volume));
    const clampedRate = Math.max(0.75, Math.min(1.60, rate));
    const ac = getAc();
    if (ac) {
      const buf = buffers[key];
      if (buf) {
        try {
          const src = ac.createBufferSource();
          const g = ac.createGain();
          src.buffer = buf;
          src.playbackRate.value = clampedRate;
          g.gain.value = vol;
          src.connect(g);
          g.connect(ac.destination);
          src.start(0);
          return;
        } catch (_) {}
      } else {
        prefetchKey(key);
      }
    }
    warmHtml(key);
    const pool = htmlPools[key];
    if (!pool || !pool.list.length) return;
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

  if (typeof window !== 'undefined') {
    setTimeout(preloadFeed, 180);
  }
  const api = { preloadFeed, preloadDetail, preloadAll: preloadDetail, ensureBgm, setMood, stopBgm, playSfx };
  progress._marketAudio = api;
  return api;
}
