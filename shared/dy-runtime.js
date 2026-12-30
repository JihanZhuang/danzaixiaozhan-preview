/**
 * Unified runtime bootstrapper for Douyin Xiaozhan (window.dy) + standard browser preview.
 * - Strictly uses canvas.getBoundingClientRect() + clientX/Y (never event.canvasX/Y).
 * - Clamps dt <= 0.05s to keep physics/timers stable across hide/show.
 * - Supports real Feed <-> Detail scene switching (scenes/feed.js & scenes/detail.js).
 */
import { setCtxLogicalSize } from './canvas-ui.js';

export function bootCanvasGame({
  createFeed,
  loadDetail,
  defaultBrowserScene = 'detail',
  maxDpr = 2,
  adaptiveDpr = false,
  minDpr = 1.5,
}) {
  if (typeof window !== 'undefined' && !window.dy) {
    try {
      if (window.parent && window.parent !== window && typeof window.parent.__attachDouyinContainer === 'function') {
        window.dy = window.parent.__attachDouyinContainer(window);
      }
    } catch (_) {}
  }
  const hasRealDy = typeof window !== 'undefined' && window.dy && typeof window.dy.onLifecycleChange === 'function';
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  const urlParams = new URLSearchParams(window.location.search);
  const queryScene = urlParams.get('scene');

  const BASE_W = 390;
  const BASE_H = 720;
  let curMaxDpr = maxDpr;
  let slowFrameStreak = 0;

  const state = {
    visible: true,
    sceneName: hasRealDy ? (queryScene === 'detail' ? 'detail' : 'feed') : (queryScene === 'feed' ? 'feed' : defaultBrowserScene),
    realW: window.innerWidth || 390,
    realH: window.innerHeight || 844,
    uiScale: 1,
    width: window.innerWidth || 390,
    height: window.innerHeight || 844,
    dpr: Math.min(curMaxDpr, Math.max(1, window.devicePixelRatio || 1)),
    snapshot: null,
    active: null,
    feed: null,
    detail: null,
    detailMod: null,
    detailLoading: null,
    detailPrefetchScheduled: false,
    readySent: false,
    rafId: null,
    lastTime: 0,
  };

  const progress = {
    started: false,
    selectedEggy: 'yellow',
    feedTaps: 0,
    score: 0,
  };

  const readyFn = typeof dy !== 'undefined' && typeof dy.deferFeedReady === 'function'
    ? dy.deferFeedReady()
    : (hasRealDy && typeof window.dy.deferFeedReady === 'function' ? window.dy.deferFeedReady() : () => {});

  const bridge = {
    isDouyinHost: hasRealDy,
    isDetailActive() {
      return state.visible && state.sceneName === 'detail';
    },
    enterDetail() {
      if (hasRealDy && typeof window.dy.enterDetail === 'function') {
        try { window.dy.enterDetail(); } catch (_) {}
      } else {
        state.sceneName = 'detail';
        syncScene();
      }
    },
    getSafeRect() {
      const w = state.width;
      const h = state.height;
      const inv = 1 / (state.uiScale || 1);
      const snap = state.snapshot;
      if (snap && snap.safeArea) {
        const sa = snap.safeArea;
        const left = (sa.left ?? sa.x ?? 12) * inv;
        const top = (sa.top ?? sa.y ?? 56) * inv;
        const right = (sa.right != null ? sa.right * inv : (left + ((sa.width != null ? sa.width * inv : (w - 24)))));
        const rawBottom = (sa.bottom != null ? sa.bottom * inv : (top + ((sa.height != null ? sa.height * inv : (h - 90)))));
        const bottom = state.sceneName === 'feed'
          ? Math.min(rawBottom, h - Math.max(92, h * 0.12))
          : Math.min(rawBottom, h - 10);
        return { left, top, right, bottom, width: right - left, height: bottom - top };
      }
      const padTop = state.sceneName === 'feed' ? Math.max(58, h * 0.078) : 12;
      const padBottom = state.sceneName === 'feed' ? Math.max(114, h * 0.148) : 14;
      const padX = state.sceneName === 'feed' ? 16 : 12;
      return {
        left: padX,
        top: padTop,
        right: w - padX,
        bottom: h - padBottom,
        width: w - padX * 2,
        height: h - padTop - padBottom,
      };
    },
    getRightSafeX(yCenter, pad = 12) {
      const w = state.width;
      const inv = 1 / (state.uiScale || 1);
      let sR = w - pad;
      const snap = state.snapshot;
      if (snap && snap.safeArea && snap.safeArea.right != null) {
        sR = Math.min(sR, snap.safeArea.right * inv - pad * 0.5);
      }
      if (snap && Array.isArray(snap.avoidAreas)) {
        for (const a of snap.avoidAreas) {
          const ay0 = (a.top ?? a.y ?? 0) * inv;
          const ay1 = a.bottom != null ? a.bottom * inv : (ay0 + (a.height ?? 0) * inv);
          if (yCenter >= ay0 - 16 && yCenter <= ay1 + 16) {
            const ax0 = (a.left ?? a.x ?? 0) * inv;
            if (ax0 > w * 0.5) sR = Math.min(sR, ax0 - pad);
          }
        }
      } else if (state.sceneName === 'feed') {
        sR = Math.min(sR, w - 66);
      }
      return sR;
    },
    getSymSafeWidth(yCenter, defaultMargin = 18) {
      const w = state.width;
      const inv = 1 / (state.uiScale || 1);
      const cx = w * 0.5;
      let sL = defaultMargin;
      let sR = w - defaultMargin;
      const snap = state.snapshot;
      if (snap && snap.safeArea) {
        sL = Math.max(sL, (snap.safeArea.left ?? 0) * inv);
        sR = Math.min(sR, snap.safeArea.right != null ? snap.safeArea.right * inv : w);
      }
      if (snap && Array.isArray(snap.avoidAreas)) {
        for (const a of snap.avoidAreas) {
          const ay0 = (a.top ?? a.y ?? 0) * inv;
          const ay1 = a.bottom != null ? a.bottom * inv : (ay0 + (a.height ?? 0) * inv);
          if (yCenter >= ay0 - 12 && yCenter <= ay1 + 12) {
            const ax0 = (a.left ?? a.x ?? 0) * inv;
            const ax1 = a.right != null ? a.right * inv : (ax0 + (a.width ?? 0) * inv);
            if (ax0 > cx) sR = Math.min(sR, ax0 - 10);
            else if (ax1 < cx) sL = Math.max(sL, ax1 + 10);
          }
        }
      }
      return Math.max(160, 2 * Math.min(cx - sL, sR - cx));
    },
  };

  let cachedCanvasRect = null;
  function refreshCanvasRect() {
    try {
      cachedCanvasRect = canvas.getBoundingClientRect();
    } catch (_) {
      cachedCanvasRect = null;
    }
  }

  function resizeCanvas() {
    const rw = window.innerWidth;
    const rh = window.innerHeight;
    if (!(rw > 0 && rh > 0)) return;
    state.realW = rw;
    state.realH = rh;
    // Proportional responsive scaling: guarantees virtualW >= 390 and virtualH >= 720 on short mobile browsers,
    // and scales up cleanly on large Pro Max / tablet screens!
    const uiScale = Math.max(0.5, Math.min(rw / BASE_W, rh / BASE_H));
    state.uiScale = uiScale;
    state.width = rw / uiScale;
    state.height = rh / uiScale;
    state.dpr = Math.min(curMaxDpr, Math.max(1, window.devicePixelRatio || 1));
    canvas.width = Math.round(rw * state.dpr);
    canvas.height = Math.round(rh * state.dpr);
    refreshCanvasRect();
    const eff = state.dpr * uiScale;
    setCtxLogicalSize(ctx, state.width, state.height);
    ctx.setTransform(eff, 0, 0, eff, 0, 0);
    if (state.active && typeof state.active.layout === 'function') {
      state.active.layout(state.width, state.height, bridge);
    }
  }

  function pointFromEvent(ev, forceRefresh = false) {
    if (forceRefresh || !cachedCanvasRect || !(cachedCanvasRect.width > 0)) {
      refreshCanvasRect();
    }
    const rect = cachedCanvasRect || { left: 0, top: 0, width: state.realW || 1, height: state.realH || 1 };
    const rw = rect.width || state.realW || 1;
    const rh = rect.height || state.realH || 1;
    return {
      x: ((ev.clientX - rect.left) / rw) * state.width,
      y: ((ev.clientY - rect.top) / rh) * state.height,
      id: ev.pointerId ?? 0,
    };
  }

  function prepareCleanFrame() {
    setCtxLogicalSize(ctx, state.width, state.height);
    const eff = state.dpr * state.uiScale;
    ctx.setTransform(eff, 0, 0, eff, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'rgba(0,0,0,0)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.imageSmoothingEnabled = true;
    try { ctx.imageSmoothingQuality = 'high'; } catch (_) {}
  }

  const bootTs = performance.now();
  const FEED_READY_MAX_WAIT_MS = 180;

  function loadDetailModule() {
    if (state.detailMod) return Promise.resolve(state.detailMod);
    if (state.detailLoading) return state.detailLoading;
    state.detailLoading = loadDetail()
      .then((mod) => {
        state.detailMod = mod;
        return mod;
      })
      .catch((err) => {
        console.error('Detail scene load failed:', err);
        return null;
      })
      .finally(() => {
        state.detailLoading = null;
      });
    return state.detailLoading;
  }

  function scheduleDetailPreload() {
    if (state.detailPrefetchScheduled || state.detailMod || state.detailLoading) return;
    if (state.sceneName !== 'feed') return;
    state.detailPrefetchScheduled = true;
    setTimeout(() => {
      if (state.visible && state.sceneName === 'feed' && !state.detailMod && !state.detailLoading) {
        loadDetailModule();
      }
    }, 450);
  }

  function maybeReportReady() {
    if (state.readySent || !state.active) return;
    const isPlayable = !state.active.playable || state.active.playable();
    const feedDeadlineReached = state.sceneName === 'feed' && (performance.now() - bootTs >= FEED_READY_MAX_WAIT_MS);
    if (isPlayable || feedDeadlineReached) {
      state.readySent = true;
      try { readyFn(); } catch (_) {}
      if (state.sceneName === 'feed') {
        scheduleDetailPreload();
      }
    }
  }

  function deactivateScene(scene) {
    if (!scene) return;
    if (typeof scene.deactivate === 'function') scene.deactivate();
    else scene.cancel?.();
  }

  function pauseScene(scene) {
    if (!scene) return;
    if (typeof scene.pause === 'function') scene.pause();
    else scene.cancel?.();
  }

  function mount(scene) {
    const changed = state.active !== scene;
    if (changed) {
      deactivateScene(state.active);
      state.active = scene;
      state.lastTime = performance.now();
      scene?.activate?.();
    }
    resizeCanvas();
    if (state.visible && state.active) {
      prepareCleanFrame();
      state.active.draw?.(ctx, state.width, state.height, bridge);
      maybeReportReady();
    }
  }

  function syncScene() {
    if (!state.visible) return;
    if (state.sceneName === 'feed') {
      if (state.active && state.active !== state.feed) {
        deactivateScene(state.active);
        state.active = null;
      }
      if (!state.feed) state.feed = createFeed(progress, bridge);
      mount(state.feed);
      return;
    }
    if (state.detail) {
      mount(state.detail);
      return;
    }
    if (state.detailMod) {
      if (state.active && state.active !== state.detail) {
        deactivateScene(state.active);
        state.active = null;
      }
      state.detail = state.detailMod.createDetail(progress, bridge);
      mount(state.detail);
      return;
    }
    loadDetailModule().then((mod) => {
      if (!mod) return;
      if (state.visible && state.sceneName === 'detail') {
        if (state.active && state.active !== state.detail) {
          deactivateScene(state.active);
          state.active = null;
        }
        if (!state.detail) state.detail = mod.createDetail(progress, bridge);
        mount(state.detail);
      }
    });
  }

  function loop(now) {
    state.rafId = null;
    if (!state.visible) return;
    const rawMs = state.lastTime ? (now - state.lastTime) : 16;
    const dt = state.lastTime ? Math.min(0.05, Math.max(0.001, rawMs / 1000)) : 0.016;
    state.lastTime = now;

    if (adaptiveDpr && curMaxDpr > minDpr && (now - bootTs) > 900 && rawMs < 250) {
      if (rawMs > 30) {
        slowFrameStreak += 1;
        if (slowFrameStreak >= 12) {
          curMaxDpr = Math.max(minDpr, Number((curMaxDpr - 0.5).toFixed(2)));
          slowFrameStreak = 0;
          resizeCanvas();
        }
      } else if (slowFrameStreak > 0) {
        slowFrameStreak = Math.max(0, slowFrameStreak - 2);
      }
    }

    if (state.active) {
      state.active.update?.(dt, now / 1000);
      prepareCleanFrame();
      state.active.draw?.(ctx, state.width, state.height, bridge);
      maybeReportReady();
    }
    state.rafId = requestAnimationFrame(loop);
  }

  function startLoop() {
    if (state.rafId === null && state.visible) {
      state.lastTime = performance.now();
      state.rafId = requestAnimationFrame(loop);
    }
  }

  function stopLoop() {
    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  }

  function unlockAudioFromGesture() {
    progress.audio?.unlock?.();
    progress._audio?.unlock?.();
  }

  const activePointers = new Set();

  function releasePointer(ev, fallbackType = 'pointercancel') {
    const pid = ev?.pointerId ?? 0;
    if (!activePointers.has(pid) && activePointers.size === 0) return;
    activePointers.delete(pid);
    if (!state.visible || !state.active) return;
    const pt = ev && typeof ev.clientX === 'number'
      ? pointFromEvent(ev)
      : { x: state.width * 0.5, y: state.height * 0.5, id: pid };
    state.active.pointer?.(fallbackType, pt, ev);
  }

  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
    canvas.addEventListener(type, (ev) => {
      if (!state.visible || !state.active) return;
      const pid = ev.pointerId ?? 0;
      if (type === 'pointerdown') {
        activePointers.add(pid);
        unlockAudioFromGesture();
        if (canvas.setPointerCapture) {
          try { canvas.setPointerCapture(ev.pointerId); } catch (_) {}
        }
      } else if (type === 'pointerup' || type === 'pointercancel') {
        activePointers.delete(pid);
      }
      const pt = pointFromEvent(ev, false);
      state.active.pointer?.(type, pt, ev);
    }, { passive: false });
  }

  canvas.addEventListener('lostpointercapture', (ev) => {
    releasePointer(ev, 'pointerup');
  });
  window.addEventListener('pointerup', (ev) => {
    if (ev.target !== canvas) releasePointer(ev, 'pointerup');
  });
  window.addEventListener('pointercancel', (ev) => {
    if (ev.target !== canvas) releasePointer(ev, 'pointercancel');
  });
  window.addEventListener('blur', () => {
    if (activePointers.size > 0) {
      activePointers.clear();
      pauseScene(state.active);
    }
  });

  // Prevent browser double-tap zoom / scroll bounce inside games (and unlock iOS audio cleanly)
  canvas.addEventListener('touchstart', (e) => {
    unlockAudioFromGesture();
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  // Allow parent preview iframe to switch scene cleanly
  window.addEventListener('message', (ev) => {
    const data = ev.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'switch-scene' && (data.scene === 'feed' || data.scene === 'detail')) {
      state.sceneName = data.scene;
      syncScene();
      startLoop();
    } else if (data.type === 'restart-game') {
      state.active?.restart?.();
    }
  });

  window.addEventListener('resize', () => {
    if (hasRealDy && typeof window.dy.refreshSafeArea === 'function') {
      try { state.snapshot = window.dy.refreshSafeArea(); } catch (_) {}
    }
    resizeCanvas();
  });

  if (hasRealDy) {
    let sub = null;
    if (typeof window.dy.watchSafeArea === 'function') {
      sub = window.dy.watchSafeArea((next) => {
        state.snapshot = next;
        resizeCanvas();
      });
    }
    window.addEventListener('pagehide', (e) => {
      if (e && e.persisted) return;
      sub?.unsubscribe?.();
      state.feed?.destroy?.();
      state.detail?.destroy?.();
    });
    window.dy.onLifecycleChange((lc) => {
      const wasVisible = state.visible;
      state.visible = !!lc.visible;
      state.sceneName = lc.scene || 'feed';
      if (!state.visible) {
        pauseScene(state.active);
        stopLoop();
        return;
      }
      if (typeof window.dy.refreshSafeArea === 'function') {
        try { state.snapshot = window.dy.refreshSafeArea(); } catch (_) {}
      }
      const prevActive = state.active;
      syncScene();
      if (!wasVisible && state.active && state.active === prevActive) {
        state.active.resume?.();
      }
      startLoop();
    });
  } else {
    document.addEventListener('visibilitychange', () => {
      state.visible = !document.hidden;
      if (!state.visible) {
        pauseScene(state.active);
        stopLoop();
      } else {
        state.active?.resume?.();
        startLoop();
      }
    });
    syncScene();
    startLoop();
  }

  return { bridge, state, progress };
}
