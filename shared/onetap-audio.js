/**
 * Lightweight zero-oscillator offline MP3 sound player for the 7 One-Tap experiences.
 * Plays pre-rendered 44.1 kHz MP3 files from `../../shared/onetap-sfx/` (and shared/sfx/)
 * via AudioContext.decodeAudioData + AudioBufferSourceNode with lazy HTMLAudio fallback.
 * 100% Douyin Xiaozhan `common.runtime-audio` compliant!
 */
export function createOneTapAudio(names = [], basePath = '../../shared/onetap-sfx/') {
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

  function urlOf(name) {
    if (name.startsWith('base:')) return `../../shared/sfx/${name.slice(5)}.mp3`;
    return `${basePath}${name}.mp3`;
  }

  function ensureContext() {
    if (ctx) return ctx;
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    try { ctx = new AC(); } catch (_) { ctx = null; }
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

  function decode(name, arr) {
    if (!unlocked || !arr || buffers.has(name) || decoding.has(name)) return;
    const ac = ensureContext();
    if (!ac || typeof ac.decodeAudioData !== 'function') return;
    const copy = arr.slice(0);
    const p = ac.decodeAudioData(copy)
      .then((buf) => { if (buf) buffers.set(name, buf); })
      .catch(() => {})
      .finally(() => { decoding.delete(name); });
    decoding.set(name, p);
  }

  function prefetch(name) {
    if (buffers.has(name)) return;
    if (rawBytes.has(name)) {
      if (unlocked) decode(name, rawBytes.get(name));
      return;
    }
    if (fetching.has(name) || typeof fetch !== 'function') return;
    const p = fetch(urlOf(name))
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((arr) => {
        if (!arr) return;
        rawBytes.set(name, arr);
        if (unlocked) decode(name, arr);
      })
      .catch(() => {})
      .finally(() => { fetching.delete(name); });
    fetching.set(name, p);
  }

  function preload() {
    if (typeof window === 'undefined') return;
    bindInterruptHooks();
    for (let i = 0; i < names.length; i++) prefetch(names[i]);
  }

  function unlock() {
    if (unlocked && !interrupted) return;
    unlocked = true;
    interrupted = false;
    bindInterruptHooks();
    const ac = ensureContext();
    if (ac && typeof ac.resume === 'function') {
      try { ac.resume(); } catch (_) {}
    }
    for (let i = 0; i < names.length; i++) prefetch(names[i]);
  }

  function play(name, volume = 0.72, rate = 1.0) {
    if (muted || interrupted) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = lastPlayedAt.get(name) || 0;
    if (now - prev < 35) return;
    lastPlayedAt.set(name, now);

    const buf = buffers.get(name);
    if (buf && ctx) {
      try {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = Math.max(0.5, Math.min(2.2, rate));
        const gain = ctx.createGain();
        gain.gain.value = Math.max(0, Math.min(1.0, volume));
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start(0);
        return;
      } catch (_) {}
    }
    prefetch(name);
    if (typeof Audio === 'undefined') return;
    try {
      let pool = htmlPools.get(name);
      if (!pool) {
        pool = [new Audio(urlOf(name)), new Audio(urlOf(name))];
        htmlPools.set(name, pool);
      }
      const el = pool.find((a) => a.paused || a.ended) || pool[0];
      el.currentTime = 0;
      el.volume = Math.max(0, Math.min(1, volume));
      try { el.playbackRate = Math.max(0.5, Math.min(2.0, rate)); } catch (_) {}
      const pr = el.play();
      if (pr && typeof pr.catch === 'function') pr.catch(() => {});
    } catch (_) {}
  }

  return {
    preload,
    unlock,
    play,
    isMuted() { return muted; },
    setMuted(m) { muted = Boolean(m); },
    toggleMute() { muted = !muted; return muted; },
  };
}
