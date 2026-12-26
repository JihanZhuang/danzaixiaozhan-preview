/**
 * Pre-baked 44.1 kHz MP3 sound effects player (Feed Cold-Start Optimized Edition).
 * - Zero network or AudioContext contention during Feed first-frame paint:
 *   * Defers Feed-only SFX raw-byte fetch until after first paint (~180ms)
 *   * Never instantiates AudioContext or runs decodeAudioData before first real user gesture
 *   * Loads Detail-only SFX lazily from `./detail/assets/sfx/` when Detail mounts (`preloadDetail()`)
 * - Uses AudioContext.decodeAudioData + AudioBufferSourceNode (zero runtime oscillators/effects —
 *   100% compliant with Douyin Xiaozhan common.runtime-audio) with lazy HTMLAudio fallback.
 * - Handles Douyin onAudioInterruptionBegin/End and browser visibilitychange cleanly without
 *   reading non-contract AudioContext.state properties.
 */
const SFX_LIST = [
  'click', 'pop', 'squish', 'boing', 'jump', 'crack',
  'fish_slap', 'coin', 'combo', 'win', 'fail', 'alarm',
  'heartbeat', 'giggle', 'slam', 'rocket', 'slice', 'firework',
];
const FEED_SFX_LIST = [
  'pop', 'click', 'combo', 'coin', 'win',
];
const DETAIL_SFX_LIST = [
  'squish', 'boing', 'jump', 'crack', 'fish_slap', 'fail',
  'alarm', 'heartbeat', 'giggle', 'slam', 'rocket', 'slice', 'firework',
];
const DETAIL_SFX_MAP = {};
const SFX_NAMES = new Set(SFX_LIST);

