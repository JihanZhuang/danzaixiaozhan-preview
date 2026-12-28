/**
 * 《严苛躲避 · 刀下留腐》 (Upgraded Multi-Slice Physical Tofu & Dynamic Chopping Chef Edition!)
 * - FULL DYNAMIC MASTER CHEF CHOPPING KINEMATICS:
 *     * Rearing back wind-up + piercing crimson anime eye-flash glints (`✦ ✦`)
 *     * Articulated white kimono sleeves + tanned forearms + gripping fists swinging HUGE gleaming cleavers!
 *     * Violent 150° torso-twist downward chop lunge + curved crimson-white anime blade-slash arcs (`刀气弧光`)!
 *     * Mach-10 alternating rapid-chop blur fury during the 3x3 Wireframe Tofu-Dicing Grid!
 * - MULTI-SLICE PHYSICAL SHRINKING TOFU (`豆腐能被砍很多刀，看看最后剩多大!!`):
 *     * Starts as a plump 100% (500g) block of silken Tofu.
 *     * Getting clipped by a laser blade PHYSICALLY SHEARS OFF the overlapping tofu slab flying off the board!
 *     * Survive multiple slices as your Tofu visibly narrows into a skinny block -> quivering sliver -> razor-thin 12% Tofu thread!
 *     * Only scatters into `被砍成豆腐渣!` if whittled below 10% (<50g).
 *     * Reach 100% and your EXACT surviving Tofu shape leaps up to headbutt the Chef & crown his white hat!
 */
