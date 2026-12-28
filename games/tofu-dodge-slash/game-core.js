/**
 * 《严苛躲避 · 刀下留腐》 (Inspired by viral Bilibili hit 《严苛的躲避几乎要了我的命》 / 斩击豆腐!)
 * You are a pure white 3D jiggly block of silken Tofu sliding straight down a long Japanese hinoki
 * kitchen cutting board toward a stoic dual-knife Master Chef!
 * - 1-Finger silky left/right slide control (relative drag + tap/keyboard support)
 * - 5-Act escalating laser slash patterns matching every iconic scene:
 *     Act 1: Single vertical & diagonal slashes
 *     Act 2: Dual-knife X-Cross & V-Slashes
 *     Act 3: Iconic 3D White 3x3 Wireframe Tofu-Dicing Laser Grid rushing down the board!
 *     Act 4: Twin Blinding White Vertical Laser Pillars + rapid alternating sweeps
 *     Act 5: FINAL CLIMAX — Background kitchen fractures into dark void while 4-6 intersecting
 *            red-white laser blades lock across the board leaving ONE tiny tofu-sized safe gap!
 * - Countertop sake bottles & ceramic bowls physically split in half when hit by chef beams!
 * - Razor-thin Millimeter Graze (`极限擦刀!`) sparks & metallic ting!
 * - Hilarious Victory Skit: Chef's eyes bulge in horror -> Tofu leaps & headbutts him between the eyes
 *   raising a giant cartoon red bump -> Tofu lands proudly on top of his white chef hat!
 */
import { roundRectPath, fillFittedText, createJuice } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';
import { drawRefreshIcon } from '../../shared/onetap-icons.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const ACT_TITLES = [
  '一刀试探',
  '双刀交叉斩',
  '切丁激光网',
  '双刃竖劈',
  '严苛绝杀阵!',
];