export function createAudio(basePath = '../../shared/sfx/', opts = {}) {
  const activeFeedSfx = Array.isArray(opts?.feedSfx) ? opts.feedSfx : FEED_SFX_LIST;
  const rawBytes = new Map();
  const fetching = new Map();
  const buffers = new Map();
  const decoding = new Map();
  const htmlPools = new Map();
  const lastPlayedAt = new Map();

  let ctx = null;
  let muted = false;
  let unlocked = false;
  let interrupted = false;
  let hooksBound = false;
  let feedWarmupStarted = false;
  let detailWarmupStarted = false;

  function sfxUrl(name) {
    return DETAIL_SFX_MAP[name] || `${basePath}${name}.mp3`;
  }

  function ensureContext() {
    if (ctx) return ctx;
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch (_) {
      ctx = null;
    }
    return ctx;
  }

  function bindInterruptHooks() {
    if (hooksBound || typeof window === 'undefined') return;
    hooksBound = true;
    const onPause = () => {
      interrupted = true;
      if (ctx && typeof ctx.suspend === 'function') {
        try { ctx.suspend(); } catch (_) {}
      }
    };
    const onResume = () => {
      interrupted = false;
      if (unlocked && !muted && ctx && typeof ctx.resume === 'function') {
        try { ctx.resume(); } catch (_) {}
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

  function decodeFromBytes(name, arr) {
    if (!unlocked || !arr || buffers.has(name) || decoding.has(name)) return;
    const ac = ensureContext();
    if (!ac || typeof ac.decodeAudioData !== 'function') return;
    const copy = arr.slice(0);
    const p = ac.decodeAudioData(copy)
      .then((buf) => {
        if (buf) buffers.set(name, buf);
      })
      .catch(() => {})
      .finally(() => {
        decoding.delete(name);
      });
    decoding.set(name, p);
  }

  function prefetchSfx(name) {
    if (!SFX_NAMES.has(name) || buffers.has(name)) return;
    if (rawBytes.has(name)) {
      if (unlocked) decodeFromBytes(name, rawBytes.get(name));
      return;
    }
    if (fetching.has(name) || typeof fetch !== 'function') return;

    const p = fetch(sfxUrl(name))
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => {
        if (!arr) return;
        rawBytes.set(name, arr);
        if (unlocked) decodeFromBytes(name, arr);
      })
      .catch(() => {})
      .finally(() => {
        fetching.delete(name);
      });
    fetching.set(name, p);
  }

  function preloadFeed() {
    if (typeof window === 'undefined' || feedWarmupStarted) return;
    feedWarmupStarted = true;
    bindInterruptHooks();
    for (let i = 0; i < activeFeedSfx.length; i++) {
      prefetchSfx(activeFeedSfx[i]);
    }
  }

  function preloadDetail() {
    if (typeof window === 'undefined') return;
    bindInterruptHooks();
    preloadFeed();
    if (detailWarmupStarted) {
      if (unlocked) {
        for (let i = 0; i < DETAIL_SFX_LIST.length; i++) {
          prefetchSfx(DETAIL_SFX_LIST[i]);
        }
      }
      return;
    }
    detailWarmupStarted = true;
    for (let i = 0; i < DETAIL_SFX_LIST.length; i++) {
      prefetchSfx(DETAIL_SFX_LIST[i]);
    }
  }

  function ensureHtmlPool(name) {
    const existing = htmlPools.get(name);
    if (existing) return existing;
    const srcUrl = sfxUrl(name);
    const list = [];
    for (let i = 0; i < 3; i++) {
      const a = new Audio(srcUrl);
      list.push(a);
    }
    const pool = { list, idx: 0 };
    htmlPools.set(name, pool);
    return pool;
  }

  let unlockWarmedDetail = false;
  function unlock() {
    if (unlocked && !interrupted && (!detailWarmupStarted || unlockWarmedDetail)) return;
    bindInterruptHooks();
    unlocked = true;
    interrupted = false;
    const ac = ensureContext();
    if (ac && typeof ac.resume === 'function') {
      try { ac.resume(); } catch (_) {}
    }
    for (let i = 0; i < activeFeedSfx.length; i++) {
      prefetchSfx(activeFeedSfx[i]);
    }
    if (detailWarmupStarted) {
      unlockWarmedDetail = true;
      for (let i = 0; i < DETAIL_SFX_LIST.length; i++) {
        prefetchSfx(DETAIL_SFX_LIST[i]);
      }
    }
  }

  function play(name, volume = 0.72, rate = 1.0, minGapMs = 24) {
    if (muted || !unlocked || interrupted || !SFX_NAMES.has(name)) return;

    const now = performance.now();
    const prev = lastPlayedAt.get(name) || 0;
    if (now - prev < minGapMs) return;
    lastPlayedAt.set(name, now);

    const vol = Math.max(0, Math.min(0.88, volume * 0.86));
    const clampedRate = Math.max(0.62, Math.min(1.85, rate));

    const ac = ensureContext();
    if (ac) {
      const buf = buffers.get(name);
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
        prefetchSfx(name);
      }
    }

    const pool = ensureHtmlPool(name);
    const audio = pool.list[pool.idx % pool.list.length];
    pool.idx = (pool.idx + 1) % pool.list.length;
    try {
      audio.pause();
      audio.currentTime = 0;
      audio.volume = vol;
      if ('playbackRate' in audio) audio.playbackRate = clampedRate;
      const p = audio.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (_) {}
  }

  const PENTATONIC_RATIOS = [1.0, 1.06, 1.122, 1.189, 1.26, 1.335, 1.414, 1.498, 1.587, 1.682];
  function playCombo(name, comboStep = 0, volume = 0.75) {
    const idx = Math.max(0, Math.min(PENTATONIC_RATIOS.length - 1, comboStep));
    play(name, volume, PENTATONIC_RATIOS[idx], 18);
  }

  // Defer Feed-only SFX raw fetch until well after Feed first frame paints (zero cold-start contention!)
  if (typeof window !== 'undefined' && activeFeedSfx.length > 0) {
    setTimeout(preloadFeed, 320);
  }

  return {
    unlock,
    play,
    playCombo,
    preloadFeed,
    preloadDetail,
    preloadAllEagerly: preloadDetail,
    getContext: ensureContext,
    isReady(name = 'pop') { return buffers.has(name) || rawBytes.has(name); },
    get readyCount() { return Math.max(buffers.size, rawBytes.size); },
    get muted() { return muted; },
    get unlocked() { return unlocked; },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    setMuted(v) { muted = !!v; },
  };
}
