/**
 * Offline-Rendered Financial Marimba BGM & Trade Cha-Ching/Stop-Loss SFX Engine (`蛋仔炒股王`).
 * - Zero runtime oscillators, zero `.preload`, zero `AudioContext.state` reads (100% Douyin SDK compliant).
 */
const MARKET_FILES = {
  bgm: './assets/market_bgm.mp3',
  win: './assets/trade_win.mp3',
  loss: './assets/trade_loss.mp3',
};

const MARKET_KEYS = ['win', 'loss', 'bgm'];

export function ensureMarketAudio(progress, sharedAudio) {
  if (progress._marketAudio) {
    progress._marketAudio.preloadAll();
    return progress._marketAudio;
  }

  const rawBytes = Object.create(null);
  const buffers = Object.create(null);
  const fetching = Object.create(null);
  const decoding = Object.create(null);
  const htmlPools = Object.create(null);
  const lastPlayedAt = Object.create(null);

  let bgmSource = null;
  let bgmGainNode = null;
  let bgmHtml = null;
  let bgmWanted = false;
  let bgmVolume = 0.44;
  let interrupted = false;
  let hooksBound = false;

  function getAc() {
    return sharedAudio?.getContext?.() || null;
  }

  function isMuted() {
    return Boolean(sharedAudio?.muted);
  }

  function stopBgmNodesOnly() {
    if (bgmSource) {
      try { bgmSource.stop(0); } catch (_) {}
      try { bgmSource.disconnect(); } catch (_) {}
      bgmSource = null;
    }
    if (bgmGainNode) {
      try { bgmGainNode.disconnect(); } catch (_) {}
      bgmGainNode = null;
    }
    if (bgmHtml) {
      try { bgmHtml.pause(); } catch (_) {}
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
    for (let i = 0; i < 3; i++) {
      try { list.push(new Audio(url)); } catch (_) {}
    }
    if (list.length > 0) htmlPools[key] = { list, idx: 0 };
  }

  function decodeKey(key, arr) {
    if (!arr || buffers[key] || decoding[key]) return;
    const ac = getAc();
    if (!ac) return;
    decoding[key] = true;
    ac.decodeAudioData(arr.slice(0))
      .then((buf) => {
        if (buf) {
          buffers[key] = buf;
          if (key === 'bgm' && bgmWanted && !bgmSource && !isMuted() && !interrupted) {
            startBgmInternal();
          }
        }
      })
      .catch(() => {})
      .finally(() => { decoding[key] = false; });
  }

  function prefetchKey(key) {
    warmHtml(key);
    if (buffers[key]) return;
    if (rawBytes[key]) {
      decodeKey(key, rawBytes[key]);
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
        decodeKey(key, arr);
      })
      .catch(() => {})
      .finally(() => { fetching[key] = false; });
  }

  function preloadAll() {
    bindHooks();
    for (let i = 0; i < MARKET_KEYS.length; i++) prefetchKey(MARKET_KEYS[i]);
  }

  function startBgmInternal() {
    if (isMuted() || interrupted || !bgmWanted) return;
    const ac = getAc();
    if (ac && sharedAudio?.unlocked && buffers.bgm) {
      if (bgmSource) return;
      if (bgmHtml) { try { bgmHtml.pause(); } catch (_) {} }
      try {
        try { ac.resume(); } catch (_) {}
        const src = ac.createBufferSource();
        const g = ac.createGain();
        src.buffer = buffers.bgm;
        src.loop = true;
        g.gain.value = bgmVolume;
        src.connect(g);
        g.connect(ac.destination);
        src.start(0);
        bgmSource = src;
        bgmGainNode = g;
        return;
      } catch (_) {}
    }
    warmHtml('bgm');
    if (bgmHtml && bgmHtml.paused) {
      try {
        bgmHtml.loop = true;
        bgmHtml.volume = bgmVolume;
        const p = bgmHtml.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (_) {}
    }
  }

  function ensureBgm(vol = 0.44) {
    bgmWanted = true;
    bgmVolume = Math.max(0.1, Math.min(0.88, vol));
    if (isMuted()) { stopBgmNodesOnly(); return; }
    if (bgmGainNode) { bgmGainNode.gain.value = bgmVolume; return; }
    if (bgmHtml && !bgmHtml.paused) {
      bgmHtml.volume = bgmVolume;
      const ac = getAc();
      if (ac && sharedAudio?.unlocked && buffers.bgm) startBgmInternal();
      return;
    }
    startBgmInternal();
  }

  function stopBgm() {
    bgmWanted = false;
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
      try { ac.resume(); } catch (_) {}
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

  preloadAll();
  const api = { preloadAll, ensureBgm, stopBgm, playSfx };
  progress._marketAudio = api;
  return api;
}