export function createTofuDodgeCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio(
    ['katana_telegraph', 'katana_cleave', 'tofu_graze', 'tofu_dice', 'chef_bonk', 'base:click', 'base:firework', 'base:win'],
    './assets/'
  );
  const juice = createJuice();

  // Dedicated pumping 132-BPM DJ BGM loop (offline MP3, zero oscillators!)
  let bgmEl = null;
  let bgmStarted = false;
  if (typeof Audio !== 'undefined' && !isFeed) {
    bgmEl = new Audio('./assets/tofu_bgm.mp3');
    bgmEl.loop = true;
    bgmEl.volume = 0.42;
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!bgmEl) return;
        if (document.hidden) bgmEl.pause();
        else if (bgmStarted && !audio.isMuted() && phase === 'play') {
          bgmEl.play().catch(() => {});
        }
      });
    }
  }

  function syncBgm(shouldPlay) {
    if (!bgmEl || isFeed) return;
    if (shouldPlay && !audio.isMuted()) {
      bgmStarted = true;
      if (bgmEl.paused) bgmEl.play().catch(() => {});
    } else {
      bgmEl.pause();
    }
  }

  const kitchenImg = typeof Image !== 'undefined' ? new Image() : null;
  const chefStoicImg = typeof Image !== 'undefined' ? new Image() : null;
  const chefShockImg = typeof Image !== 'undefined' ? new Image() : null;
  if (kitchenImg) kitchenImg.src = './assets/kitchen_bg.jpg';
  if (chefStoicImg) chefStoicImg.src = './assets/chef_stoic.png';
  if (chefShockImg) chefShockImg.src = './assets/chef_shocked.png';

  // Core run state
  const RUN_DURATION = 28.0; // 28s intense 5-act boss gauntlet!
  const TOFU_V = isFeed ? 0.42 : 0.78;
  let t = 0;
  let phase = 'play'; // 'play' | 'sliced' | 'victory'
  let phaseT = 0;
  let endlessMode = false;
  let runTime = 0;
  let progress = 0; // 0.0 (far end of counter) -> 1.0 (right under Chef's nose!)
  let bestPct = 0;

  // Player Tofu physics in normalized board lane `u ∈ [-0.82, +0.82]`
  let tofuU = 0;
  let tofuTargetU = 0;
  let tofuVx = 0;
  let jiggle = 0;
  let jiggleVel = 0;
  let grazeCount = 0;
  let dodgeCount = 0;
  let grazeFlash = 0;
  let grazeBannerT = 0;
  let hitStop = 0;
  let flashAlpha = 0;
  let lastSafeU = 0;

  // Chef animated twin-knife arms (`0 = resting`, `1 = raised high`, `-1 = slashed down`)
  let leftArm = 0;
  let rightArm = 0;
  let chefRecoil = 0;
  let victoryPhase = 0; // 0: shock (0..0.65s), 1: leap+bonk (0.65..1.30s), 2: tofu crown (1.30s+)
  let bonkTriggered = false;

  // Active attacks
  const beams = [];      // { topU, hitU, halfW, state:'tele'|'fire'|'fade', age, teleDur, fireDur, checked, grazed, color }
  const grids = [];      // { laneU, halfW, v, speed, checked, grazed }  (3x3 glowing white wireframe tofu-dicing cube!)
  const props = [];      // Countertop sake bottles & bowls that physically split in half when beams cross them!
  const tofuChunks = []; // Sliced white 3D tofu cubes scattering when defeated
  const sparks = [];
  const trails = [];     // Subtle glistening wet water trail behind Tofu on wooden board
  const kitchenCracks = [];

  let nextWaveT = 0.85;
  let waveIdx = 0;
  let actIndex = 0;
  let actBannerT = 0;

  // Pre-seed dramatic diagonal fracture lines for Act 5 kitchen collapse (`climax_4.jpg`!)
  for (let i = 0; i < 8; i++) {
    kitchenCracks.push({
      x0: (i % 2 === 0 ? -0.1 : 1.1),
      y0: 0.05 + i * 0.11,
      x1: (i % 2 === 0 ? 0.55 : 0.45) + (Math.random() - 0.5) * 0.25,
      y1: 0.28 + i * 0.07,
    });
  }

  function seedProps() {
    props.length = 0;
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      props.push({
        side,
        kind: (i % 3 === 0) ? 'bottle' : 'bowl',
        v: (i / 10),
        sliced: false,
        splitT: 0,
        splitDir: side * (0.8 + Math.random() * 0.6),
      });
    }
  }

  function startRun(isEndless = false) {
    endlessMode = isEndless;
    phase = 'play';
    phaseT = 0;
    runTime = 0;
    progress = 0;
    tofuU = 0;
    tofuTargetU = 0;
    tofuVx = 0;
    jiggle = 0;
    jiggleVel = 0;
    grazeCount = 0;
    dodgeCount = 0;
    grazeFlash = 0;
    grazeBannerT = 0;
    hitStop = 0;
    flashAlpha = 0;
    lastSafeU = 0;
    leftArm = 0;
    rightArm = 0;
    chefRecoil = 0;
    victoryPhase = 0;
    bonkTriggered = false;
    beams.length = 0;
    grids.length = 0;
    tofuChunks.length = 0;
    sparks.length = 0;
    trails.length = 0;
    nextWaveT = isFeed ? 0.55 : 1.15;
    waveIdx = 0;
    actIndex = 0;
    actBannerT = isFeed ? 0 : 1.35;
    seedProps();
    if (!isFeed) syncBgm(true);
  }

  function addBeam(topU, hitU, halfW, teleDur, delay = 0, isPillar = false) {
    beams.push({
      topU,
      hitU,
      halfW,
      state: 'tele',
      age: -delay,
      teleDur,
      fireDur: 0.17,
      fadeDur: 0.28,
      checked: false,
      grazed: false,
      isPillar,
      telePlayed: false,
      firePlayed: false,
    });
  }

  function pickReachableSafeU(minShift = 0.24, maxShift = 0.92) {
    // Always pick a guaranteed reachable safe slot within fair finger-slide distance!
    const candidates = [-0.66, -0.36, 0.0, 0.36, 0.66];
    const valid = candidates.filter((u) => {
      const d = Math.abs(u - lastSafeU);
      return d >= minShift && d <= maxShift;
    });
    const chosen = valid.length ? valid[Math.floor(Math.random() * valid.length)] : (lastSafeU > 0 ? -0.45 : 0.45);
    lastSafeU = chosen;
    return chosen;
  }

  function spawnWave() {
    waveIdx++;
    const effProg = endlessMode ? Math.min(1.0, 0.65 + runTime * 0.015) : progress;
    const speedScale = endlessMode ? Math.max(0.68, 0.92 - runTime * 0.008) : 1.0;

    let newAct = 0;
    if (effProg >= 0.74) newAct = 4;
    else if (effProg >= 0.56) newAct = 3;
    else if (effProg >= 0.40) newAct = 2;
    else if (effProg >= 0.20) newAct = 1;
    if (newAct > actIndex && !isFeed) {
      actIndex = newAct;
      actBannerT = 1.35;
    }

    if (isFeed) {
      // Dramatic photogenic laser showcase in Feed (diagonal slashes + 3x3 wireframe grid + multi-beam cage!)
      const safeU = pickReachableSafeU(0.34, 0.95);
      const tele = 0.64;
      if (waveIdx % 3 === 2) {
        const laneU = safeU > 0 ? -0.34 : 0.34;
        grids.push({ laneU, halfW: 0.30, v: 0.05, speed: 0.68, checked: false, grazed: false });
        leftArm = 1.0; rightArm = 1.0;
        nextWaveT = 1.25;
        return;
      }
      if (waveIdx % 3 === 0) {
        for (const u of [-0.74, -0.30, 0.16, 0.66]) {
          if (Math.abs(u - safeU) > 0.24) addBeam(-u * 0.85, u, 0.072, tele, 0, false);
        }
      } else {
        const target = safeU > 0 ? -0.30 : 0.30;
        addBeam(target - 0.65, target, 0.085, tele, 0, false);
        addBeam(target + 0.65, target, 0.085, tele, 0.05, false);
      }
      nextWaveT = 1.18;
      return;
    }

    if (newAct === 0) {
      // ACT 1: Clean single diagonal & vertical slashes (frame_01..05)
      const aimU = clamp(tofuU + (Math.random() - 0.5) * 0.35, -0.68, 0.68);
      const tilt = (waveIdx % 2 === 0 ? 1 : -1) * (0.45 + Math.random() * 0.45);
      const firstTele = waveIdx === 1 ? 0.88 : 0.76;
      addBeam(aimU + tilt, aimU, 0.082, firstTele * speedScale, 0, false);
      lastSafeU = aimU > 0 ? -0.52 : 0.52;
      nextWaveT = 1.08 * speedScale;
    } else if (newAct === 1) {
      // ACT 2: Dual-knife X-Cross & V-Slashes (frame_06..09)
      const safeU = pickReachableSafeU(0.30, 0.95);
      const tele = 0.72 * speedScale;
      if (Math.abs(safeU) > 0.35) {
        // Big X slash covering opposite half + center!
        const crossU = -Math.sign(safeU) * 0.16;
        addBeam(crossU - 0.65, crossU, 0.085, tele, 0, false);
        addBeam(crossU + 0.65, crossU, 0.085, tele, 0.04, false);
        addBeam(-Math.sign(safeU) * 0.66, -Math.sign(safeU) * 0.62, 0.08, tele, 0.08, false);
      } else {
        // V-pincer flanking center safe pocket!
        addBeam(-0.15, -0.52, 0.085, tele, 0, false);
        addBeam(0.15, 0.52, 0.085, tele, 0, false);
      }
      nextWaveT = 1.12 * speedScale;
    } else if (newAct === 2) {
      // ACT 3: Iconic 3D White 3x3 Tofu-Dicing Laser Grid (climax_1.jpg) + follow-up slash!
      if (waveIdx % 2 === 0) {
        const laneU = clamp(tofuU * 0.75, -0.42, 0.42);
        grids.push({ laneU, halfW: 0.31, v: 0.04, speed: 0.74 / speedScale, checked: false, grazed: false });
        lastSafeU = laneU >= 0 ? -0.64 : 0.64;
        audio.play('katana_telegraph', 0.80, 0.92);
        leftArm = 1.0; rightArm = 1.0;
        nextWaveT = 1.32 * speedScale;
      } else {
        const safeU = pickReachableSafeU(0.32, 0.95);
        const tele = 0.70 * speedScale;
        for (const u of [-0.66, -0.22, 0.22, 0.66]) {
          if (Math.abs(u - safeU) >= 0.32) {
            addBeam(u + (u < safeU ? -0.45 : 0.45), u, 0.08, tele, 0, false);
          }
        }
        nextWaveT = 1.08 * speedScale;
      }
    } else if (newAct === 3) {
      // ACT 4: Twin Blinding White Vertical Laser Pillars (frame_13..14) + Alternating Sweeps!
      const safeU = pickReachableSafeU(0.32, 1.02);
      const tele = 0.68 * speedScale;
      if (waveIdx % 2 === 0) {
        // Twin vertical blinding pillars pinching right beside safeU!
        const leftPillar = safeU - 0.36;
        const rightPillar = safeU + 0.36;
        if (leftPillar > -0.95) addBeam(leftPillar, leftPillar, 0.095, tele, 0, true);
        if (rightPillar < 0.95) addBeam(rightPillar, rightPillar, 0.095, tele, 0, true);
        // Block far opposite wing too
        if (safeU > 0.2) addBeam(-0.70, -0.70, 0.095, tele, 0.06, true);
        if (safeU < -0.2) addBeam(0.70, 0.70, 0.095, tele, 0.06, true);
      } else {
        // Fast left-right rhythmic double tap!
        const s1 = tofuU >= 0 ? 0.38 : -0.38;
        addBeam(s1 + 0.4, s1, 0.088, tele * 0.92, 0, false);
        addBeam(-s1 - 0.4, -s1, 0.088, tele * 0.92, 0.24 * speedScale, false);
      }
      nextWaveT = 1.06 * speedScale;
    } else {
      // ACT 5: 《严苛的躲避 · 乱刃绝杀阵!!》 (climax_2.jpg — 4 to 6 blazing intersecting diagonal lasers!)
      const safeU = pickReachableSafeU(0.28, 0.95);
      const tele = 0.76 * speedScale;
      // Place 5 blazing diagonal beams crisscrossing everywhere EXCEPT a guaranteed safe corridor around `safeU`!
      const slots = [-0.82, -0.52, -0.22, 0.08, 0.38, 0.68, 0.88];
      let added = 0;
      for (const su of slots) {
        if (Math.abs(su - safeU) >= 0.29) {
          const crossTop = clamp(-su * 0.85 + (Math.random() - 0.5) * 0.55, -1.2, 1.2);
          addBeam(crossTop, su, 0.072, tele, (added % 2) * 0.04, false);
          added++;
          if (added >= 5) break;
        }
      }
      // Guarantee two tight framing lasers right beside safeU for that iconic 2mm "严苛躲避" look!
      if (safeU - 0.30 > -0.96) addBeam(safeU + 0.55, safeU - 0.30, 0.068, tele, 0.02, false);
      if (safeU + 0.30 < 0.96) addBeam(safeU - 0.55, safeU + 0.30, 0.068, tele, 0.02, false);
      nextWaveT = 1.14 * speedScale;
    }
  }

  function sliceNearbyProps(hitU) {
    for (const p of props) {
      if (p.sliced) continue;
      if ((p.side < 0 && hitU < -0.15) || (p.side > 0 && hitU > 0.15)) {
        if (p.v > 0.18 && p.v < 0.88 && Math.random() < 0.45) {
          p.sliced = true;
          p.splitT = 0;
        }
      }
    }
  }

  function triggerTofuDefeat(layout, byGrid = false) {
    if (phase !== 'play') return;
    phase = 'sliced';
    phaseT = 0;
    hitStop = 0.085;
    flashAlpha = 0.75;
    syncBgm(false);
    audio.play('tofu_dice', 0.96, 1.0);
    juice.punch(14, 1, 0, 0.04);

    const pct = Math.round(progress * 100);
    if (pct > bestPct) bestPct = pct;

    const tx = layout ? layout.tofuX : 195;
    const ty = layout ? layout.tofuY : 520;
    const count = byGrid ? 27 : 14;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 240;
      tofuChunks.push({
        x: tx + (Math.random() - 0.5) * 34,
        y: ty + (Math.random() - 0.5) * 34,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 140,
        sz: byGrid ? (9 + Math.random() * 5) : (14 + Math.random() * 14),
        rot: Math.random() * 6,
        vrot: (Math.random() - 0.5) * 14,
      });
    }
    juice.burst(tx, ty, 32, ['#FFFFFF', '#FEF9C3', '#FB7185'], 240, 4.2);
  }

  function triggerVictory() {
    phase = 'victory';
    phaseT = 0;
    victoryPhase = 0;
    bonkTriggered = false;
    beams.length = 0;
    grids.length = 0;
    bestPct = 100;
    syncBgm(false);
    audio.play('base:win', 0.84, 1.08);
    juice.punch(8, 0, 1, 0);
  }

  function moveByDelta(du) {
    if (phase !== 'play') return;
    tofuTargetU = clamp(tofuTargetU + du, -0.82, 0.82);
  }

  function setTargetLane(u) {
    if (phase !== 'play') return;
    tofuTargetU = clamp(u, -0.82, 0.82);
  }

  function triggerTap(pt, layout) {
    audio.unlock();
    if (phase === 'play' && !isFeed) {
      syncBgm(true);
      return false;
    }
    if ((phase === 'sliced' && phaseT >= 0.42) || (phase === 'victory' && phaseT >= 1.55)) {
      audio.play('base:click', 0.62, 1.12);
      // In victory screen, tapping right pill launches Endless Hell Mode!
      if (phase === 'victory' && pt && layout && layout.endlessBtn) {
        const b = layout.endlessBtn;
        if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
          startRun(true);
          return true;
        }
      }
      startRun(endlessMode);
      return true;
    }
    return false;
  }

  function update(dt, layout) {
    const step = Math.min(dt, 0.05);
    t += step;
    juice.update(step);

    if (hitStop > 0) {
      hitStop -= step;
      return;
    }
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - step * 3.4);
    if (grazeFlash > 0) grazeFlash = Math.max(0, grazeFlash - step * 3.2);
    if (grazeBannerT > 0) grazeBannerT = Math.max(0, grazeBannerT - step);
    if (actBannerT > 0) actBannerT = Math.max(0, actBannerT - step);
    if (chefRecoil > 0) chefRecoil = Math.max(0, chefRecoil - step * 4.5);

    // Smooth return of Chef's twin arms
    leftArm += (0 - leftArm) * Math.min(1, step * 5.2);
    rightArm += (0 - rightArm) * Math.min(1, step * 5.2);

    // Tofu gelatinous spring jiggle physics (`duang-duang`)!
    const jAcc = -85 * jiggle - 7.5 * jiggleVel;
    jiggleVel += jAcc * step;
    jiggle += jiggleVel * step;

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= step;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      s.x += s.vx * step; s.y += s.vy * step; s.vy += 320 * step;
    }
    for (let i = trails.length - 1; i >= 0; i--) {
      trails[i].life -= step * 2.2;
      trails[i].v += step * 0.45;
      if (trails[i].life <= 0) trails.splice(i, 1);
    }
    for (const c of tofuChunks) {
      c.vy += 860 * step;
      c.x += c.vx * step;
      c.y += c.vy * step;
      c.rot += c.vrot * step;
      const floorY = layout ? layout.h - 40 : 680;
      if (c.y > floorY) { c.y = floorY; c.vy *= -0.35; c.vx *= 0.82; }
    }

    if (phase === 'play') {
      phaseT += step;
      runTime += step;

      if (!endlessMode && !isFeed) {
        progress = clamp(runTime / RUN_DURATION, 0, 1);
        if (progress >= 1.0 && beams.every((b) => b.state !== 'tele') && grids.length === 0) {
          triggerVictory();
          return;
        }
      } else if (isFeed) {
        progress = 0.25 + (Math.sin(t * 0.25) * 0.5 + 0.5) * 0.55;
        // Auto-pilot tofu smoothly dodging into safeU during Feed preview!
        tofuTargetU = clamp(lastSafeU, -0.78, 0.78);
      } else {
        progress = 0.82 + Math.sin(runTime * 0.4) * 0.08;
      }

      // Ultra-snappy responsive horizontal tracking!
      const prevU = tofuU;
      const followRate = isFeed ? 8.5 : 24.0;
      tofuU += (tofuTargetU - tofuU) * Math.min(1, step * followRate);
      const newVx = (tofuU - prevU) / Math.max(0.001, step);
      jiggleVel += clamp((newVx - tofuVx) * 0.45, -18, 18);
      tofuVx = newVx;

      if (Math.random() < 0.45) {
        trails.push({ u: tofuU, v: TOFU_V, life: 0.7 });
      }

      // Scroll countertop sake bottles & ceramic bowls smoothly past!
      for (const p of props) {
        p.v += step * (0.28 + progress * 0.14);
        if (p.sliced) p.splitT += step;
        if (p.v > 1.15) {
          p.v = -0.05;
          p.sliced = false;
          p.splitT = 0;
        }
      }

      // Wave director spawns upcoming telegraphed laser attacks!
      if (progress < 0.96 || endlessMode || isFeed) {
        nextWaveT -= step;
        if (nextWaveT <= 0) spawnWave();
      }

      const TOFU_CORE_HW = 0.105; // Generous inner lethal core (visual tofu ~0.155 -> heroic 2mm grazes!)
      const tx = layout ? layout.tofuX : 195;
      const ty = layout ? layout.tofuY : 520;

      // Update laser beams
      for (let i = beams.length - 1; i >= 0; i--) {
        const b = beams[i];
        b.age += step;
        if (b.age < 0) continue;

        if (b.state === 'tele') {
          if (!b.telePlayed) {
            b.telePlayed = true;
            if (!isFeed) audio.play('katana_telegraph', 0.48, 1.0 + actIndex * 0.08);
            if (b.topU < 0) leftArm = 1.0;
            else rightArm = 1.0;
          }
          if (b.age >= b.teleDur) {
            b.state = 'fire';
            b.age = 0;
            if (!b.firePlayed) {
              b.firePlayed = true;
              if (!isFeed) audio.play('katana_cleave', 0.78, 0.96 + Math.random() * 0.18);
              juice.punch(b.isPillar ? 6.5 : 4.2, 0, 1, 0);
              if (b.topU < 0) leftArm = -1.0;
              else rightArm = -1.0;
              chefRecoil = 0.6;
              sliceNearbyProps(b.hitU);
            }
          }
        } else if (b.state === 'fire') {
          if (!b.checked) {
            b.checked = true;
            const dist = Math.abs(tofuU - b.hitU);
            if (!isFeed && dist < (b.halfW + TOFU_CORE_HW)) {
              triggerTofuDefeat(layout, false);
              return;
            }
            dodgeCount++;
            // MILLIMETER GRAZE CHECK (`极限擦刀!!`)
            if (!isFeed && dist < (b.halfW + TOFU_CORE_HW + 0.155)) {
              b.grazed = true;
              grazeCount++;
              grazeFlash = 1.0;
              grazeBannerT = 0.78;
              audio.play('tofu_graze', 0.82, 1.0 + Math.min(0.6, grazeCount * 0.05));
              for (let k = 0; k < 14; k++) {
                const a = Math.random() * Math.PI * 2;
                sparks.push({ x: tx, y: ty, vx: Math.cos(a) * (120 + Math.random() * 180), vy: Math.sin(a) * 160 - 80, r: 2.2 + Math.random() * 2.5, life: 0.45 });
              }
            }
          }
          if (b.age >= b.fireDur) {
            b.state = 'fade';
            b.age = 0;
          }
        } else {
          if (b.age >= b.fadeDur) beams.splice(i, 1);
        }
      }

      // Update rushing 3D 3x3 Tofu-Dicing Wireframe Laser Grids!
      for (let i = grids.length - 1; i >= 0; i--) {
        const g = grids[i];
        g.v += g.speed * step;
        if (!g.checked && g.v >= (TOFU_V - 0.04) && g.v <= (TOFU_V + 0.06)) {
          const dist = Math.abs(tofuU - g.laneU);
          if (!isFeed && dist < (g.halfW + TOFU_CORE_HW * 0.85)) {
            g.checked = true;
            triggerTofuDefeat(layout, true);
            return;
          }
          if (!g.grazed && !isFeed && dist < (g.halfW + TOFU_CORE_HW + 0.14)) {
            g.grazed = true;
            grazeCount++;
            grazeFlash = 1.0;
            grazeBannerT = 0.78;
            audio.play('tofu_graze', 0.85, 1.15);
          }
        }
        if (g.v >= 1.12) {
          dodgeCount++;
          grids.splice(i, 1);
        }
      }
    } else if (phase === 'sliced') {
      phaseT += step;
    } else if (phase === 'victory') {
      phaseT += step;
      if (phaseT < 0.65) {
        victoryPhase = 0; // Shocked Chef O_O!
      } else if (phaseT < 1.32) {
        victoryPhase = 1; // Tofu leaps & HEADBUTTS Chef!
        if (phaseT >= 0.92 && !bonkTriggered) {
          bonkTriggered = true;
          hitStop = 0.08;
          flashAlpha = 0.85;
          chefRecoil = 1.0;
          audio.play('chef_bonk', 0.96, 1.0);
          setTimeout(() => audio.play('base:firework', 0.86, 1.04), 240);
          juice.punch(16, 0, 1, 0.04);
          if (layout) juice.burst(layout.w * 0.5, layout.chefHeadY, 44, ['#FFFFFF', '#FEF08A', '#FB7185', '#38BDF8'], 280, 5);
        }
      } else {
        victoryPhase = 2; // Victorious Tofu crowned squarely on Chef's hat!
      }
    }
  }

  function boardCoord(u, v, boardTopY, boardBotY, topHW, botHW, cx) {
    const y = boardTopY + (boardBotY - boardTopY) * v;
    const hw = topHW + (botHW - topHW) * v;
    return { x: cx + u * hw, y, hw };
  }

  function drawKitchenBackdrop(ctx, w, h) {
    // Zoom camera gently forward as Tofu approaches the Chef!
    const camZoom = 1.02 + progress * 0.36;
    const collapseAmt = phase === 'victory' ? 1.0 : clamp((progress - 0.72) / 0.25, 0, 1);

    ctx.fillStyle = '#07090F';
    ctx.fillRect(0, 0, w, h);

    if (kitchenImg && kitchenImg.complete && kitchenImg.naturalWidth > 0) {
      const s = Math.max(w / kitchenImg.naturalWidth, h / kitchenImg.naturalHeight) * camZoom;
      const dw = kitchenImg.naturalWidth * s;
      const dh = kitchenImg.naturalHeight * s;
      ctx.save();
      ctx.globalAlpha = 1 - collapseAmt * 0.52;
      if (collapseAmt > 0.05) {
        // Tilting collapsing fractured kitchen background just like climax_4.jpg!!
        ctx.translate(w * 0.5, h * 0.42);
        ctx.rotate(Math.sin(t * 0.9) * 0.04 * collapseAmt + collapseAmt * 0.07);
        ctx.drawImage(kitchenImg, -dw * 0.5, -dh * 0.42, dw, dh);
      } else {
        ctx.drawImage(kitchenImg, (w - dw) * 0.5, (h - dh) * 0.42, dw, dh);
      }
      ctx.restore();
    }

    // Dramatic diagonal dark-void slash fractures tearing through kitchen walls in Act 5!
    if (collapseAmt > 0.05) {
      ctx.save();
      for (let i = 0; i < kitchenCracks.length; i++) {
        const c = kitchenCracks[i];
        ctx.strokeStyle = `rgba(0, 0, 0, ${(collapseAmt * 0.85).toFixed(3)})`;
        ctx.lineWidth = 10 * collapseAmt;
        ctx.beginPath();
        ctx.moveTo(c.x0 * w, c.y0 * h);
        ctx.lineTo(c.x1 * w, c.y1 * h);
        ctx.stroke();
        ctx.strokeStyle = `rgba(254, 240, 138, ${(collapseAmt * 0.55).toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawMasterChef(ctx, w, h, boardTopY) {
    const cx = w * 0.5;
    // Chef towers steadily larger as Tofu approaches (`0.56x -> 0.92x`), capped cleanly at `0.78x` in victory so Tofu crown has generous headroom!
    const scale = phase === 'victory' ? 0.78 : (0.56 + progress * 0.36);
    const chefImg = phase === 'victory' ? chefShockImg : chefStoicImg;
    const cw = Math.min(w * 0.86, 245 * scale);
    const ch = chefImg && chefImg.naturalWidth ? cw * (chefImg.naturalHeight / chefImg.naturalWidth) : cw * 1.25;
    const slumpY = phase === 'victory'
      ? (victoryPhase === 2 ? 78 : 42)
      : (chefRecoil * -9);
    const chefX = cx;
    const chefY = boardTopY + 18 + slumpY; // Waist tucked cleanly right behind cutting board!
    const chefHeadY = chefY - ch * 0.82;   // Right on forehead between eyebrows!
    const chefHatTopY = chefY - ch * 0.96; // Exact top surface of Chef's white sushi hat!

    if (chefImg && chefImg.complete && chefImg.naturalWidth > 0) {
      ctx.save();
      ctx.translate(chefX, chefY);
      if (phase === 'victory' && victoryPhase === 1 && bonkTriggered) {
        ctx.rotate(Math.sin(t * 48) * 0.08);
      }
      ctx.drawImage(chefImg, -cw * 0.5, -ch, cw, ch);
      ctx.restore();
    }

    // Animated Twin Gleaming Japanese Sashimi Knives (`柳刃包丁`) gripped firmly in Chef's hands!
    if (phase !== 'victory' || victoryPhase === 0) {
      const drawKnife = (side, armVal) => {
        const kx = cx + side * cw * 0.365;
        const ky = chefY - ch * 0.13 - armVal * 26;
        const ang = side * (0.24 - armVal * 0.58);
        ctx.save();
        ctx.translate(kx, ky);
        ctx.rotate(ang);
        // Wooden magnolia handle (`朴木柄`)
        const hg = ctx.createLinearGradient(-6 * scale, 0, 6 * scale, 0);
        hg.addColorStop(0, '#78350F'); hg.addColorStop(0.5, '#B45309'); hg.addColorStop(1, '#451A03');
        ctx.fillStyle = hg;
        roundRectPath(ctx, -5.5 * scale, -2, 11 * scale, 26 * scale, 3); ctx.fill();
        // Forged steel bolster collar
        ctx.fillStyle = '#CBD5E1';
        ctx.fillRect(-6 * scale, -4 * scale, 12 * scale, 5 * scale);
        // Gleaming steel sashimi blade
        const bg = ctx.createLinearGradient(-8 * scale, -78 * scale, 8 * scale, 0);
        bg.addColorStop(0, '#FFFFFF'); bg.addColorStop(0.55, '#E2E8F0'); bg.addColorStop(1, '#64748B');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(-6 * scale, -3 * scale);
        ctx.lineTo(-7.5 * scale, -66 * scale);
        ctx.quadraticCurveTo(0, -84 * scale, 6.5 * scale, -56 * scale);
        ctx.lineTo(5 * scale, -3 * scale);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.4; ctx.stroke();

        // Warm skin-toned chef fist gripping squarely around the knife handle!
        const fistG = ctx.createRadialGradient(-2 * scale, 8 * scale, 2, 0, 10 * scale, 13 * scale);
        fistG.addColorStop(0, '#F1C19E'); fistG.addColorStop(0.65, '#D9966E'); fistG.addColorStop(1, '#9A5A3A');
        ctx.fillStyle = fistG;
        ctx.strokeStyle = 'rgba(120, 53, 15, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(0, 10 * scale, 10 * scale, 9.5 * scale, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Curled finger ridges
        for (let f = -1; f <= 1; f++) {
          ctx.beginPath();
          ctx.ellipse(side * -2 * scale, (10 + f * 4.2) * scale, 5.5 * scale, 2.3 * scale, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      };
      drawKnife(-1, leftArm);
      drawKnife(1, rightArm);
    }

    // HILARIOUS GIANT SPIRALING RED CARTOON BUMP (`大红包`) ON FOREHEAD + DIZZY STARS!!
    if (phase === 'victory' && bonkTriggered) {
      const bumpPop = clamp((phaseT - 0.92) / 0.22, 0, 1);
      const bx = cx;
      const by = chefHeadY + 2 * scale;
      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(bumpPop, bumpPop);
      const bg = ctx.createRadialGradient(-5 * scale, -9 * scale, 2, 0, 0, 22 * scale);
      bg.addColorStop(0, '#FCA5A5'); bg.addColorStop(0.45, '#EF4444'); bg.addColorStop(1, '#991B1B');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.ellipse(0, 4 * scale, 16 * scale, 12 * scale, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -5 * scale, 12 * scale, 9 * scale, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -12 * scale, 7.5 * scale, 5.5 * scale, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.beginPath(); ctx.ellipse(-4 * scale, -13 * scale, 2.6 * scale, 1.7 * scale, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Orbiting golden dizzy sparkles around Chef's hat!
      for (let i = 0; i < 5; i++) {
        const a = t * 4.4 + (i * Math.PI * 2) / 5;
        const sx = cx + Math.cos(a) * 56 * scale;
        const sy = chefHatTopY + 16 + Math.sin(a) * 11;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(t * 6 + i);
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const r = k % 2 === 0 ? 5.5 : 2.1;
          const ka = (k * Math.PI) / 4;
          if (k === 0) ctx.moveTo(Math.cos(ka) * r, Math.sin(ka) * r);
          else ctx.lineTo(Math.cos(ka) * r, Math.sin(ka) * r);
        }
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }

    return { chefHeadY, chefHatTopY, chefScale: scale };
  }

  function drawCuttingBoardAndProps(ctx, w, h, boardTopY, boardBotY, topHW, botHW) {
    const cx = w * 0.5;

    // Warm studio-lit stone countertop wings (harmonizes with warm Pixar kitchen backdrop!)
    const cg = ctx.createLinearGradient(0, boardTopY, 0, boardBotY);
    cg.addColorStop(0, '#9E958A');
    cg.addColorStop(0.45, '#78716C');
    cg.addColorStop(1, '#57534E');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(cx - topHW * 1.75, boardTopY);
    ctx.lineTo(cx + topHW * 1.75, boardTopY);
    ctx.lineTo(w + 40, boardBotY);
    ctx.lineTo(-40, boardBotY);
    ctx.closePath(); ctx.fill();

    // Subtle countertop horizon bevel line
    ctx.strokeStyle = 'rgba(255, 247, 237, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, boardTopY + 1); ctx.lineTo(w, boardTopY + 1);
    ctx.stroke();

    // Soft ambient drop shadow cast by thick Hinoki chopping block onto stone counter!
    ctx.fillStyle = 'rgba(15, 10, 6, 0.32)';
    ctx.beginPath();
    ctx.moveTo(cx - topHW - 8, boardTopY);
    ctx.lineTo(cx + topHW + 8, boardTopY);
    ctx.lineTo(cx + botHW + 16, boardBotY);
    ctx.lineTo(cx - botHW - 16, boardBotY);
    ctx.closePath(); ctx.fill();

    // Warm polished Japanese Hinoki wooden cutting board!
    const wg = ctx.createLinearGradient(cx - botHW, boardTopY, cx + botHW, boardBotY);
    wg.addColorStop(0, '#D99B58');
    wg.addColorStop(0.45, '#ECC084');
    wg.addColorStop(0.85, '#C88442');
    wg.addColorStop(1, '#A4642A');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(cx - topHW, boardTopY);
    ctx.lineTo(cx + topHW, boardTopY);
    ctx.lineTo(cx + botHW, boardBotY);
    ctx.lineTo(cx - botHW, boardBotY);
    ctx.closePath(); ctx.fill();

    // Subtle longitudinal wood grain lines scrolling smoothly toward player!
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.11)';
    ctx.lineWidth = 1.5;
    for (let u = -0.8; u <= 0.81; u += 0.2) {
      const p0 = boardCoord(u, 0, boardTopY, boardBotY, topHW, botHW, cx);
      const p1 = boardCoord(u, 1, boardTopY, boardBotY, topHW, botHW, cx);
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
    }
    // Scrolling sheen planks so forward speed feels super vivid!
    const scrollOff = (t * 0.65) % 0.25;
    for (let v = scrollOff; v < 1.05; v += 0.25) {
      const p = boardCoord(0, v, boardTopY, boardBotY, topHW, botHW, cx);
      ctx.fillStyle = 'rgba(255, 247, 237, 0.09)';
      ctx.fillRect(p.x - p.hw, p.y, p.hw * 2, 12);
    }

    // Subtle glistening wet trail behind Tofu
    for (const tr of trails) {
      const p = boardCoord(tr.u, tr.v, boardTopY, boardBotY, topHW, botHW, cx);
      ctx.fillStyle = `rgba(255, 255, 255, ${(tr.life * 0.28).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Crisp beveled cutting board edges (warm dark wood outer trim + bright inner glint)
    ctx.strokeStyle = 'rgba(92, 42, 12, 0.62)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - topHW, boardTopY); ctx.lineTo(cx - botHW, boardBotY);
    ctx.moveTo(cx + topHW, boardTopY); ctx.lineTo(cx + botHW, boardBotY);
    ctx.stroke();

    // Destructible Sake Bottles & Ceramic Bowls on both flanks (Physically split in half when beams pass!)
    for (const pr of props) {
      if (pr.v < 0.05) continue; // Keep props cleanly below countertop horizon!
      const p = boardCoord(pr.side * 1.18, clamp(pr.v, 0.05, 1.1), boardTopY, boardBotY, topHW, botHW, cx);
      const sc = 0.44 + pr.v * 0.78;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(sc, sc);
      const slide = pr.sliced ? Math.min(28, pr.splitT * 95) : 0;
      const tilt = pr.sliced ? pr.splitDir * Math.min(0.85, pr.splitT * 2.8) : 0;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(15, 10, 6, 0.34)';
      ctx.beginPath(); ctx.ellipse(0, 3, 16, 5.5, 0, 0, Math.PI * 2); ctx.fill();

      if (pr.kind === 'bottle') {
        // Bottom half of dark amber sake bottle with paper label
        const bbg = ctx.createLinearGradient(-12, 0, 12, 0);
        bbg.addColorStop(0, '#1C0F08'); bbg.addColorStop(0.45, '#4A2512'); bbg.addColorStop(1, '#1A0C06');
        ctx.fillStyle = bbg;
        roundRectPath(ctx, -12, -26, 24, 28, 5); ctx.fill();
        ctx.fillStyle = '#FEF3C7';
        ctx.fillRect(-9, -20, 18, 13);
        ctx.fillStyle = '#B91C1C';
        ctx.fillRect(-4, -17, 8, 7);

        // Top half (cleanly slides off diagonally when sliced!)
        ctx.save();
        ctx.translate(slide * pr.splitDir, -26 + slide * 0.6);
        ctx.rotate(tilt);
        ctx.fillStyle = bbg;
        ctx.beginPath();
        ctx.moveTo(-12, 0); ctx.lineTo(-6, -24); ctx.lineTo(-5, -40);
        ctx.lineTo(5, -40); ctx.lineTo(6, -24); ctx.lineTo(12, 0);
        ctx.closePath(); ctx.fill();
        // Red foil sake cap + glass highlight
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(-5.2, -41, 10.4, 7);
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.fillRect(-5, -33, 2.8, 25);
        ctx.restore();
      } else {
        // Japanese ceramic ramen bowl with indigo rim stripe!
        ctx.fillStyle = '#F5F5F4';
        ctx.strokeStyle = '#78716C'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(-slide * 0.35, -10, 18, Math.PI * 0.12, Math.PI * 0.88); ctx.fill(); ctx.stroke();
        ctx.save();
        ctx.translate(slide * pr.splitDir, -10);
        ctx.rotate(tilt);
        ctx.fillStyle = '#E7E5E4';
        ctx.beginPath(); ctx.ellipse(0, -6, 18, 6.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#1E3A8A'; ctx.lineWidth = 2.0; ctx.stroke();
        ctx.fillStyle = '#D6D3D1';
        ctx.beginPath(); ctx.ellipse(0, -6, 13.5, 4.0, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  function draw3DTofuCube(ctx, x, y, sz, tilt = 0, squash = 0) {
    const sx = 1 + squash * 0.18;
    const sy = 1 - squash * 0.14;
    const half = sz * 0.5;
    const depth = sz * 0.34;

    ctx.save();
    ctx.translate(x, y);
    // Soft contact shadow on wooden board / hat
    ctx.fillStyle = 'rgba(67, 20, 7, 0.34)';
    ctx.beginPath(); ctx.ellipse(0, 6, half * 1.15 * sx, half * 0.34, 0, 0, Math.PI * 2); ctx.fill();

    ctx.rotate(tilt);
    ctx.scale(sx, sy);

    // Top face (pure glowing creamy silken white!)
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-half, -sz);
    ctx.lineTo(-half + depth * 0.42, -sz - depth * 0.72);
    ctx.lineTo(half - depth * 0.42, -sz - depth * 0.72);
    ctx.lineTo(half, -sz);
    ctx.closePath(); ctx.fill();

    // Front face (warm velvety ivory-white!)
    const fg = ctx.createLinearGradient(0, -sz, 0, 0);
    fg.addColorStop(0, '#FFFDF7');
    fg.addColorStop(0.65, '#F5F0E6');
    fg.addColorStop(1, '#E7DEC8');
    ctx.fillStyle = fg;
    roundRectPath(ctx, -half, -sz, sz, sz, 4);
    ctx.fill();

    // Subtle moist rim glint
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-half + 3, -sz + 2); ctx.lineTo(half - 3, -sz + 2); ctx.stroke();

    // Tiny adorable fierce determined eyes on the Tofu during gameplay/victory!
    ctx.fillStyle = '#1E293B';
    const lookX = clamp(tofuVx * 1.8, -4, 4);
    ctx.beginPath(); ctx.arc(-half * 0.34 + lookX, -sz * 0.48, 2.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(half * 0.34 + lookX, -sz * 0.48, 2.7, 0, Math.PI * 2); ctx.fill();
    // Determined little brows
    ctx.strokeStyle = '#1E293B'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-half * 0.52 + lookX, -sz * 0.62); ctx.lineTo(-half * 0.16 + lookX, -sz * 0.56);
    ctx.moveTo(half * 0.52 + lookX, -sz * 0.62); ctx.lineTo(half * 0.16 + lookX, -sz * 0.56);
    ctx.stroke();

    ctx.restore();
  }

  function drawLaserBeamsAndGrids(ctx, w, h, boardTopY, boardBotY, topHW, botHW) {
    const cx = w * 0.5;
    const tofuV = TOFU_V;
    const tofuPlane = boardCoord(0, tofuV, boardTopY, boardBotY, topHW, botHW, cx);

    // 1. ICONIC 3D WHITE 3x3 WIREFRAME TOFU-DICING LASER GRID (`climax_1.jpg`)!!
    for (const g of grids) {
      const p = boardCoord(g.laneU, clamp(g.v, 0, 1.15), boardTopY, boardBotY, topHW, botHW, cx);
      const gw = g.halfW * 2 * p.hw;
      const gh = gw * 0.94;
      const depth = gw * 0.32;
      const dxOff = (cx - p.x) * 0.18;

      ctx.save();
      // Danger red floor shadow directly beneath rushing grid
      ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
      ctx.fillRect(p.x - gw * 0.52, p.y - 7, gw * 1.04, 14);

      const x0 = p.x - gw * 0.5, y0 = p.y - gh;
      const bx0 = x0 + dxOff, by0 = y0 - depth;

      // Back 3D wireframe box face
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(bx0, by0, gw * 0.92, gh * 0.92);

      // Luminous front 3x3 gleaming white tofu-dicing laser wires!
      ctx.strokeStyle = '#FFFFFF';
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 2.8;

      for (let i = 0; i <= 3; i++) {
        const fx = x0 + (i / 3) * gw;
        const fy = y0 + (i / 3) * gh;
        ctx.beginPath(); ctx.moveTo(fx, y0); ctx.lineTo(fx, p.y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x0, fy); ctx.lineTo(x0 + gw, fy); ctx.stroke();
      }
      // 3D depth corner edges connecting front & back
      ctx.globalAlpha = 0.62;
      ctx.lineWidth = 1.8;
      const corners = [[x0, y0, bx0, by0], [x0 + gw, y0, bx0 + gw * 0.92, by0], [x0, p.y, bx0, by0 + gh * 0.92], [x0 + gw, p.y, bx0 + gw * 0.92, by0 + gh * 0.92]];
      for (const [ax, ay, bx, by] of corners) {
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      }
      ctx.restore();
    }

    // 2. CHEF'S BLAZING RED-WHITE LASER SLASH BEAMS (`climax_2.jpg`!)
    for (const b of beams) {
      if (b.age < 0) continue;
      const pHit = boardCoord(b.hitU, tofuV, boardTopY, boardBotY, topHW, botHW, cx);
      const pTop = b.isPillar
        ? { x: pHit.x, y: 0 }
        : { x: cx + b.topU * (w * 0.58), y: 0 };
      const dx = pHit.x - pTop.x;
      const dy = pHit.y - pTop.y;
      const ext = (h + 40 - pTop.y) / Math.max(1, dy);
      const xEnd = pTop.x + dx * ext;
      const yEnd = pTop.y + dy * ext;

      if (b.state === 'tele') {
        const frac = clamp(b.age / b.teleDur, 0, 1);
        const urgent = frac > 0.72;
        ctx.save();
        const zoneW = b.halfW * 2 * tofuPlane.hw;
        ctx.fillStyle = urgent ? 'rgba(239, 68, 68, 0.38)' : 'rgba(239, 68, 68, 0.18)';
        ctx.fillRect(pHit.x - zoneW * 0.5, pHit.y - 10, zoneW, 20);

        ctx.strokeStyle = urgent ? '#FFFFFF' : 'rgba(248, 113, 113, 0.90)';
        ctx.shadowColor = '#EF4444';
        ctx.shadowBlur = urgent ? 18 : 10;
        ctx.lineWidth = urgent ? (2.6 + frac * 3.6) : 2.2;
        ctx.beginPath(); ctx.moveTo(pTop.x, pTop.y); ctx.lineTo(xEnd, yEnd); ctx.stroke();
        ctx.restore();
      } else {
        const a = b.state === 'fire' ? 1.0 : clamp(1 - b.age / b.fadeDur, 0, 1);
        const coreW = (b.isPillar ? 22 : 14) * a;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.76)';
        ctx.shadowColor = '#EF4444';
        ctx.shadowBlur = 26;
        ctx.lineWidth = coreW * 2.1;
        ctx.beginPath(); ctx.moveTo(pTop.x, pTop.y); ctx.lineTo(xEnd, yEnd); ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = coreW;
        ctx.beginPath(); ctx.moveTo(pTop.x, pTop.y); ctx.lineTo(xEnd, yEnd); ctx.stroke();

        if (b.state === 'fire') {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath(); ctx.arc(pHit.x, pHit.y, 14, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const boardTopY = safe.top + 190 + progress * 54;
    const boardBotY = h + 16;
    const topHW = w * (0.19 + progress * 0.17);
    const botHW = w * 0.43;
    const tofuPlane = boardCoord(tofuU, TOFU_V, boardTopY, boardBotY, topHW, botHW, cx);
    const tofuSz = Math.min(54, w * 0.135);

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 1. JAPANESE KITCHEN BACKDROP (Fractures & collapses in Act 5!)
    drawKitchenBackdrop(ctx, w, h);

    // 2. TOWERING MASTER CHEF + GRIPPED TWIN KNIVES + VICTORY RED BUMP!
    const chefInfo = drawMasterChef(ctx, w, h, boardTopY);

    // 3. 3D PERSPECTIVE HINOKI CUTTING BOARD + SLICED SAKE BOTTLES & BOWLS!
    drawCuttingBoardAndProps(ctx, w, h, boardTopY, boardBotY, topHW, botHW);

    // 4. PLAYER WHITE 3D SILKEN TOFU BLOCK (OR SLICED CHUNKS / VICTORY CROWN!!)
    if (phase === 'play') {
      draw3DTofuCube(ctx, tofuPlane.x, tofuPlane.y, tofuSz, clamp(jiggle * 0.09, -0.26, 0.26), clamp(Math.abs(jiggle) * 0.12, 0, 0.35));
    } else if (phase === 'sliced') {
      for (const c of tofuChunks) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = '#FFFDF7';
        ctx.strokeStyle = '#E7DEC8'; ctx.lineWidth = 1.4;
        roundRectPath(ctx, -c.sz * 0.5, -c.sz * 0.5, c.sz, c.sz, 3);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    } else if (phase === 'victory') {
      if (victoryPhase === 0) {
        draw3DTofuCube(ctx, cx, boardTopY + 54, tofuSz * 1.05, 0, Math.sin(t * 24) * 0.08);
      } else if (victoryPhase === 1) {
        const f = clamp((phaseT - 0.65) / 0.30, 0, 1);
        const fx = cx;
        const fy = (boardTopY + 54) + (chefInfo.chefHeadY - (boardTopY + 54)) * f;
        draw3DTofuCube(ctx, fx, fy, tofuSz * (1.05 + Math.sin(f * Math.PI) * 0.25), f * Math.PI * 2, 0.2);
      } else {
        // ICONIC ENDING (`climax_6.jpg`): Entire White Tofu sits proudly ON TOP OF CHEF'S WHITE HAT!
        const bounce = Math.abs(Math.sin((phaseT - 1.32) * 4.5)) * Math.exp(-(phaseT - 1.32) * 1.4) * 24;
        draw3DTofuCube(ctx, cx, chefInfo.chefHatTopY + 5 - bounce, tofuSz * 0.90, 0, 0);
      }
    }

    // 5. BLAZING RED-WHITE LASER SLASHES & 3x3 DICING WIREFRAME GRID!
    if (phase === 'play') {
      drawLaserBeamsAndGrids(ctx, w, h, boardTopY, boardBotY, topHW, botHW);
    }

    // Graze sparks
    for (const s of sparks) {
      ctx.fillStyle = '#FEF08A';
      ctx.globalAlpha = clamp(s.life * 2, 0, 1);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    juice.draw(ctx);
    ctx.restore();

    // Crisp adrenaline graze golden edge glint
    if (grazeFlash > 0) {
      ctx.strokeStyle = `rgba(254, 240, 138, ${(grazeFlash * 0.68).toFixed(3)})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
    }
    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 6. ULTRA-CLEAN SINGLE-ROW TOP PROGRESS CAPSULE (Zero overlap on Chef's hat or eyes!)
    if (!isFeed && phase === 'play') {
      const capW = Math.min(204, w * 0.56);
      const capH = 22;
      const capX = cx - capW * 0.5;
      const capY = safe.top + 4;
      roundRectPath(ctx, capX, capY, capW, capH, 11);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)'; ctx.lineWidth = 1.2; ctx.stroke();

      const barX = capX + 8;
      const barY = capY + 6;
      const barW = endlessMode ? 0 : (capW - 56);
      if (!endlessMode) {
        roundRectPath(ctx, barX, barY, barW, 10, 5);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'; ctx.fill();
        const fillW = Math.max(8, barW * progress);
        const pg = ctx.createLinearGradient(barX, barY, barX + barW, barY);
        pg.addColorStop(0, '#FACC15'); pg.addColorStop(1, '#EF4444');
        roundRectPath(ctx, barX, barY, fillW, 10, 5);
        ctx.fillStyle = pg; ctx.fill();

        fillFittedText(ctx, `${Math.round(progress * 100)}%`, capX + capW - 24, capY + 12, 42, 11.5, {
          weight: 900, color: '#FEF08A',
        });
      } else {
        fillFittedText(ctx, `无尽 ${runTime.toFixed(1)}s · 擦刀 ${grazeCount}`, cx, capY + 12, capW - 14, 12, {
          weight: 900, color: '#FEF08A',
        });
      }

      if (actBannerT > 0) {
        ctx.save();
        ctx.globalAlpha = clamp(actBannerT, 0, 1);
        fillFittedText(ctx, ACT_TITLES[actIndex], cx, boardTopY + 34, w - 40, 26, {
          weight: 900,
          color: actIndex === 4 ? '#FEF08A' : '#FFFFFF',
          strokeColor: actIndex === 4 ? 'rgba(153, 27, 27, 0.90)' : 'rgba(15, 23, 42, 0.82)',
          strokeWidth: 5,
        });
        ctx.restore();
      }

      if (grazeBannerT > 0) {
        ctx.save();
        ctx.globalAlpha = clamp(grazeBannerT * 1.5, 0, 1);
        fillFittedText(ctx, `极限擦刀 ×${grazeCount}`, tofuPlane.x, tofuPlane.y - tofuSz - 28, 160, 15, {
          weight: 900, color: '#FEF08A', strokeColor: 'rgba(15, 23, 42, 0.85)', strokeWidth: 3.5,
        });
        ctx.restore();
      }

      if (runTime < 2.2) {
        ctx.save();
        ctx.globalAlpha = clamp((2.2 - runTime) * 0.8, 0, 0.88);
        fillFittedText(ctx, '← 左右滑动躲避刀光 →', cx, safe.bottom - 26, w - 40, 14, {
          weight: 900, color: '#FFFFFF', strokeColor: 'rgba(15,23,42,0.75)', strokeWidth: 3.5,
        });
        ctx.restore();
      }
    }

    // 7. CLEAN RESULT / VICTORY OVERLAY (Placed cleanly on open wooden board — Chef & Tofu Crown 100% unobstructed!!)
    const btnCy = opts.btnCy ?? (safe.bottom - 52);
    let endlessBtn = null;

    if (!isFeed && phase === 'sliced') {
      const titleY = Math.min(btnCy - 140, boardTopY + 108);
      fillFittedText(ctx, '被砍成豆腐渣!', cx, titleY, w - 44, 36, {
        weight: 900, color: '#FEE2E2', strokeColor: 'rgba(127, 29, 29, 0.92)', strokeWidth: 6.5,
      });
      const sub = endlessMode
        ? `无尽坚持 ${runTime.toFixed(1)}s · 极限擦刀 ${grazeCount} 次`
        : `进度 ${Math.round(progress * 100)}% · 极限擦刀 ${grazeCount} 次`;
      fillFittedText(ctx, sub, cx, titleY + 40, w - 44, 16, {
        weight: 900, color: '#FFFFFF', strokeColor: 'rgba(15,23,42,0.82)', strokeWidth: 3.8,
      });
      if (phaseT >= 0.42) {
        ctx.save();
        ctx.shadowColor = 'rgba(239, 68, 68, 0.55)'; ctx.shadowBlur = 18;
        ctx.fillStyle = '#EF4444';
        ctx.beginPath(); ctx.arc(cx, btnCy, 32, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        drawRefreshIcon(ctx, cx, btnCy, 13, '#FFFFFF', 3.4);
      }
    } else if (!isFeed && phase === 'victory' && victoryPhase === 2) {
      const titleY = Math.min(btnCy - 148, boardTopY + 116);
      fillFittedText(ctx, '反杀大厨!', cx, titleY, w - 44, 46, {
        weight: 900, color: '#FACC15', strokeColor: 'rgba(15,23,42,0.88)', strokeWidth: 7,
      });
      fillFittedText(ctx, `豆腐登基 · 极限擦刀 ${grazeCount} 次`, cx, titleY + 44, w - 44, 17, {
        weight: 900, color: '#FFFFFF', strokeColor: 'rgba(15,23,42,0.82)', strokeWidth: 3.8,
      });
      if (phaseT >= 1.55) {
        const bw = 128, bh = 46;
        const r1 = { x: cx - bw - 8, y: btnCy - bh * 0.5, w: bw, h: bh };
        const r2 = { x: cx + 8, y: btnCy - bh * 0.5, w: bw, h: bh };
        endlessBtn = r2;
        roundRectPath(ctx, r1.x, r1.y, r1.w, r1.h, 23);
        ctx.fillStyle = '#10B981'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2; ctx.stroke();
        fillFittedText(ctx, '再来一局', r1.x + r1.w * 0.5, btnCy + 1, r1.w - 16, 16, { weight: 900, color: '#FFFFFF' });

        roundRectPath(ctx, r2.x, r2.y, r2.w, r2.h, 23);
        ctx.fillStyle = '#E11D48'; ctx.fill();
        ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 2.2; ctx.stroke();
        fillFittedText(ctx, '严苛无尽', r2.x + r2.w * 0.5, btnCy + 1, r2.w - 16, 16, { weight: 900, color: '#FEF08A' });
      }
    }

    return { w, h, tofuX: tofuPlane.x, tofuY: tofuPlane.y, boardHW: tofuPlane.hw, chefHeadY: chefInfo.chefHeadY, endlessBtn };
  }

  startRun(false);

  return {
    audio: {
      ...audio,
      toggleMute() {
        const m = audio.toggleMute();
        syncBgm(!m && phase === 'play');
        return m;
      },
    },
    update,
    draw,
    moveByDelta,
    setTargetLane,
    triggerTap,
    reset() { startRun(false); },
    getState() { return { phase, phaseT, progress, grazeCount, dodgeCount, actIndex, endlessMode }; },
    _forceProgress(p) { progress = clamp(p, 0, 1); runTime = progress * RUN_DURATION; },
    _forceVictory() { progress = 1; triggerVictory(); },
    _spawnShowcase(kind) {
      beams.length = 0;
      grids.length = 0;
      phase = 'play';
      if (kind === 'act1_slash') {
        progress = 0.14; runTime = 4.0; actIndex = 0; actBannerT = 1.0;
        tofuU = 0.48; tofuTargetU = 0.48;
        beams.push({ topU: -0.65, hitU: -0.10, halfW: 0.085, state: 'fire', age: 0.04, teleDur: 0.7, fireDur: 0.6, fadeDur: 0.3, checked: true, grazed: false, isPillar: false, telePlayed: true, firePlayed: true });
        beams.push({ topU: 0.35, hitU: -0.42, halfW: 0.082, state: 'tele', age: 0.42, teleDur: 0.7, fireDur: 0.2, fadeDur: 0.3, checked: false, grazed: false, isPillar: false, telePlayed: true, firePlayed: false });
        leftArm = -0.8; rightArm = 0.9; nextWaveT = 5.0;
      } else if (kind === 'act3_grid') {
        progress = 0.46; runTime = 13.0; actIndex = 2; actBannerT = 1.0;
        tofuU = 0.56; tofuTargetU = 0.56;
        grids.push({ laneU: -0.18, halfW: 0.32, v: 0.46, speed: 0.05, checked: false, grazed: false });
        leftArm = 1.0; rightArm = 1.0; nextWaveT = 5.0;
      } else if (kind === 'act5_cage') {
        progress = 0.88; runTime = 24.5; actIndex = 4; actBannerT = 1.0;
        tofuU = 0.02; tofuTargetU = 0.02;
        const specs = [
          [-0.95, -0.34, 'fire'],
          [0.95, 0.34, 'fire'],
          [-0.45, -0.68, 'fire'],
          [0.45, 0.68, 'fire'],
          [0.75, -0.32, 'tele'],
          [-0.75, 0.32, 'tele'],
        ];
        for (const [tu, hu, st] of specs) {
          beams.push({ topU: tu, hitU: hu, halfW: 0.072, state: st, age: st === 'fire' ? 0.03 : 0.55, teleDur: 0.72, fireDur: 0.6, fadeDur: 0.3, checked: true, grazed: false, isPillar: false, telePlayed: true, firePlayed: true });
        }
        grazeCount = 7; grazeFlash = 0.75; grazeBannerT = 0.7;
        leftArm = -1.0; rightArm = -1.0; nextWaveT = 5.0;
      } else if (kind === 'defeat') {
        progress = 0.62; runTime = 17.5;
        triggerTofuDefeat({ toX: 195, tofuX: 195, tofuY: 640 }, true);
        phaseT = 0.65;
      }
    },
  };
}