import { roundRectPath, fillFittedText, createJuice } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';
import { drawRefreshIcon } from '../../shared/onetap-icons.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const ACT_TITLES = [
  '一刀试探',
  '双刀交叉斩',
  '狂斩切丁网',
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
  const RUN_DURATION = 26.0; // Intense 26s 5-act boss gauntlet!
  const TOFU_V = isFeed ? 0.42 : 0.78;
  let t = 0;
  let phase = 'play'; // 'play' | 'sliced' | 'victory'
  let phaseT = 0;
  let endlessMode = false;
  let runTime = 0;
  let progress = 0;

  // Player Tofu position & PHYSICAL MULTI-SLICE DIMENSIONS!
  let tofuU = 0;
  let tofuTargetU = 0;
  let tofuVx = 0;
  let tofuWidthRatio = 1.0;  // 1.00 -> shrinks physically each time a blade clips you!
  let tofuHeightRatio = 1.0; // 1.00 -> trims slightly when hit by 3x3 dicing grid!
  let sliceCount = 0;        // How many hits you've survived!
  let invulnT = 0;           // Brief 0.22s post-slice grace so one multi-beam doesn't double-vaporize
  let cutFlashT = 0;         // Freshly-cut gleaming cross-section flash
  let lastCutSide = 0;       // -1 = left side freshly cut, +1 = right side freshly cut
  let jiggle = 0;
  let jiggleVel = 0;
  let grazeCount = 0;
  let dodgeCount = 0;
  let grazeFlash = 0;
  let grazeBannerT = 0;
  let hitStop = 0;
  let flashAlpha = 0;
  let lastSafeU = 0;

  // DYNAMIC MASTER CHEF CHOPPING KINEMATICS!
  // arm state: 0 = poised ready, +1 = wound HIGH above head/shoulders, -1 = violently chopped DOWN across chest!
  let leftArm = 0;
  let rightArm = 0;
  let leftTargetArm = 0;
  let rightTargetArm = 0;
  let chefLunge = 0;     // 0..1 downward torso lunge on cleave!
  let chefLean = 0;      // -1..+1 torso twist toward slashing side!
  let chefCharge = 0;    // 0..1 rearing-back wind-up + red anime eye glint!
  let chefFuryT = 0;     // Rapid alternating anime Mach-10 chop blur during 3x3 grid!
  let victoryPhase = 0;  // 0: shock, 1: leap+bonk, 2: surviving tofu crowns Chef's hat!
  let bonkTriggered = false;

  // Active attacks & physical VFX
  const beams = [];
  const grids = [];
  const props = [];
  const tofuChunks = [];  // Physically sheared slabs & diced cubes flying off the board!
  const slashArcs = [];   // Curved crimson-white anime sword-slash crescents swung from Chef's cleavers!
  const slicePopups = []; // Floating `-22% 削肉!` / `仅剩 34%!` callouts!
  const sparks = [];
  const trails = [];
  const kitchenCracks = [];

  let nextWaveT = 1.15;
  let waveIdx = 0;
  let actIndex = 0;
  let actBannerT = 0;

  for (let i = 0; i < 8; i++) {
    kitchenCracks.push({
      x0: (i % 2 === 0 ? -0.1 : 1.1),
      y0: 0.05 + i * 0.11,
      x1: (i % 2 === 0 ? 0.55 : 0.45) + (Math.random() - 0.5) * 0.25,
      y1: 0.28 + i * 0.07,
    });
  }

  function getRemainPct() {
    return Math.round(clamp(tofuWidthRatio * tofuHeightRatio, 0, 1) * 100);
  }

  function getRemainGrams() {
    return Math.round(clamp(tofuWidthRatio * tofuHeightRatio, 0, 1) * 500);
  }

  function getVictoryTitle(pct) {
    if (pct >= 99) return { head: '无伤完好反杀!', tag: '500g 整块登基 · 刀神见了都服' };
    if (pct >= 70) return { head: '大块嫩腐反杀!', tag: `剩余 ${pct}% (${getRemainGrams()}g) · 硬抗 ${sliceCount} 刀` };
    if (pct >= 35) return { head: '半块战损登基!', tag: `剩余 ${pct}% (${getRemainGrams()}g) · 挨了 ${sliceCount} 刀照样撞翻` };
    return { head: '丝血豆腐丝反杀!', tag: `仅剩 ${pct}% (${getRemainGrams()}g) · 硬抗 ${sliceCount} 刀把大厨气哭!` };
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
    tofuWidthRatio = 1.0;
    tofuHeightRatio = 1.0;
    sliceCount = 0;
    invulnT = 0;
    cutFlashT = 0;
    lastCutSide = 0;
    jiggle = 0;
    jiggleVel = 0;
    grazeCount = 0;
    dodgeCount = 0;
    grazeFlash = 0;
    grazeBannerT = 0;
    hitStop = 0;
    flashAlpha = 0;
    lastSafeU = 0;
    leftArm = 0; rightArm = 0;
    leftTargetArm = 0; rightTargetArm = 0;
    chefLunge = 0; chefLean = 0; chefCharge = 0; chefFuryT = 0;
    victoryPhase = 0;
    bonkTriggered = false;
    beams.length = 0;
    grids.length = 0;
    tofuChunks.length = 0;
    slashArcs.length = 0;
    slicePopups.length = 0;
    sparks.length = 0;
    trails.length = 0;
    nextWaveT = isFeed ? 0.55 : 1.10;
    waveIdx = 0;
    actIndex = 0;
    actBannerT = isFeed ? 0 : 1.35;
    seedProps();
    if (!isFeed) syncBgm(true);
  }

  function spawnChefSlashArc(side, isCross = false) {
    slashArcs.push({
      side, // -1 = left knife slashing right-down, +1 = right knife slashing left-down
      isCross,
      life: 0.28,
      maxLife: 0.28,
    });
  }

  function addBeam(topU, hitU, halfW, teleDur, delay = 0, isPillar = false) {
    beams.push({
      topU, hitU, halfW,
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
    const speedScale = endlessMode ? Math.max(0.70, 0.92 - runTime * 0.008) : 1.0;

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
      const safeU = pickReachableSafeU(0.34, 0.95);
      const tele = 0.64;
      if (waveIdx % 3 === 2) {
        const laneU = safeU > 0 ? -0.34 : 0.34;
        grids.push({ laneU, halfW: 0.30, v: 0.05, speed: 0.68, checked: false, grazed: false });
        chefFuryT = 0.75;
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
      // ACT 1: Clean single diagonal & vertical slashes
      const aimU = clamp(tofuU + (Math.random() - 0.5) * 0.32, -0.68, 0.68);
      const tilt = (waveIdx % 2 === 0 ? 1 : -1) * (0.45 + Math.random() * 0.45);
      const firstTele = waveIdx === 1 ? 0.86 : 0.74;
      addBeam(aimU + tilt, aimU, 0.082, firstTele * speedScale, 0, false);
      lastSafeU = aimU > 0 ? -0.52 : 0.52;
      nextWaveT = 1.04 * speedScale;
    } else if (newAct === 1) {
      // ACT 2: Dual-knife X-Cross & V-Slashes
      const safeU = pickReachableSafeU(0.30, 0.95);
      const tele = 0.70 * speedScale;
      if (Math.abs(safeU) > 0.35) {
        const crossU = -Math.sign(safeU) * 0.16;
        addBeam(crossU - 0.65, crossU, 0.085, tele, 0, false);
        addBeam(crossU + 0.65, crossU, 0.085, tele, 0.04, false);
        addBeam(-Math.sign(safeU) * 0.66, -Math.sign(safeU) * 0.62, 0.08, tele, 0.08, false);
      } else {
        addBeam(-0.15, -0.52, 0.085, tele, 0, false);
        addBeam(0.15, 0.52, 0.085, tele, 0, false);
      }
      nextWaveT = 1.08 * speedScale;
    } else if (newAct === 2) {
      // ACT 3: Iconic 3D White 3x3 Tofu-Dicing Wireframe Grid + Mach-10 Chef Rapid Chop!
      if (waveIdx % 2 === 0) {
        const laneU = clamp(tofuU * 0.78, -0.44, 0.44);
        grids.push({ laneU, halfW: 0.31, v: 0.04, speed: 0.74 / speedScale, checked: false, grazed: false });
        lastSafeU = laneU >= 0 ? -0.64 : 0.64;
        chefFuryT = 0.85; // Triggers Mach-10 dual cleaver rapid-chop blur!
        audio.play('katana_telegraph', 0.80, 0.92);
        nextWaveT = 1.28 * speedScale;
      } else {
        const safeU = pickReachableSafeU(0.32, 0.95);
        const tele = 0.68 * speedScale;
        for (const u of [-0.66, -0.22, 0.22, 0.66]) {
          if (Math.abs(u - safeU) >= 0.32) {
            addBeam(u + (u < safeU ? -0.45 : 0.45), u, 0.08, tele, 0, false);
          }
        }
        nextWaveT = 1.06 * speedScale;
      }
    } else if (newAct === 3) {
      // ACT 4: Twin Blinding White Vertical Laser Pillars + Fast Alternating Sweeps
      const safeU = pickReachableSafeU(0.32, 1.02);
      const tele = 0.66 * speedScale;
      if (waveIdx % 2 === 0) {
        const leftPillar = safeU - 0.36;
        const rightPillar = safeU + 0.36;
        if (leftPillar > -0.95) addBeam(leftPillar, leftPillar, 0.095, tele, 0, true);
        if (rightPillar < 0.95) addBeam(rightPillar, rightPillar, 0.095, tele, 0, true);
        if (safeU > 0.2) addBeam(-0.70, -0.70, 0.095, tele, 0.06, true);
        if (safeU < -0.2) addBeam(0.70, 0.70, 0.095, tele, 0.06, true);
      } else {
        const s1 = tofuU >= 0 ? 0.38 : -0.38;
        addBeam(s1 + 0.4, s1, 0.088, tele * 0.92, 0, false);
        addBeam(-s1 - 0.4, -s1, 0.088, tele * 0.92, 0.22 * speedScale, false);
      }
      nextWaveT = 1.04 * speedScale;
    } else {
      // ACT 5: 《严苛的躲避 · 乱刃绝杀阵!!》 (4~6 intersecting diagonal lasers!)
      const safeU = pickReachableSafeU(0.28, 0.95);
      const tele = 0.74 * speedScale;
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
      if (safeU - 0.30 > -0.96) addBeam(safeU + 0.55, safeU - 0.30, 0.068, tele, 0.02, false);
      if (safeU + 0.30 < 0.96) addBeam(safeU - 0.55, safeU + 0.30, 0.068, tele, 0.02, false);
      nextWaveT = 1.12 * speedScale;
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
    tofuWidthRatio = 0;
    tofuHeightRatio = 0;
    hitStop = 0.085;
    flashAlpha = 0.72;
    syncBgm(false);
    audio.play('tofu_dice', 0.96, 1.0);
    juice.punch(14, 1, 0, 0.04);

    const tx = layout ? layout.tofuX : 195;
    const ty = layout ? layout.tofuY : 600;
    const count = byGrid ? 26 : 16;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 85 + Math.random() * 230;
      tofuChunks.push({
        x: tx + (Math.random() - 0.5) * 32,
        y: ty - 18 + (Math.random() - 0.5) * 28,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 140,
        w: byGrid ? (8 + Math.random() * 5) : (10 + Math.random() * 12),
        h: byGrid ? (8 + Math.random() * 5) : (12 + Math.random() * 14),
        rot: Math.random() * 6,
        vrot: (Math.random() - 0.5) * 14,
        life: 3.5,
      });
    }
    juice.burst(tx, ty - 16, 32, ['#FFFFFF', '#FEF9C3', '#FB7185'], 240, 4.2);
  }

  // PHYSICAL MULTI-SLICE SHAVING!! (`削掉一块飞出砧板，继续带着剩下的豆腐冲!!`)
  function applyPhysicalTofuSlice(layout, cutSide, cutFrac, isGrid = false) {
    if (invulnT > 0 || phase !== 'play') return;
    const prevPct = getRemainPct();
    sliceCount++;
    invulnT = 0.24;
    cutFlashT = 0.36;
    lastCutSide = cutSide;
    hitStop = 0.045;
    flashAlpha = 0.32;

    const tx = layout ? layout.tofuX : 195;
    const ty = layout ? layout.tofuY : 600;
    const baseSz = layout ? Math.min(58, layout.w * 0.148) : 56;
    const oldW = baseSz * tofuWidthRatio;
    const oldH = baseSz * tofuHeightRatio;

    if (isGrid) {
      // 3x3 Wireframe Grid shaves off an outer shower of diced cubes!
      tofuWidthRatio *= 0.76;
      tofuHeightRatio *= 0.84;
      for (let k = 0; k < 12; k++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 90 + Math.random() * 180;
        tofuChunks.push({
          x: tx + (Math.random() - 0.5) * oldW,
          y: ty - oldH * 0.5 + (Math.random() - 0.5) * oldH * 0.6,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 120,
          w: 9 + Math.random() * 5,
          h: 9 + Math.random() * 5,
          rot: Math.random() * 5,
          vrot: (Math.random() - 0.5) * 16,
          life: 2.2,
        });
      }
    } else {
      // Laser Blade cleanly shears off the overlapping slab on `cutSide` (-1 left or +1 right)!
      const slabW = Math.max(8, oldW * cutFrac);
      const slabX = tx + cutSide * (oldW * 0.5 - slabW * 0.5);
      // Primary sheared tofu slab tumbling off the cutting board!
      tofuChunks.push({
        x: slabX,
        y: ty - oldH * 0.5,
        vx: cutSide * (135 + Math.random() * 90),
        vy: -135 - Math.random() * 65,
        w: slabW,
        h: oldH * 0.96,
        rot: 0,
        vrot: cutSide * (6.5 + Math.random() * 5.5),
        life: 2.4,
      });
      // Plus 4 tiny juicy tofu crumbs from the cut seam!
      for (let k = 0; k < 4; k++) {
        tofuChunks.push({
          x: slabX,
          y: ty - Math.random() * oldH,
          vx: cutSide * (70 + Math.random() * 140),
          vy: -80 - Math.random() * 110,
          w: 6 + Math.random() * 4,
          h: 6 + Math.random() * 4,
          rot: Math.random() * 4,
          vrot: (Math.random() - 0.5) * 14,
          life: 1.5,
        });
      }
      tofuWidthRatio *= (1 - cutFrac);
      // Shift surviving tofu center slightly away from cut edge so remaining block stays physically aligned!
      const shiftU = -cutSide * (0.145 * cutFrac * 0.45);
      tofuU = clamp(tofuU + shiftU, -0.82, 0.82);
      tofuTargetU = clamp(tofuTargetU + shiftU, -0.82, 0.82);
    }

    const newPct = getRemainPct();
    const lost = Math.max(1, prevPct - newPct);
    jiggleVel += cutSide * 14;
    juice.punch(7.5, cutSide, 0.4, 0.02);
    juice.burst(tx + cutSide * 12, ty - oldH * 0.5, 16, ['#FFFFFF', '#FEF9C3', '#FB7185'], 190, 3.5);

    if (tofuWidthRatio * tofuHeightRatio < 0.095) {
      // Whittled down below 10% (<50g) -> Finally turned into tofu crumbs!
      triggerTofuDefeat(layout, isGrid);
      return;
    }

    audio.play('tofu_dice', 0.82, 1.05 + Math.min(0.4, sliceCount * 0.06));
    const msg = newPct <= 25
      ? `只剩 ${newPct}% 豆腐丝!!`
      : (isGrid ? `切丁削肉 -${lost}%!` : (lost >= 32 ? `腰斩 -${lost}%!` : `削掉 ${lost}%!`));
    slicePopups.push({
      x: tx,
      y: ty - oldH - 22,
      text: msg,
      color: newPct <= 28 ? '#F87171' : '#FEF08A',
      life: 0.95,
      maxLife: 0.95,
    });
  }

  function triggerVictory() {
    phase = 'victory';
    phaseT = 0;
    victoryPhase = 0;
    bonkTriggered = false;
    beams.length = 0;
    grids.length = 0;
    chefFuryT = 0;
    syncBgm(false);
    audio.play('base:win', 0.86, 1.08);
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

    if (hitStop > 0) { hitStop -= step; return; }
    if (invulnT > 0) invulnT = Math.max(0, invulnT - step);
    if (cutFlashT > 0) cutFlashT = Math.max(0, cutFlashT - step);
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - step * 3.4);
    if (grazeFlash > 0) grazeFlash = Math.max(0, grazeFlash - step * 3.2);
    if (grazeBannerT > 0) grazeBannerT = Math.max(0, grazeBannerT - step);
    if (actBannerT > 0) actBannerT = Math.max(0, actBannerT - step);
    if (chefLunge > 0) chefLunge = Math.max(0, chefLunge - step * 3.8);
    if (chefCharge > 0) chefCharge = Math.max(0, chefCharge - step * 2.2);
    chefLean += (0 - chefLean) * Math.min(1, step * 5.5);

    // Dynamic Chef Arm Kinematics (Rapid Mach-10 fury blur during 3x3 Grid, snappy wind-up & violent chop otherwise!)
    if (chefFuryT > 0) {
      chefFuryT = Math.max(0, chefFuryT - step);
      leftArm = Math.sin(t * 40);
      rightArm = -Math.sin(t * 40);
      chefLunge = 0.45 + Math.abs(Math.sin(t * 40)) * 0.35;
      chefLean = Math.sin(t * 40) * 0.45;
      if (Math.random() < 0.35) spawnChefSlashArc(Math.random() < 0.5 ? -1 : 1, false);
    } else {
      leftArm += (leftTargetArm - leftArm) * Math.min(1, step * 16.0);
      rightArm += (rightTargetArm - rightArm) * Math.min(1, step * 16.0);
      leftTargetArm += (0 - leftTargetArm) * Math.min(1, step * 4.2);
      rightTargetArm += (0 - rightTargetArm) * Math.min(1, step * 4.2);
    }

    // Tofu gelatinous spring jiggle (`duang-duang`)
    const jAcc = -85 * jiggle - 7.5 * jiggleVel;
    jiggleVel += jAcc * step;
    jiggle += jiggleVel * step;

    for (let i = slashArcs.length - 1; i >= 0; i--) {
      slashArcs[i].life -= step;
      if (slashArcs[i].life <= 0) slashArcs.splice(i, 1);
    }
    for (let i = slicePopups.length - 1; i >= 0; i--) {
      const p = slicePopups[i];
      p.life -= step;
      p.y -= step * 52;
      if (p.life <= 0) slicePopups.splice(i, 1);
    }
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
    for (let i = tofuChunks.length - 1; i >= 0; i--) {
      const c = tofuChunks[i];
      c.life -= step;
      if (c.life <= 0 && phase === 'play') { tofuChunks.splice(i, 1); continue; }
      c.vy += 860 * step;
      c.x += c.vx * step;
      c.y += c.vy * step;
      c.rot += c.vrot * step;
      const floorY = layout ? layout.h - 26 : 700;
      if (c.y > floorY) { c.y = floorY; c.vy *= -0.32; c.vx *= 0.80; }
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
        tofuTargetU = clamp(lastSafeU, -0.78, 0.78);
      } else {
        progress = 0.82 + Math.sin(runTime * 0.4) * 0.08;
      }

      const prevU = tofuU;
      const followRate = isFeed ? 8.5 : 24.0;
      tofuU += (tofuTargetU - tofuU) * Math.min(1, step * followRate);
      const newVx = (tofuU - prevU) / Math.max(0.001, step);
      jiggleVel += clamp((newVx - tofuVx) * 0.45, -18, 18);
      tofuVx = newVx;

      if (Math.random() < 0.42) {
        trails.push({ u: tofuU, v: TOFU_V, life: 0.7, wr: tofuWidthRatio });
      }

      for (const p of props) {
        p.v += step * (0.28 + progress * 0.14);
        if (p.sliced) p.splitT += step;
        if (p.v > 1.15) { p.v = -0.05; p.sliced = false; p.splitT = 0; }
      }

      if (progress < 0.96 || endlessMode || isFeed) {
        nextWaveT -= step;
        if (nextWaveT <= 0) spawnWave();
      }

      // Dynamic Tofu half-width shrinks physically as chunks get sliced off!
      const tofuVisHW = Math.max(0.032, 0.145 * tofuWidthRatio);
      const tx = layout ? layout.tofuX : 195;
      const ty = layout ? layout.tofuY : 600;

      // Update laser beams + Chef Chopping Triggers + Physical Tofu Slicing!
      for (let i = beams.length - 1; i >= 0; i--) {
        const b = beams[i];
        b.age += step;
        if (b.age < 0) continue;

        if (b.state === 'tele') {
          const frac = clamp(b.age / b.teleDur, 0, 1);
          chefCharge = Math.max(chefCharge, frac);
          if (!b.telePlayed) {
            b.telePlayed = true;
            if (!isFeed) audio.play('katana_telegraph', 0.48, 1.0 + actIndex * 0.08);
            // Wind attacking arm HIGH above Chef's shoulder!
            if (b.topU < 0) { leftTargetArm = 1.05; chefLean = -0.35; }
            else { rightTargetArm = 1.05; chefLean = 0.35; }
          }
          if (b.age >= b.teleDur) {
            b.state = 'fire';
            b.age = 0;
            if (!b.firePlayed) {
              b.firePlayed = true;
              if (!isFeed) audio.play('katana_cleave', 0.80, 0.95 + Math.random() * 0.18);
              juice.punch(b.isPillar ? 6.5 : 4.2, 0, 1, 0);
              // EXPLOSIVE DOWNWARD CHOP LUNGE + CURVED BLADE SLASH ARC!!
              if (b.topU < 0) {
                leftArm = -1.1; leftTargetArm = -0.95; chefLean = 0.65;
                spawnChefSlashArc(-1, false);
              } else {
                rightArm = -1.1; rightTargetArm = -0.95; chefLean = -0.65;
                spawnChefSlashArc(1, false);
              }
              chefLunge = 1.0;
              sliceNearbyProps(b.hitU);
            }
          }
        } else if (b.state === 'fire') {
          if (!b.checked) {
            b.checked = true;
            const tofuLeft = tofuU - tofuVisHW;
            const tofuRight = tofuU + tofuVisHW;
            const hitReach = tofuVisHW + b.halfW * 0.65;
            const dist = Math.abs(tofuU - b.hitU);

            if (!isFeed && dist < hitReach) {
              // COMPUTE EXACT PHYSICAL SLICE LOCATION ON THE TOFU BLOCK!
              const relCut = clamp((b.hitU - tofuLeft) / Math.max(0.02, tofuRight - tofuLeft), 0, 1);
              let cutSide = 1;
              let cutFrac = 0.36;
              if (relCut < 0.42) {
                cutSide = -1; // Left flank shaved off!
                cutFrac = clamp(relCut + 0.16, 0.16, 0.42);
              } else if (relCut > 0.58) {
                cutSide = 1;  // Right flank shaved off!
                cutFrac = clamp((1 - relCut) + 0.16, 0.16, 0.42);
              } else {
                cutSide = relCut < 0.5 ? -1 : 1; // Dead-center heavy cleave!
                cutFrac = 0.38;
              }
              applyPhysicalTofuSlice(layout, cutSide, cutFrac, false);
              if (phase !== 'play') return;
            } else {
              dodgeCount++;
              // MILLIMETER GRAZE CHECK (`极限擦刀!!`)
              if (!isFeed && dist < (hitReach + 0.145)) {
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
          }
          if (b.age >= b.fireDur) { b.state = 'fade'; b.age = 0; }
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
          if (!isFeed && dist < (g.halfW + tofuVisHW * 0.75)) {
            g.checked = true;
            applyPhysicalTofuSlice(layout, tofuU >= g.laneU ? -1 : 1, 0.34, true);
            if (phase !== 'play') return;
          } else if (!g.grazed && !isFeed && dist < (g.halfW + tofuVisHW + 0.14)) {
            g.grazed = true;
            grazeCount++;
            grazeFlash = 1.0;
            grazeBannerT = 0.78;
            audio.play('tofu_graze', 0.85, 1.15);
          }
        }
        if (g.v >= 1.12) { dodgeCount++; grids.splice(i, 1); }
      }
    } else if (phase === 'sliced') {
      phaseT += step;
    } else if (phase === 'victory') {
      phaseT += step;
      if (phaseT < 0.65) {
        victoryPhase = 0;
      } else if (phaseT < 1.32) {
        victoryPhase = 1;
        if (phaseT >= 0.92 && !bonkTriggered) {
          bonkTriggered = true;
          hitStop = 0.08;
          flashAlpha = 0.85;
          chefLunge = 0.9;
          audio.play('chef_bonk', 0.96, 1.0);
          setTimeout(() => audio.play('base:firework', 0.86, 1.04), 240);
          juice.punch(16, 0, 1, 0.04);
          if (layout) juice.burst(layout.w * 0.5, layout.chefHeadY, 44, ['#FFFFFF', '#FEF08A', '#FB7185', '#38BDF8'], 280, 5);
        }
      } else {
        victoryPhase = 2;
      }
    }
  }

  function boardCoord(u, v, boardTopY, boardBotY, topHW, botHW, cx) {
    const y = boardTopY + (boardBotY - boardTopY) * v;
    const hw = topHW + (botHW - topHW) * v;
    return { x: cx + u * hw, y, hw };
  }

  function drawKitchenBackdrop(ctx, w, h) {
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
        ctx.translate(w * 0.5, h * 0.42);
        ctx.rotate(Math.sin(t * 0.9) * 0.04 * collapseAmt + collapseAmt * 0.07);
        ctx.drawImage(kitchenImg, -dw * 0.5, -dh * 0.42, dw, dh);
      } else {
        ctx.drawImage(kitchenImg, (w - dw) * 0.5, (h - dh) * 0.42, dw, dh);
      }
      ctx.restore();
    }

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
    const scale = phase === 'victory' ? 0.78 : (0.56 + progress * 0.36);
    const chefImg = phase === 'victory' ? chefShockImg : chefStoicImg;
    const cw = Math.min(w * 0.86, 245 * scale);
    const ch = chefImg && chefImg.naturalWidth ? cw * (chefImg.naturalHeight / chefImg.naturalWidth) : cw * 1.25;

    // REAL TORSO CHOPPING KINEMATICS: Rears back during wind-up, violently lunges forward & twists on cleave!!
    const lungePx = phase === 'victory'
      ? (victoryPhase === 2 ? 78 : 42)
      : (chefLunge * 22 - chefCharge * 10);
    const bodySx = phase === 'victory' ? 1 : (1 + chefLunge * 0.09 - chefCharge * 0.04);
    const bodySy = phase === 'victory' ? 1 : (1 - chefLunge * 0.08 + chefCharge * 0.05);
    const bodyRot = phase === 'victory'
      ? ((victoryPhase === 1 && bonkTriggered) ? Math.sin(t * 48) * 0.08 : 0)
      : (chefLean * 0.13);

    const chefX = cx + (phase === 'victory' ? 0 : chefLean * 12);
    const chefY = boardTopY + 18 + lungePx;
    const chefHeadY = chefY - ch * 0.82 * bodySy;
    const chefHatTopY = chefY - ch * 0.96 * bodySy;

    if (chefImg && chefImg.complete && chefImg.naturalWidth > 0) {
      ctx.save();
      ctx.translate(chefX, chefY);
      ctx.rotate(bodyRot);
      ctx.scale(bodySx, bodySy);
      ctx.drawImage(chefImg, -cw * 0.5, -ch, cw, ch);
      ctx.restore();
    }

    // Piercing Red Anime Eye-Flash Glints (`✦ ✦`) right before Chef swings down!!
    if (phase === 'play' && chefCharge > 0.55) {
      const glint = clamp((chefCharge - 0.55) / 0.45, 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(254, 202, 202, ${glint.toFixed(3)})`;
      for (const side of [-1, 1]) {
        const ex = chefX + side * cw * 0.085;
        const ey = chefHeadY + ch * 0.06;
        const r = 13 * scale * glint;
        ctx.beginPath();
        ctx.moveTo(ex - r * 1.4, ey); ctx.lineTo(ex + r * 1.4, ey);
        ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 2.6 * glint; ctx.stroke();
        ctx.beginPath(); ctx.arc(ex, ey, 3.6 * glint, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // MASSIVE GLEAMING DUAL JAPANESE CLEAVERS WITH GHOST-BLADE AFTERIMAGES & VIOLENT 155° CHOPPING ARCS!!
    if (phase !== 'victory' || victoryPhase === 0) {
      const drawChoppingCleaver = (side, armVal) => {
        const idleSway = Math.sin(t * 7.2 + side) * 0.07;
        const val = clamp(armVal, -1.15, 1.15);

        // Pivot cleanly from Chef's real Pixar wrist zone: swings HIGH overhead on wind-up -> VIOLENTLY down across chest on cleave!
        const wristX = chefX + side * cw * (0.37 + Math.max(0, val) * 0.14 - Math.max(0, -val) * 0.26);
        const wristY = chefY - ch * (0.14 + Math.max(0, val) * 0.42 - Math.max(0, -val) * 0.06);
        const baseAng = side * (0.28 + val * 0.72 + idleSway) - (val < 0 ? side * (-val * 1.12) : 0);

        const paintCleaver = (ang, alpha = 1.0, tintRed = false) => {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(wristX, wristY);
          ctx.rotate(ang);

          // Magnolia wooden handle + steel bolster
          const hg = ctx.createLinearGradient(-6 * scale, 0, 6 * scale, 0);
          hg.addColorStop(0, '#78350F'); hg.addColorStop(0.5, '#B45309'); hg.addColorStop(1, '#451A03');
          ctx.fillStyle = hg;
          roundRectPath(ctx, -6 * scale, -2, 12 * scale, 26 * scale, 3.5); ctx.fill();
          ctx.fillStyle = '#CBD5E1';
          ctx.fillRect(-7 * scale, -5 * scale, 14 * scale, 5.5 * scale);

          // Oversized gleaming steel Japanese sashimi/butcher cleaver blade!
          const bg = ctx.createLinearGradient(-12 * scale, -104 * scale, 12 * scale, 0);
          if (tintRed) {
            bg.addColorStop(0, '#FFFFFF');
            bg.addColorStop(0.45, '#FCA5A5');
            bg.addColorStop(1, 'rgba(239, 68, 68, 0.35)');
          } else {
            bg.addColorStop(0, '#FFFFFF');
            bg.addColorStop(0.45, '#F1F5F9');
            bg.addColorStop(0.85, '#94A3B8');
            bg.addColorStop(1, '#475569');
          }
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.moveTo(-8.5 * scale, -4 * scale);
          ctx.lineTo(-11.5 * scale, -92 * scale);
          ctx.quadraticCurveTo(0, -114 * scale, 10.5 * scale, -76 * scale);
          ctx.lineTo(7.5 * scale, -4 * scale);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = val > 0.45 ? '#FCA5A5' : '#FFFFFF';
          ctx.lineWidth = val > 0.45 ? 2.4 : 1.6;
          ctx.stroke();

          if (alpha > 0.9) {
            // Charging crimson energy spark at blade tip during wind-up!
            if (val > 0.45) {
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              ctx.fillStyle = '#FFFFFF';
              ctx.beginPath(); ctx.arc(0, -90 * scale, 10 * scale * val, 0, Math.PI * 2); ctx.fill();
              ctx.restore();
            }
            // Gripping Chef fist wrapped solidly around wooden handle
            const fistG = ctx.createRadialGradient(-2 * scale, 8 * scale, 2, 0, 10 * scale, 14 * scale);
            fistG.addColorStop(0, '#F1C19E'); fistG.addColorStop(0.65, '#D9966E'); fistG.addColorStop(1, '#9A5A3A');
            ctx.fillStyle = fistG;
            ctx.strokeStyle = 'rgba(120, 53, 15, 0.55)'; ctx.lineWidth = 1.3;
            ctx.beginPath(); ctx.ellipse(0, 10 * scale, 11 * scale, 10 * scale, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          }
          ctx.restore();
        };

        // High-speed steel ghost-blade afterimages during cleave & Mach-10 fury chop!!
        if (val < -0.25 || chefFuryT > 0) {
          paintCleaver(baseAng + side * 0.58, 0.24, true);
          paintCleaver(baseAng + side * 0.30, 0.42, true);
        }
        paintCleaver(baseAng, 1.0, false);
      };
      drawChoppingCleaver(-1, leftArm);
      drawChoppingCleaver(1, rightArm);
    }

    // CURVED ANIME SWORD-SLASH CRESCENT ARCS (`刀气弧光`) WHIPPING DOWN FROM CHEF'S CLEAVERS!!
    for (const arc of slashArcs) {
      const a = clamp(arc.life / arc.maxLife, 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(chefX, boardTopY + 12);
      ctx.scale(arc.side, 1);
      ctx.strokeStyle = `rgba(239, 68, 68, ${(a * 0.72).toFixed(3)})`;
      ctx.lineWidth = 22 * a;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-cw * 0.15, -36 * scale, cw * 0.72, -0.85, 0.75);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 255, 255, ${(a * 0.96).toFixed(3)})`;
      ctx.lineWidth = 8 * a;
      ctx.stroke();
      ctx.restore();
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

    ctx.strokeStyle = 'rgba(255, 247, 237, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, boardTopY + 1); ctx.lineTo(w, boardTopY + 1); ctx.stroke();

    ctx.fillStyle = 'rgba(15, 10, 6, 0.32)';
    ctx.beginPath();
    ctx.moveTo(cx - topHW - 8, boardTopY);
    ctx.lineTo(cx + topHW + 8, boardTopY);
    ctx.lineTo(cx + botHW + 16, boardBotY);
    ctx.lineTo(cx - botHW - 16, boardBotY);
    ctx.closePath(); ctx.fill();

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

    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.11)';
    ctx.lineWidth = 1.5;
    for (let u = -0.8; u <= 0.81; u += 0.2) {
      const p0 = boardCoord(u, 0, boardTopY, boardBotY, topHW, botHW, cx);
      const p1 = boardCoord(u, 1, boardTopY, boardBotY, topHW, botHW, cx);
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
    }
    const scrollOff = (t * 0.65) % 0.25;
    for (let v = scrollOff; v < 1.05; v += 0.25) {
      const p = boardCoord(0, v, boardTopY, boardBotY, topHW, botHW, cx);
      ctx.fillStyle = 'rgba(255, 247, 237, 0.09)';
      ctx.fillRect(p.x - p.hw, p.y, p.hw * 2, 12);
    }
    for (const tr of trails) {
      const p = boardCoord(tr.u, tr.v, boardTopY, boardBotY, topHW, botHW, cx);
      ctx.fillStyle = `rgba(255, 255, 255, ${(tr.life * 0.26).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, Math.max(5, 16 * (tr.wr ?? 1)), 6, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(92, 42, 12, 0.62)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - topHW, boardTopY); ctx.lineTo(cx - botHW, boardBotY);
    ctx.moveTo(cx + topHW, boardTopY); ctx.lineTo(cx + botHW, boardBotY);
    ctx.stroke();

    for (const pr of props) {
      if (pr.v < 0.05) continue;
      const p = boardCoord(pr.side * 1.18, clamp(pr.v, 0.05, 1.1), boardTopY, boardBotY, topHW, botHW, cx);
      const sc = 0.44 + pr.v * 0.78;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(sc, sc);
      const slide = pr.sliced ? Math.min(28, pr.splitT * 95) : 0;
      const tilt = pr.sliced ? pr.splitDir * Math.min(0.85, pr.splitT * 2.8) : 0;

      ctx.fillStyle = 'rgba(15, 10, 6, 0.34)';
      ctx.beginPath(); ctx.ellipse(0, 3, 16, 5.5, 0, 0, Math.PI * 2); ctx.fill();

      if (pr.kind === 'bottle') {
        const bbg = ctx.createLinearGradient(-12, 0, 12, 0);
        bbg.addColorStop(0, '#1C0F08'); bbg.addColorStop(0.45, '#4A2512'); bbg.addColorStop(1, '#1A0C06');
        ctx.fillStyle = bbg;
        roundRectPath(ctx, -12, -26, 24, 28, 5); ctx.fill();
        ctx.fillStyle = '#FEF3C7'; ctx.fillRect(-9, -20, 18, 13);
        ctx.fillStyle = '#B91C1C'; ctx.fillRect(-4, -17, 8, 7);

        ctx.save();
        ctx.translate(slide * pr.splitDir, -26 + slide * 0.6);
        ctx.rotate(tilt);
        ctx.fillStyle = bbg;
        ctx.beginPath();
        ctx.moveTo(-12, 0); ctx.lineTo(-6, -24); ctx.lineTo(-5, -40);
        ctx.lineTo(5, -40); ctx.lineTo(6, -24); ctx.lineTo(12, 0);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#DC2626'; ctx.fillRect(-5.2, -41, 10.4, 7);
        ctx.fillStyle = 'rgba(255,255,255,0.34)'; ctx.fillRect(-5, -33, 2.8, 25);
        ctx.restore();
      } else {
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

  // DYNAMIC PHYSICALLY-SLICED 3D SILKEN TOFU (`wr` width ratio & `hr` height ratio shrink with every cut!!)
  function draw3DTofuCube(ctx, x, y, baseSz, wr = 1.0, hr = 1.0, tilt = 0, squash = 0) {
    const sx = 1 + squash * 0.18;
    const sy = 1 - squash * 0.14;
    const tw = Math.max(10, baseSz * clamp(wr, 0.14, 1.0));
    const th = Math.max(16, baseSz * clamp(hr, 0.32, 1.0));
    const halfW = tw * 0.5;
    const depth = Math.min(18, baseSz * 0.32);

    ctx.save();
    ctx.translate(x, y);
    // Contact shadow scales realistically with surviving Tofu width!
    ctx.fillStyle = 'rgba(67, 20, 7, 0.34)';
    ctx.beginPath(); ctx.ellipse(0, 6, halfW * 1.15 * sx, Math.max(4, baseSz * 0.16), 0, 0, Math.PI * 2); ctx.fill();

    ctx.rotate(tilt);
    ctx.scale(sx, sy);

    // Top face
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-halfW, -th);
    ctx.lineTo(-halfW + Math.min(halfW * 0.4, depth * 0.42), -th - depth * 0.70);
    ctx.lineTo(halfW - Math.min(halfW * 0.4, depth * 0.42), -th - depth * 0.70);
    ctx.lineTo(halfW, -th);
    ctx.closePath(); ctx.fill();

    // Front creamy silken face
    const fg = ctx.createLinearGradient(0, -th, 0, 0);
    fg.addColorStop(0, '#FFFDF7');
    fg.addColorStop(0.65, '#F5F0E6');
    fg.addColorStop(1, '#E7DEC8');
    ctx.fillStyle = fg;
    roundRectPath(ctx, -halfW, -th, tw, th, Math.min(4, halfW * 0.35));
    ctx.fill();

    // Gleaming freshly-sliced crimson-white cross-section edge when recently cut!
    if (cutFlashT > 0 && lastCutSide !== 0) {
      const a = clamp(cutFlashT / 0.36, 0, 1);
      ctx.fillStyle = `rgba(251, 113, 133, ${(a * 0.65).toFixed(3)})`;
      const edgeX = lastCutSide < 0 ? -halfW : (halfW - 3.5);
      ctx.fillRect(edgeX, -th + 1, 3.5, th - 2);
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-halfW + 2, -th + 2); ctx.lineTo(halfW - 2, -th + 2); ctx.stroke();

    // Adorable expressive eyes that squeeze closer & look wider/panicked as you get shaved into a thin sliver!!
    const eyeSpan = Math.max(3.2, Math.min(halfW * 0.38, 10));
    const eyeR = tw < 18 ? 2.0 : (getRemainPct() <= 35 ? 3.2 : 2.7);
    const lookX = clamp(tofuVx * 1.4, -Math.min(3.5, halfW * 0.25), Math.min(3.5, halfW * 0.25));

    if (getRemainPct() <= 35 && phase === 'play') {
      // Hilarious wide-eyed panicking sliver face (`O_O`)!!
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#1E293B'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(-eyeSpan + lookX, -th * 0.50, eyeR + 1.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(eyeSpan + lookX, -th * 0.50, eyeR + 1.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1E293B';
      ctx.beginPath(); ctx.arc(-eyeSpan + lookX, -th * 0.50, 1.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(eyeSpan + lookX, -th * 0.50, 1.4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#1E293B';
      ctx.beginPath(); ctx.arc(-eyeSpan + lookX, -th * 0.48, eyeR, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(eyeSpan + lookX, -th * 0.48, eyeR, 0, Math.PI * 2); ctx.fill();
      if (tw >= 20) {
        ctx.strokeStyle = '#1E293B'; ctx.lineWidth = 1.9; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-eyeSpan * 1.45 + lookX, -th * 0.62); ctx.lineTo(-eyeSpan * 0.55 + lookX, -th * 0.56);
        ctx.moveTo(eyeSpan * 1.45 + lookX, -th * 0.62); ctx.lineTo(eyeSpan * 0.55 + lookX, -th * 0.56);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  function drawLaserBeamsAndGrids(ctx, w, h, boardTopY, boardBotY, topHW, botHW) {
    const cx = w * 0.5;
    const tofuV = TOFU_V;
    const tofuPlane = boardCoord(0, tofuV, boardTopY, boardBotY, topHW, botHW, cx);

    for (const g of grids) {
      const p = boardCoord(g.laneU, clamp(g.v, 0, 1.15), boardTopY, boardBotY, topHW, botHW, cx);
      const gw = g.halfW * 2 * p.hw;
      const gh = gw * 0.94;
      const depth = gw * 0.32;
      const dxOff = (cx - p.x) * 0.18;

      ctx.save();
      ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
      ctx.fillRect(p.x - gw * 0.52, p.y - 7, gw * 1.04, 14);

      const x0 = p.x - gw * 0.5, y0 = p.y - gh;
      const bx0 = x0 + dxOff, by0 = y0 - depth;

      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(bx0, by0, gw * 0.92, gh * 0.92);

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
      ctx.globalAlpha = 0.62;
      ctx.lineWidth = 1.8;
      const corners = [[x0, y0, bx0, by0], [x0 + gw, y0, bx0 + gw * 0.92, by0], [x0, p.y, bx0, by0 + gh * 0.92], [x0 + gw, p.y, bx0 + gw * 0.92, by0 + gh * 0.92]];
      for (const [ax, ay, bx, by] of corners) {
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      }
      ctx.restore();
    }

    for (const b of beams) {
      if (b.age < 0) continue;
      const pHit = boardCoord(b.hitU, tofuV, boardTopY, boardBotY, topHW, botHW, cx);
      const pTop = b.isPillar ? { x: pHit.x, y: 0 } : { x: cx + b.topU * (w * 0.58), y: 0 };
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
    const tofuSz = Math.min(58, w * 0.148);

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 1. JAPANESE KITCHEN BACKDROP
    drawKitchenBackdrop(ctx, w, h);

    // 2. DYNAMIC CHOPPING MASTER CHEF + ARTICULATED CLEAVER ARMS + BLADE SLASH ARCS!
    const chefInfo = drawMasterChef(ctx, w, h, boardTopY);

    // 3. HINOKI CUTTING BOARD + DESTRUCTIBLE SAKE BOTTLES & BOWLS
    drawCuttingBoardAndProps(ctx, w, h, boardTopY, boardBotY, topHW, botHW);

    // 4. PHYSICALLY SHEARED TOFU SLABS & DICED CUBES FLYING OFF BOARD (Even while still alive!!)
    for (const c of tofuChunks) {
      ctx.save();
      ctx.globalAlpha = clamp(c.life, 0, 1);
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = '#FFFDF7';
      ctx.strokeStyle = '#E7DEC8'; ctx.lineWidth = 1.4;
      roundRectPath(ctx, -c.w * 0.5, -c.h * 0.5, c.w, c.h, 3);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // 5. PLAYER SURVIVING 3D SILKEN TOFU BLOCK (SHRINKS WITH EVERY SLICE!)
    if (phase === 'play') {
      draw3DTofuCube(ctx, tofuPlane.x, tofuPlane.y, tofuSz, tofuWidthRatio, tofuHeightRatio, clamp(jiggle * 0.09, -0.26, 0.26), clamp(Math.abs(jiggle) * 0.12, 0, 0.35));
    } else if (phase === 'victory') {
      if (victoryPhase === 0) {
        draw3DTofuCube(ctx, cx, boardTopY + 54, tofuSz * 1.05, tofuWidthRatio, tofuHeightRatio, 0, Math.sin(t * 24) * 0.08);
      } else if (victoryPhase === 1) {
        const f = clamp((phaseT - 0.65) / 0.30, 0, 1);
        const fx = cx;
        const fy = (boardTopY + 54) + (chefInfo.chefHeadY - (boardTopY + 54)) * f;
        draw3DTofuCube(ctx, fx, fy, tofuSz * (1.05 + Math.sin(f * Math.PI) * 0.25), tofuWidthRatio, tofuHeightRatio, f * Math.PI * 2, 0.2);
      } else {
        // EXACT SURVIVING TOFU SHAPE (even a 14% razor-thin sliver!!) crowns Chef's white hat!!
        const bounce = Math.abs(Math.sin((phaseT - 1.32) * 4.5)) * Math.exp(-(phaseT - 1.32) * 1.4) * 24;
        draw3DTofuCube(ctx, cx, chefInfo.chefHatTopY + 5 - bounce, tofuSz * 0.90, tofuWidthRatio, tofuHeightRatio, 0, 0);
      }
    }

    // 6. BLAZING RED-WHITE LASER SLASHES & 3x3 DICING WIREFRAME GRID!
    if (phase === 'play') {
      drawLaserBeamsAndGrids(ctx, w, h, boardTopY, boardBotY, topHW, botHW);
    }

    // Floating physical slice callouts (`削掉 22%!`, `只剩 18% 豆腐丝!!`)
    for (const pop of slicePopups) {
      ctx.save();
      ctx.globalAlpha = clamp(pop.life / pop.maxLife * 1.4, 0, 1);
      fillFittedText(ctx, pop.text, pop.x, pop.y, 190, 17, {
        weight: 900, color: pop.color, strokeColor: 'rgba(15, 23, 42, 0.92)', strokeWidth: 4,
      });
      ctx.restore();
    }

    for (const s of sparks) {
      ctx.fillStyle = '#FEF08A';
      ctx.globalAlpha = clamp(s.life * 2, 0, 1);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    juice.draw(ctx);
    ctx.restore();

    if (grazeFlash > 0) {
      ctx.strokeStyle = `rgba(254, 240, 138, ${(grazeFlash * 0.68).toFixed(3)})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
    }
    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 7. COMPACT SINGLE-ROW TOP HUD: PROGRESS BAR + REMAINING TOFU SIZE (`剩 78% · 390g`)!!
    if (!isFeed && phase === 'play') {
      const remainPct = getRemainPct();
      const capW = Math.min(254, w * 0.72);
      const capH = 26;
      const capX = cx - capW * 0.5;
      const capY = safe.top + 4;
      roundRectPath(ctx, capX, capY, capW, capH, 13);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'; ctx.fill();
      ctx.strokeStyle = remainPct <= 30 ? 'rgba(248, 113, 113, 0.75)' : 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 1.3; ctx.stroke();

      const barX = capX + 8;
      const barY = capY + 8;
      const barW = endlessMode ? 0 : (capW - 118);
      if (!endlessMode) {
        roundRectPath(ctx, barX, barY, barW, 10, 5);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'; ctx.fill();
        const fillW = Math.max(8, barW * progress);
        const pg = ctx.createLinearGradient(barX, barY, barX + barW, barY);
        pg.addColorStop(0, '#FACC15'); pg.addColorStop(1, '#EF4444');
        roundRectPath(ctx, barX, barY, fillW, 10, 5);
        ctx.fillStyle = pg; ctx.fill();
      }
      const sizeCol = remainPct <= 30 ? '#FCA5A5' : (remainPct <= 65 ? '#FDE047' : '#FFFFFF');
      const rightTxt = endlessMode
        ? `无尽 ${runTime.toFixed(1)}s · 剩 ${remainPct}% (${getRemainGrams()}g)`
        : `剩 ${remainPct}% (${getRemainGrams()}g)`;
      fillFittedText(ctx, rightTxt, endlessMode ? cx : (capX + capW - 55), capY + 13.5, endlessMode ? capW - 14 : 102, 11.5, {
        weight: 900, color: sizeCol,
      });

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

      if (runTime < 2.4) {
        ctx.save();
        ctx.globalAlpha = clamp((2.4 - runTime) * 0.8, 0, 0.88);
        fillFittedText(ctx, '← 滑指躲刀 · 看看冲到终点还剩多大块 →', cx, safe.bottom - 26, w - 32, 13.5, {
          weight: 900, color: '#FFFFFF', strokeColor: 'rgba(15,23,42,0.78)', strokeWidth: 3.5,
        });
        ctx.restore();
      }
    }

    // 8. CLEAN RESULT / VICTORY OVERLAY ON CUTTING BOARD!
    const btnCy = opts.btnCy ?? (safe.bottom - 52);
    let endlessBtn = null;

    if (!isFeed && phase === 'sliced') {
      const titleY = Math.min(btnCy - 140, boardTopY + 108);
      fillFittedText(ctx, '被砍成豆腐渣!', cx, titleY, w - 44, 36, {
        weight: 900, color: '#FEE2E2', strokeColor: 'rgba(127, 29, 29, 0.92)', strokeWidth: 6.5,
      });
      const sub = endlessMode
        ? `无尽坚持 ${runTime.toFixed(1)}s · 硬抗 ${sliceCount} 刀`
        : `进度 ${Math.round(progress * 100)}% · 硬抗 ${sliceCount} 刀才散架`;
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
      const pct = getRemainPct();
      const verdict = getVictoryTitle(pct);
      const titleY = Math.min(btnCy - 154, boardTopY + 110);
      fillFittedText(ctx, verdict.head, cx, titleY, w - 40, 40, {
        weight: 900, color: '#FACC15', strokeColor: 'rgba(15,23,42,0.88)', strokeWidth: 6.5,
      });
      fillFittedText(ctx, verdict.tag, cx, titleY + 44, w - 36, 16.5, {
        weight: 900, color: '#FFFFFF', strokeColor: 'rgba(15,23,42,0.82)', strokeWidth: 3.8,
      });
      fillFittedText(ctx, `极限擦刀 ${grazeCount} 次 · 最终保留 ${pct}%`, cx, titleY + 72, w - 40, 14, {
        weight: 800, color: '#FEF08A', strokeColor: 'rgba(15,23,42,0.78)', strokeWidth: 3.2,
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
    getState() {
      return { phase, phaseT, progress, remainPct: getRemainPct(), remainGrams: getRemainGrams(), sliceCount, grazeCount, dodgeCount, actIndex, endlessMode };
    },
    _forceProgress(p) { progress = clamp(p, 0, 1); runTime = progress * RUN_DURATION; },
    _forceVictory() { progress = 1; triggerVictory(); },
    _spawnShowcase(kind) {
      beams.length = 0; grids.length = 0; phase = 'play';
      if (kind === 'chop_slice') {
        // Showcase Chef mid-chop lunge + curved blade arc + physically sliced Tofu slab flying off!!
        progress = 0.42; runTime = 11.0; actIndex = 1; actBannerT = 0;
        tofuU = 0.14; tofuTargetU = 0.14;
        tofuWidthRatio = 1.0; tofuHeightRatio = 1.0; invulnT = 0;
        leftArm = -1.1; leftTargetArm = -1.0; rightArm = 0.95; rightTargetArm = 0.95;
        chefLunge = 0.95; chefLean = 0.65; chefCharge = 0.85;
        spawnChefSlashArc(-1, false);
        beams.push({ topU: -0.58, hitU: 0.04, halfW: 0.082, state: 'fire', age: 0.03, teleDur: 0.7, fireDur: 0.6, fadeDur: 0.3, checked: true, grazed: false, isPillar: false, telePlayed: true, firePlayed: true });
        applyPhysicalTofuSlice({ w: 390, h: 844, tofuX: 225, tofuY: 650 }, -1, 0.34, false);
        hitStop = 0;
        nextWaveT = 5.0;
      } else if (kind === 'thin_sliver_victory') {
        // Showcase surviving 5 slashes as a hilarious 18% thin Tofu sliver crowning Chef's white hat!!
        progress = 1.0; tofuWidthRatio = 0.22; tofuHeightRatio = 0.82; sliceCount = 5; grazeCount = 6;
        triggerVictory();
        phaseT = 1.85; victoryPhase = 2; bonkTriggered = true;
      } else if (kind === 'fury_grid') {
        progress = 0.50; runTime = 13.0; actIndex = 2; actBannerT = 0.9;
        tofuU = 0.48; tofuTargetU = 0.48; tofuWidthRatio = 0.54; tofuHeightRatio = 0.90; sliceCount = 2;
        chefFuryT = 1.2;
        grids.push({ laneU: -0.18, halfW: 0.32, v: 0.46, speed: 0.04, checked: false, grazed: false });
        nextWaveT = 5.0;
      }
    },
  };
}
