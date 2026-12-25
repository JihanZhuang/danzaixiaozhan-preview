/**
 * Three.js r160 runtime wrapper compliant with Douyin Xiaozhan:
 * - WebGLRenderer exclusively owns #game canvas (never getContext('2d') on main canvas).
 * - Renders 2D HUD & buttons via an offscreen 2D canvas uploaded to a screen-space CanvasTexture overlay.
 * - Supports real window.dy Feed/Detail switching + standalone browser preview.
 */
import * as THREE from './vendor/three/build/three.module.js';
import { setCtxLogicalSize } from './canvas-ui.js';

export function bootThreeGame({ createFeed, loadDetail, defaultBrowserScene = 'detail' }) {
  if (typeof window !== 'undefined' && !window.dy) {
    try {
      if (window.parent && window.parent !== window && typeof window.parent.__attachDouyinContainer === 'function') {
        window.dy = window.parent.__attachDouyinContainer(window);
      }
    } catch (_) {}
  }
  const hasRealDy = typeof window !== 'undefined' && window.dy && typeof window.dy.onLifecycleChange === 'function';
  const canvas = document.getElementById('game');
  const urlParams = new URLSearchParams(window.location.search);
  const queryScene = urlParams.get('scene');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(1.5, Math.max(1, window.devicePixelRatio || 1)));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x120d24, 1);
  renderer.autoClear = false;

  // Offscreen 2D HUD canvas -> WebGL orthographic overlay (avoids h5.canvas-context-conflict & BC-05 positive near)
  const hudCanvas = document.createElement('canvas');
  const hudCtx = hudCanvas.getContext('2d');
  let hudTex = new THREE.CanvasTexture(hudCanvas);
  hudTex.colorSpace = THREE.SRGBColorSpace;
  hudTex.minFilter = THREE.LinearFilter;
  hudTex.magFilter = THREE.LinearFilter;
  hudTex.generateMipmaps = false;

  const hudScene = new THREE.Scene();
  const hudCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 5);
  hudCam.position.z = 1;
  const hudMat = new THREE.MeshBasicMaterial({ map: hudTex, transparent: true, depthTest: false, depthWrite: false });
  const hudQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), hudMat);
  hudScene.add(hudQuad);

  const BASE_W = 390;
  const BASE_H = 720;

  const state = {
    visible: true,
    sceneName: hasRealDy ? (queryScene === 'detail' ? 'detail' : 'feed') : (queryScene === 'feed' ? 'feed' : defaultBrowserScene),
    realW: window.innerWidth || 390,
    realH: window.innerHeight || 844,
    uiScale: 1,
    width: window.innerWidth || 390,
    height: window.innerHeight || 844,
    dpr: Math.min(1.5, Math.max(1, window.devicePixelRatio || 1)),
    snapshot: null,
    active: null,
    feed: null,
    detail: null,
    detailLoading: null,
    readySent: false,
    rafId: null,
    lastTime: 0,
    hudDirty: true,
    lastHudAt: 0,
  };

  const progress = { selectedEggy: 'yellow', squishes: 0, feedTaps: 0 };
  const readyFn = typeof dy !== 'undefined' && typeof dy.deferFeedReady === 'function'
    ? dy.deferFeedReady()
    : (hasRealDy && typeof window.dy.deferFeedReady === 'function' ? window.dy.deferFeedReady() : () => {});

  const bridge = {
    isDouyinHost: hasRealDy,
    isDetailActive() {
      return state.visible && state.sceneName === 'detail';
    },
    renderer,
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
        const right = sa.right != null ? sa.right * inv : (left + (sa.width != null ? sa.width * inv : (w - 24)));
        const rawBottom = sa.bottom != null ? sa.bottom * inv : (top + (sa.height != null ? sa.height * inv : (h - 90)));
        const bottom = state.sceneName === 'feed'
          ? Math.min(rawBottom, h - Math.max(92, h * 0.12))
          : Math.min(rawBottom, h - 10);
        return { left, top, right, bottom, width: right - left, height: bottom - top };
      }
      const padTop = state.sceneName === 'feed' ? Math.max(58, h * 0.078) : 12;
      const padBottom = state.sceneName === 'feed' ? Math.max(114, h * 0.148) : 14;
      return { left: 14, top: padTop, right: w - 14, bottom: h - padBottom, width: w - 28, height: h - padTop - padBottom };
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

  function resizeAll() {
    const rw = window.innerWidth;
    const rh = window.innerHeight;
    if (!(rw > 0 && rh > 0)) return;
    state.realW = rw;
    state.realH = rh;
    const uiScale = Math.max(0.5, Math.min(rw / BASE_W, rh / BASE_H));
    state.uiScale = uiScale;
    state.width = rw / uiScale;
    state.height = rh / uiScale;
    state.dpr = Math.min(1.5, Math.max(1, window.devicePixelRatio || 1));
    renderer.setPixelRatio(state.dpr);
    renderer.setSize(rw, rh, false);
    if (canvas && canvas.style) {
      try {
        canvas.style.width = `${rw}px`;
        canvas.style.height = `${rh}px`;
      } catch (_) {}
    }
    renderer.setViewport(0, 0, rw, rh);
    const nextW = Math.round(rw * state.dpr);
    const nextH = Math.round(rh * state.dpr);
    if (hudCanvas.width !== nextW || hudCanvas.height !== nextH) {
      hudCanvas.width = nextW;
      hudCanvas.height = nextH;
      hudTex.dispose();
      hudTex = new THREE.CanvasTexture(hudCanvas);
      hudTex.colorSpace = THREE.SRGBColorSpace;
      hudTex.minFilter = THREE.LinearFilter;
      hudTex.magFilter = THREE.LinearFilter;
      hudTex.generateMipmaps = false;
      hudMat.map = hudTex;
      hudMat.needsUpdate = true;
    }
    const eff = state.dpr * uiScale;
    setCtxLogicalSize(hudCtx, state.width, state.height);
    hudCtx.setTransform(eff, 0, 0, eff, 0, 0);
    state.hudDirty = true;
    state.active?.layout?.(state.width, state.height, bridge);
  }

  function pointFromEvent(ev) {
    const rect = canvas.getBoundingClientRect();
    const rw = rect.width || state.realW || 1;
    const rh = rect.height || state.realH || 1;
    const x = ((ev.clientX - rect.left) / rw) * state.width;
    const y = ((ev.clientY - rect.top) / rh) * state.height;
    return {
      x, y,
      ndcX: (x / state.width) * 2 - 1,
      ndcY: -(y / state.height) * 2 + 1,
      id: ev.pointerId ?? 0,
    };
  }

  function prepareCleanHud() {
    setCtxLogicalSize(hudCtx, state.width, state.height);
    hudCtx.setTransform(1, 0, 0, 1, 0, 0);
    hudCtx.globalAlpha = 1;
    hudCtx.globalCompositeOperation = 'source-over';
    hudCtx.shadowBlur = 0;
    hudCtx.shadowColor = 'rgba(0,0,0,0)';
    hudCtx.textAlign = 'left';
    hudCtx.textBaseline = 'alphabetic';
    hudCtx.clearRect(0, 0, hudCanvas.width, hudCanvas.height);
    const eff = state.dpr * state.uiScale;
    hudCtx.setTransform(eff, 0, 0, eff, 0, 0);
  }

  function mount(scene) {
    if (state.active !== scene) {
      state.active?.cancel?.();
      state.active = scene;
      state.lastTime = performance.now();
    }
    resizeAll();
    if (state.visible && state.active) {
      renderer.clear(true, true, true);
      state.active.render3D?.(renderer);
      prepareCleanHud();
      state.active.drawHUD?.(hudCtx, state.width, state.height, bridge);
      hudTex.needsUpdate = true;
      state.hudDirty = false;
      state.lastHudAt = performance.now();
      renderer.clearDepth();
      renderer.render(hudScene, hudCam);
      if (!state.readySent) {
        state.readySent = true;
        try { readyFn(); } catch (_) {}
      }
    }
  }

  function syncScene() {
    if (!state.visible) return;
    if (state.sceneName === 'feed') {
      if (!state.feed) state.feed = createFeed(progress, bridge);
      mount(state.feed);
      return;
    }
    if (state.detail) {
      mount(state.detail);
      return;
    }
    if (state.detailLoading) return;
    state.detailLoading = loadDetail()
      .then((mod) => {
        state.detail = mod.createDetail(progress, bridge);
        if (state.visible && state.sceneName === 'detail') mount(state.detail);
      })
      .catch((err) => console.error('Detail 3D load failed:', err))
      .finally(() => { state.detailLoading = null; });
  }

  function loop(now) {
    state.rafId = null;
    if (!state.visible) return;
    const dt = state.lastTime ? Math.min(0.05, Math.max(0.001, (now - state.lastTime) / 1000)) : 0.016;
    state.lastTime = now;
    if (state.active) {
      state.active.update?.(dt, now / 1000);
      renderer.clear(true, true, true);
      state.active.render3D?.(renderer);

      const hudInterval = state.active.fastHud ? 32 : 56;
      if (state.hudDirty || now - state.lastHudAt >= hudInterval) {
        prepareCleanHud();
        state.active.drawHUD?.(hudCtx, state.width, state.height, bridge);
        hudTex.needsUpdate = true;
        state.hudDirty = false;
        state.lastHudAt = now;
      }

      renderer.clearDepth();
      renderer.render(hudScene, hudCam);

      if (!state.readySent) {
        state.readySent = true;
        try { readyFn(); } catch (_) {}
      }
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
      : { x: state.width * 0.5, y: state.height * 0.5, ndcX: 0, ndcY: 0, id: pid };
    state.hudDirty = true;
    state.active.pointer?.(fallbackType, pt, ev);
  }

  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
    canvas.addEventListener(type, (ev) => {
      if (!state.visible || !state.active) return;
      const pid = ev.pointerId ?? 0;
      if (type === 'pointerdown') {
        activePointers.add(pid);
        unlockAudioFromGesture();
        state.hudDirty = true;
        if (canvas.setPointerCapture) {
          try { canvas.setPointerCapture(ev.pointerId); } catch (_) {}
        }
      } else if (type === 'pointerup' || type === 'pointercancel') {
        activePointers.delete(pid);
        state.hudDirty = true;
      }
      state.active.pointer?.(type, pointFromEvent(ev), ev);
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
      state.active?.cancel?.();
    }
  });
  canvas.addEventListener('touchstart', (e) => {
    unlockAudioFromGesture();
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  window.addEventListener('message', (ev) => {
    const data = ev.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'switch-scene' && (data.scene === 'feed' || data.scene === 'detail')) {
      state.sceneName = data.scene;
      syncScene();
      startLoop();
    } else if (data.type === 'restart-game') {
      state.hudDirty = true;
      state.active?.restart?.();
    }
  });

  window.addEventListener('resize', () => {
    if (hasRealDy && typeof window.dy.refreshSafeArea === 'function') {
      try { state.snapshot = window.dy.refreshSafeArea(); } catch (_) {}
    }
    resizeAll();
  });

  if (hasRealDy) {
    let sub = null;
    if (typeof window.dy.watchSafeArea === 'function') {
      sub = window.dy.watchSafeArea((next) => { state.snapshot = next; resizeAll(); });
    }
    window.addEventListener('pagehide', (e) => { if (e && e.persisted) return; sub?.unsubscribe?.(); });
    window.dy.onLifecycleChange((lc) => {
      state.visible = !!lc.visible;
      state.sceneName = lc.scene || 'feed';
      if (!state.visible) { state.active?.cancel?.(); stopLoop(); return; }
      if (typeof window.dy.refreshSafeArea === 'function') {
        try { state.snapshot = window.dy.refreshSafeArea(); } catch (_) {}
      }
      syncScene();
      startLoop();
    });
  } else {
    document.addEventListener('visibilitychange', () => {
      state.visible = !document.hidden;
      if (!state.visible) { state.active?.cancel?.(); stopLoop(); } else startLoop();
    });
    syncScene();
    startLoop();
  }

  return { bridge, state, progress };
}
