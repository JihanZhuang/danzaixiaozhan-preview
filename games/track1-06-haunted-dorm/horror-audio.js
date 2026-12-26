/**
 * Pre-baked 44.1 kHz Offline-Rendered Horror Audio Engine for `蛋仔猛鬼宿舍` (Feed Cold-Start Optimized).
 * - Zero runtime oscillators or synthesis (100% compliant with Douyin `common.runtime-audio`).
 * - Zero Feed first-frame contention:
 *   * BGM streams cleanly via lightweight HTML `<audio>` without blocking main thread on 24s decodeAudioData.
 *   * Feed SFX (`lock`, `claw`, `heart`) defer raw-byte fetch until 180ms after first paint, and only
 *     decode via WebAudio once `sharedAudio.unlocked` is true (never creates AudioContext on Feed cold-start!).
 *   * Detail-only jump-scare SFX (`spot`) lives in `./detail/assets/ghost_spot.mp3` and loads lazily via `preloadDetail()`.
 *   * HTMLAudio fallback pools are created lazily only if WebAudio buffer is not ready yet.
 */
const HORROR_FILES = {
  bgm: './assets/haunted_bgm.mp3',
  spot: './detail/assets/ghost_spot.mp3',
  lock: './assets/door_lock.mp3',
  claw: './assets/door_claw.mp3',
  heart: './assets/ghost_heart.mp3',
};

const FEED_HORROR_KEYS = ['lock', 'claw', 'heart'];
const DETAIL_HORROR_KEYS = ['spot'];

export function ensureHorrorAudio(progress, sharedAudio) {
  if (progress._horrorAudio) {
    return progress._horrorAudio;
  }

  const rawBytes = Object.create(null);
  const buffers = Object.create(null);
  const fetching = Object.create(null);
  const decoding = Object.create(null);
  const htmlPools = Object.create(null);
  const lastPlayedAt = Object.create(null);

  let bgmHtml = null;
  let bgmWanted = false;
  let bgmVolume = 0.72;
  let interrupted = false;
  let hooksBound = false;
  let feedWarmStarted = false;
  let detailWarmStarted = false;

  function getAc() {
    if (!sharedAudio?.unlocked) return null;
    return sharedAudio?.getContext?.() || null;
  }

  function isMuted() {
    return Boolean(sharedAudio?.muted);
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
      if (bgmWanted && !isMuted()) {
        startBgmInternal();
      }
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
    const url = HORROR_FILES[key];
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
      try {
        list.push(new Audio(url));
      } catch (_) {}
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
    const url = HORROR_FILES[key];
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
    for (let i = 0; i < FEED_HORROR_KEYS.length; i++) {
      prefetchKey(FEED_HORROR_KEYS[i]);
    }
  }

  function preloadDetail() {
    bindHooks();
    preloadFeed();
    detailWarmStarted = true;
    for (let i = 0; i < DETAIL_HORROR_KEYS.length; i++) {
      prefetchKey(DETAIL_HORROR_KEYS[i]);
    }
  }

  function stopBgmNodesOnly() {
    if (bgmHtml) {
      try { bgmHtml.pause(); } catch (_) {}
    }
  }

  function startBgmInternal() {
    if (isMuted() || interrupted || !bgmWanted) return;
    bindHooks();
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

  function ensureBgm(vol = 0.72) {
    bgmWanted = true;
    bgmVolume = Math.max(0.1, Math.min(0.95, vol));
    if (isMuted()) {
      stopBgmNodesOnly();
      return;
    }
    if (bgmHtml && !bgmHtml.paused) {
      bgmHtml.volume = bgmVolume;
      return;
    }
    startBgmInternal();
  }

  function stopBgm() {
    bgmWanted = false;
    stopBgmNodesOnly();
  }

  function syncMuteState() {
    if (isMuted()) {
      stopBgmNodesOnly();
    } else if (bgmWanted) {
      startBgmInternal();
    }
  }

  function playSfx(key, volume = 0.82, rate = 1.0, minGapMs = 55) {
    if (!sharedAudio?.unlocked || isMuted() || interrupted) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = lastPlayedAt[key] || 0;
    if (now - prev < minGapMs) return;
    lastPlayedAt[key] = now;

    const vol = Math.max(0.05, Math.min(0.95, volume));
    const clampedRate = Math.max(0.68, Math.min(1.55, rate));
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

  // Defer Feed SFX raw-byte prefetch until after first frame paints (zero cold-start contention!)
  if (typeof window !== 'undefined') {
    setTimeout(preloadFeed, 180);
  }

  const api = {
    preloadFeed,
    preloadDetail,
    preloadAll: preloadDetail,
    ensureBgm,
    stopBgm,
    syncMuteState,
    playSfx,
    get detailWarm() { return detailWarmStarted; },
  };
  progress._horrorAudio = api;
  return api;
}
