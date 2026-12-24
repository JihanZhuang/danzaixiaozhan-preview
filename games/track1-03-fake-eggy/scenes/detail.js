import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, HUNTERS } from '../../../shared/assets.js';
import {
  roundRectPath,
  hitRect,
  drawSprite,
  drawBadge,
  drawSoundButton,
  createJuice,
  drawResultCard,
} from '../../../shared/canvas-ui.js';

const HERO_POOL = ['yellow', 'red', 'pink', 'blue'];
const BOSS_ROTATION = ['clown', 'eileen', 'catgirl', 'elephant'];
const RING_GAP = 112;
const MAX_VISIBLE_RINGS = 4; // Active ring + 2 upcoming + 1 soft-faded horizon ring (zero 12-layer clutter!)
const MAX_HEARTS = 3;
const FEVER_REQ = 9;
const FEVER_DURATION = 3.2;

// 4 Flashy Neon Tower Color Chapters (single unified glossy safe color per ring for 0.1s readability!)
const CHAPTER_PALETTES = [
  {
    bgTop: '#090d22',
    bgMid: '#18143c',
    bgBot: '#0a0e24',
    pillar: '#1E293B',
    pillarHi: '#334155',
    accent: '#38BDF8',
    safeTop: '#38BDF8',
    safeSide: '#0284C7',
    safeRim: 'rgba(224, 242, 254, 0.75)',
  },
  {
    bgTop: '#160724',
    bgMid: '#2e104c',
    bgBot: '#130824',
    pillar: '#2E1065',
    pillarHi: '#4C1D95',
    accent: '#F472B6',
    safeTop: '#F472B6',
    safeSide: '#BE185D',
    safeRim: 'rgba(252, 231, 243, 0.75)',
  },
  {
    bgTop: '#061a1c',
    bgMid: '#0d3330',
    bgBot: '#07171c',
    pillar: '#134E4A',
    pillarHi: '#115E59',
    accent: '#34D399',
    safeTop: '#34D399',
    safeSide: '#047857',
    safeRim: 'rgba(209, 250, 229, 0.75)',
  },
  {
    bgTop: '#1c0c08',
    bgMid: '#3b1510',
    bgBot: '#170a18',
    pillar: '#3F1D2B',
    pillarHi: '#701A3C',
    accent: '#FBBF24',
    safeTop: '#FBBF24',
    safeSide: '#B45309',
    safeRim: 'rgba(254, 249, 195, 0.78)',
  },
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function hunterShort(id) {
  for (let i = 0; i < HUNTERS.length; i++) {
    if (HUNTERS[i].id === id) return HUNTERS[i].short;
  }
  return '追捕者';
}

export function createDetail(progress, bridge) {
  const audio = progress._audio || (progress._audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_pose'], ['eggies', 'yellow_std'], ['eggies', 'yellow_sit'],
    ['eggies', 'red_cheer'], ['eggies', 'red_angry'], ['eggies', 'red_sit'],
    ['eggies', 'pink_pose'], ['eggies', 'pink_std'], ['eggies', 'pink_sit'],
    ['eggies', 'blue_pose'], ['eggies', 'blue_std'], ['eggies', 'blue_sit'],
    ['props', 'prop_fish'],
    ['hunters', 'clown'],
    ['hunters', 'eileen'],
    ['hunters', 'catgirl'],
    ['hunters', 'elephant'],
  ]);

  let W = 390;
  let H = 844;
  let layoutReady = false;
  let t = 0;

  // Responsive 2.5D Tower Metrics (centered in natural hand-eye focal zone!)
  let cx = 195;
  let anchorY = 320;
  let colHalfW = 35;
  let ringRx = 148;
  let ringRy = 50;
  let innerRx = 39;
  let innerRy = 13;
  const RING_DEPTH = 18;

  // Game State: 'play' | 'ko' | 'result'
  let phase = 'play';
  let phaseTimer = 0;
  let heroId = 'yellow';
  let hearts = MAX_HEARTS;
  let score = 0;
  let floorsCleared = 0;
  let maxStreak = 0;
  let bossesBlasted = 0;
  let feversTriggered = 0;
  let nextFloorToGen = 1;
  let activeChapter = 0;

  // Eggy vertical physics, tactile thumb-spin & Fever state
  let eggyWorldY = RING_GAP;
  let camWorldY = RING_GAP;
  let bounceCycle = 0; // 0..1 parabolic hop
  let holding = false;
  let smashing = false;
  let steerHoldDelay = 0;
  let holdPointerId = null;
  let keyHolding = false;
  let keySpinDir = 0;
  let lastPtX = 195;
  let touchX = 195;
  let manualSpinVel = 0;
  let hasHeldEver = false;
  let smashStreak = 0;
  let feverCharge = 0; // 0..9 continuous rings -> 3.2s Golden Invincible Meteor!
  let feverTimer = 0;
  let graceTimer = 0;
  let redFlash = 0;
  let goldFlash = 0;
  let fishSpin = 0;

  // Ring Queue & Flying Shatter Effects (flat zero-closure arrays)
  const rings = []; // { floorNum, worldY, nSectors, rot, rotSpeed, gapIdx, traps, bossId, chapter }
  const wedgeDebris = []; // { x, y, vx, vy, w, h, rot, vrot, topCol, sideCol, life }
  const bossFlys = []; // { id, x, y, vx, vy, rot, vrot, life }

  let soundRect = null;
  let resultBtnRect = null;
  let bgCacheKey = '';
  let bgGrad = null;
  let colFadeGrad = null;

  function onKeyDown(e) {
    if (!bridge.isDetailActive?.()) return;
    if (e.key === ' ' || e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      if (phase === 'play' && graceTimer <= 0) {
        keyHolding = true;
        holding = true;
        smashing = true;
        hasHeldEver = true;
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      keySpinDir = 1;
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      keySpinDir = -1;
    }
  }

  function onKeyUp(e) {
    if (e.key === ' ' || e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      keyHolding = false;
      if (holdPointerId === null) {
        holding = false;
        smashing = false;
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      keySpinDir = 0;
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
  }

  function computeTowerMetrics() {
    const safe = bridge.getSafeRect();
    cx = W * 0.5;
    // Place active ring & Eggy right in the central hand-eye focal zone (~46% height)!
    anchorY = safe.top + Math.round(clamp((safe.bottom - safe.top) * 0.46, 255, 345));
    ringRx = Math.round(clamp(W * 0.39, 130, 166));
    ringRy = Math.round(ringRx * 0.34);
    colHalfW = Math.round(clamp(ringRx * 0.24, 30, 38));
    innerRx = colHalfW + 3;
    innerRy = Math.round(innerRx * 0.34);
    if (!holding) touchX = cx;
  }

  function generateNextRing() {
    const floorNum = nextFloorToGen++;
    const worldY = floorNum * RING_GAP;
    const chapter = Math.floor((floorNum - 1) / 15) % CHAPTER_PALETTES.length;

    // Boss Floor every 15 rings: 15 小丑, 30 艾琳, 45 猫女, 60+ 疯象·莫比!
    let bossId = null;
    if (floorNum % 15 === 0) {
      const bossIdx = Math.min(BOSS_ROTATION.length - 1, Math.floor(floorNum / 15) - 1);
      bossId = floorNum >= 75
        ? BOSS_ROTATION[(Math.floor(floorNum / 15) - 1) % BOSS_ROTATION.length]
        : BOSS_ROTATION[bossIdx];
    }

    const nSectors = floorNum < 15 ? 6 : (floorNum < 40 ? 7 : 8);
    const gapIdx = bossId ? -1 : ((floorNum * 2) % nSectors);
    const traps = new Array(nSectors).fill(false);

    // Floor 1 & Boss Floors have 0 traps; Floor 2+ have 1-2 dark-crimson spiked trap sectors (trapIdx !== gapIdx)!
    if (floorNum >= 2 && !bossId) {
      let firstTrap = (floorNum * 5) % nSectors;
      if (firstTrap === gapIdx) firstTrap = (firstTrap + 2) % nSectors;
      traps[firstTrap] = true;
      if (floorNum >= 10 && (floorNum % 3 !== 0)) {
        let secondTrap = (firstTrap + Math.floor(nSectors * 0.5)) % nSectors;
        if (secondTrap === gapIdx) secondTrap = (secondTrap + 1) % nSectors;
        if (secondTrap !== gapIdx) traps[secondTrap] = true;
      }
    }

    const baseSpd = 1.18 + Math.min(0.95, floorNum * 0.012);
    const dir = floorNum % 2 === 0 ? 1 : -1;
    const initRot = floorNum === 1 ? 0.18 : ((floorNum * 0.77) % (Math.PI * 2));

    rings.push({
      floorNum,
      worldY,
      nSectors,
      rot: initRot,
      rotSpeed: dir * baseSpd,
      gapIdx,
      traps,
      bossId,
      chapter,
    });
  }

  function ensureRingsAhead() {
    while (rings.length < 8) {
      generateNextRing();
    }
  }

  function buildRun() {
    computeTowerMetrics();
    phase = 'play';
    phaseTimer = 0;
    heroId = HERO_POOL.includes(progress.selectedEggy) ? progress.selectedEggy : 'yellow';
    hearts = MAX_HEARTS;
    score = 0;
    floorsCleared = 0;
    maxStreak = 0;
    bossesBlasted = 0;
    feversTriggered = 0;
    nextFloorToGen = 1;
    activeChapter = 0;
    bgCacheKey = '';

    rings.length = 0;
    wedgeDebris.length = 0;
    bossFlys.length = 0;
    juice.clear();

    ensureRingsAhead();

    eggyWorldY = rings[0].worldY;
    camWorldY = eggyWorldY;
    bounceCycle = 0.25;
    holding = false;
    smashing = false;
    steerHoldDelay = 0;
    holdPointerId = null;
    keyHolding = false;
    keySpinDir = 0;
    touchX = cx;
    manualSpinVel = 0;
    hasHeldEver = false;
    smashStreak = 0;
    feverCharge = 0;
    feverTimer = 0;
    graceTimer = 0;
    redFlash = 0;
    goldFlash = 0;
    fishSpin = 0;
  }

  function spawnRingShatter(ring, screenY, fiery = false) {
    const pal = CHAPTER_PALETTES[ring.chapter % CHAPTER_PALETTES.length];
    const n = ring.nSectors;
    for (let k = 0; k < n; k++) {
      if (k === ring.gapIdx) continue;
      if (wedgeDebris.length >= 64) break;
      const midA = ring.rot + ((k + 0.5) * Math.PI * 2) / n;
      const wx = cx + Math.cos(midA) * ringRx * 0.68;
      const wy = screenY + Math.sin(midA) * ringRy * 0.68;
      const isTrap = ring.traps[k];

      const outVx = Math.cos(midA) * (175 + Math.random() * 140);
      const outVy = -110 - Math.random() * 130 + Math.sin(midA) * 55;

      wedgeDebris.push({
        x: wx,
        y: wy,
        vx: outVx,
        vy: outVy,
        w: 28 + Math.random() * 10,
        h: 16 + Math.random() * 6,
        rot: midA,
        vrot: (Math.cos(midA) >= 0 ? 1 : -1) * (10 + Math.random() * 8),
        topCol: fiery ? '#FDE047' : (isTrap ? '#1F0910' : pal.safeTop),
        sideCol: fiery ? '#EA580C' : (isTrap ? '#991B1B' : pal.safeSide),
        life: 0.58,
      });
    }
  }

  function isFrontSectorGap(ring) {
    if (ring.bossId || ring.gapIdx < 0) return false;
    const twoPi = Math.PI * 2;
    const step = twoPi / ring.nSectors;
    let rel = (Math.PI * 0.5 - ring.rot) % twoPi;
    if (rel < 0) rel += twoPi;
    const idx = Math.floor(rel / step) % ring.nSectors;
    return idx === ring.gapIdx;
  }

  function isFrontSectorTrap(ring) {
    if (ring.bossId) return false;
    const twoPi = Math.PI * 2;
    const step = twoPi / ring.nSectors;
    let rel = (Math.PI * 0.5 - ring.rot) % twoPi;
    if (rel < 0) rel += twoPi;
    const idx = Math.floor(rel / step) % ring.nSectors;
    if (idx === ring.gapIdx || !ring.traps[idx]) return false;

    // Generous 0.085 rad (~4.8 deg) grazing-edge forgiveness toward adjacent safe wedges / open gap!
    const localPos = rel - idx * step;
    const prevSafe = !ring.traps[(idx - 1 + ring.nSectors) % ring.nSectors];
    const nextSafe = !ring.traps[(idx + 1) % ring.nSectors];
    if (prevSafe && localPos < 0.085) return false;
    if (nextSafe && step - localPos < 0.085) return false;

    return true;
  }

  function handleGapDropTopRing() {
    if (rings.length === 0) return;
    const topRing = rings[0];
    const ringScreenY = anchorY + (topRing.worldY - camWorldY);
    const frontY = ringScreenY + (ringRy + innerRy) * 0.5;
    const pal = CHAPTER_PALETTES[topRing.chapter % CHAPTER_PALETTES.length];

    spawnRingShatter(topRing, ringScreenY, false);
    floorsCleared = topRing.floorNum;
    score += 25;
    audio.play('pop', 0.55, 1.15);
    juice.ring(cx, frontY, 92, pal.accent);
    juice.burst(cx, frontY, 10, ['#FEF08A', pal.accent, '#FFFFFF'], 185, 5);

    rings.shift();
    ensureRingsAhead();
  }

  function handleSmashTopRing() {
    if (rings.length === 0) return;
    const topRing = rings[0];
    const ringScreenY = anchorY + (topRing.worldY - camWorldY);
    const frontY = ringScreenY + (ringRy + innerRy) * 0.5;
    const hitTrap = isFrontSectorTrap(topRing);

    if (hitTrap && feverTimer <= 0) {
      // Hit a Dark-Crimson Spiked Trap Sector while normal -> costs 1 Shield Heart & knocks Eggy into safe grace bounce!
      hearts = Math.max(0, hearts - 1);
      redFlash = 1.0;
      smashStreak = 0;
      feverCharge = 0;
      holding = false;
      smashing = false;
      steerHoldDelay = 0;
      holdPointerId = null;
      keyHolding = false;
      graceTimer = 1.0;
      bounceCycle = 0.06;

      // Shatter the offending trap ring so player never gets stuck!
      spawnRingShatter(topRing, ringScreenY, false);
      floorsCleared = topRing.floorNum;
      rings.shift();
      ensureRingsAhead();
      eggyWorldY = rings[0].worldY;

      audio.play('slam', 0.88, 0.90);
      audio.play('alarm', 0.78, 1.04);
      juice.addShake(20);
      juice.burst(cx, frontY, 20, ['#EF4444', '#FCA5A5', '#FFFFFF'], 270, 7);

      if (hearts <= 0) {
        phase = 'ko';
        phaseTimer = 0;
        audio.play('fail', 0.88, 0.92);
        juice.floatText(cx, anchorY - 56, '💥 护盾耗尽 · 战绩结算!', '#FF595E', 24);
      } else {
        juice.floatText(cx, anchorY - 52, `⚡ 踩中尖刺! 护盾剩 ${hearts}❤️`, '#FF595E', 21);
      }
      return;
    }

    // --- SUCCESSFUL SMASH! ---
    const isFever = feverTimer > 0;
    spawnRingShatter(topRing, ringScreenY, isFever && hitTrap);
    floorsCleared = topRing.floorNum;
    smashStreak++;
    if (smashStreak > maxStreak) maxStreak = smashStreak;

    const pitch = 0.96 + Math.min(0.76, smashStreak * 0.055);
    audio.play('crack', 0.72, pitch);
    if (smashStreak % 2 === 1) {
      audio.play('pop', 0.62, Math.min(1.75, pitch + 0.08));
    }

    if (topRing.bossId) {
      // 15-Floor BOSS RING OBLITERATED!
      bossesBlasted++;
      score += 600;
      if (hearts < MAX_HEARTS) hearts++;

      const bName = hunterShort(topRing.bossId);
      const side = bossesBlasted % 2 === 1 ? 1 : -1;
      bossFlys.push({
        id: topRing.bossId,
        x: cx,
        y: frontY - 24,
        vx: side * 260,
        vy: -720,
        rot: 0,
        vrot: side * 15,
        life: 1.35,
      });

      // Shift Tower into flashier Neon Chapter!
      activeChapter = (activeChapter + 1) % CHAPTER_PALETTES.length;
      bgCacheKey = '';
      goldFlash = 1.0;

      audio.play('firework', 0.92, 1.02);
      audio.play('win', 0.88, 1.08);
      audio.play('fish_slap', 0.88, 1.05);
      juice.addShake(24);
      juice.ring(cx, frontY, 136, '#FFD43B');
      juice.burst(cx, frontY, 36, ['#FFD43B', '#38BDF8', '#FF7EB6', '#8CE99A'], 360, 8);
      juice.floatText(cx, anchorY - 64, `💥 砸飞${topRing.floorNum}层${bName}! +600`, '#FFD43B', 25);
    } else {
      const trapBonus = isFever && hitTrap ? 35 : 0;
      score += 25 + Math.min(85, smashStreak * 8) + trapBonus;
      juice.addShake(isFever ? 7 : 4);
      if (smashStreak % 4 === 0) {
        juice.floatText(cx + (smashStreak % 8 === 0 ? -42 : 42), frontY - 20, `🔥${smashStreak}连砸!`, '#FEF08A', 21);
      }
    }

    // Charge Continuous Smash Fever Ring!
    if (feverTimer <= 0) {
      feverCharge++;
      if (feverCharge >= FEVER_REQ) {
        feverCharge = 0;
        feverTimer = FEVER_DURATION;
        feversTriggered++;
        goldFlash = 1.0;
        audio.play('rocket', 0.9, 1.06);
        audio.play('combo', 0.88, 1.2);
        juice.addShake(16);
        juice.ring(cx, frontY, 128, '#FFD43B');
        juice.floatText(cx, anchorY - 66, '🔥 黄金无敌陨石! 无视陷阱!', '#FFD43B', 23);
      }
    }

    rings.shift();
    ensureRingsAhead();
  }

  function computeEnding() {
    if (floorsCleared >= 45) {
      return {
        title: '👑 千层塔咸鱼战神',
        badge: `☄️ 狂砸 ${floorsCleared} 层 · 轰飞 ${bossesBlasted} 大Boss!`,
        subtitle: `最高连续一指砸穿 ${maxStreak} 层 · 惊魂电梯被你干碎啦!`,
        img: assets.getEggy(heroId, 'pose'),
        accent: '#FFD43B',
      };
    }
    if (floorsCleared >= 15) {
      return {
        title: '🔥 黄金陨石破塔王',
        badge: `💥 砸穿 ${floorsCleared} 层 · 连击 ${maxStreak} 层!`,
        subtitle: '连砸9层触发黄金无敌陨石，连黑红尖刺也能一路碾碎!',
        img: assets.getProp('prop_fish'),
        accent: '#38BDF8',
      };
    }
    return {
      title: '🥚 惊魂电梯试炼生',
      badge: `✨ 突破 ${floorsCleared} 层 · ${score} 分`,
      subtitle: '左右滑屏把彩色安全区转到蛋仔脚下，按住一路狂砸!',
      img: assets.getHunter('clown'),
      accent: '#FF595E',
    };
  }

  function layout(w, h) {
    W = w;
    H = h;
    bgCacheKey = '';
    computeTowerMetrics();
    if (!layoutReady) {
      layoutReady = true;
      buildRun();
    }
  }

  function rotateVisibleRings(deltaRad) {
    const cnt = Math.min(rings.length, MAX_VISIBLE_RINGS + 2);
    for (let i = 0; i < cnt; i++) {
      rings[i].rot = (rings[i].rot + deltaRad) % (Math.PI * 2);
    }
  }

  function update(dt) {
    if (!layoutReady) layout(W, H);
    t += dt;
    redFlash = Math.max(0, redFlash - dt * 2.6);
    goldFlash = Math.max(0, goldFlash - dt * 2.4);
    juice.update(dt);

    // Update flying 2.5D wedge debris & sky-blasted Bosses
    for (let i = wedgeDebris.length - 1; i >= 0; i--) {
      const wd = wedgeDebris[i];
      wd.life -= dt;
      if (wd.life <= 0) {
        wedgeDebris[i] = wedgeDebris[wedgeDebris.length - 1];
        wedgeDebris.pop();
        continue;
      }
      wd.x += wd.vx * dt;
      wd.y += wd.vy * dt;
      wd.vy += 560 * dt;
      wd.rot += wd.vrot * dt;
    }

    for (let i = bossFlys.length - 1; i >= 0; i--) {
      const bf = bossFlys[i];
      bf.life -= dt;
      if (bf.life <= 0) {
        bossFlys[i] = bossFlys[bossFlys.length - 1];
        bossFlys.pop();
        continue;
      }
      bf.x += bf.vx * dt;
      bf.y += bf.vy * dt;
      bf.vy += 420 * dt;
      bf.rot += bf.vrot * dt;
    }

    // Rotate ONLY the focused rings + apply smooth tactile thumb-flick momentum!
    if (keySpinDir !== 0) {
      rotateVisibleRings(keySpinDir * 3.1 * dt);
    }
    if (Math.abs(manualSpinVel) > 0.02) {
      rotateVisibleRings(manualSpinVel * dt);
      manualSpinVel *= Math.exp(-9.5 * dt);
    }
    const rotCount = Math.min(rings.length, MAX_VISIBLE_RINGS + 2);
    // While player actively steers horizontally before smashing, gently damp auto-spin so thumb control feels 1:1!
    const autoSpinScale = (holding && !smashing) ? 0.35 : 1.0;
    for (let i = 0; i < rotCount; i++) {
      rings[i].rot = (rings[i].rot + rings[i].rotSpeed * autoSpinScale * dt) % (Math.PI * 2);
    }

    if (phase === 'ko') {
      phaseTimer += dt;
      bounceCycle = Math.min(1, bounceCycle + dt * 1.4);
      if (phaseTimer >= 1.0) {
        phase = 'result';
      }
      return;
    }

    if (phase !== 'play') return;

    if (graceTimer > 0) {
      graceTimer = Math.max(0, graceTimer - dt);
    }
    if (feverTimer > 0) {
      feverTimer = Math.max(0, feverTimer - dt);
    }

    if (holding && !smashing && graceTimer <= 0) {
      steerHoldDelay -= dt;
      if (steerHoldDelay <= 0) {
        smashing = true;
      }
    }

    const activeSmash = holding && smashing && graceTimer <= 0;
    const topTargetY = rings.length > 0 ? rings[0].worldY : eggyWorldY;

    if (activeSmash) {
      // Hold-to-Smash Salted-Fish Meteor Descent! (scaled to RING_GAP = 112 for ~7.2 rings/s!)
      const smashSpeed = (feverTimer > 0 ? 1.65 : 1.0) * 810;
      fishSpin += (feverTimer > 0 ? 24 : 16) * dt;
      bounceCycle = 0;
      eggyWorldY += smashSpeed * dt;

      // Smash every ring crossed during this frame
      while (rings.length > 0 && eggyWorldY >= rings[0].worldY && phase === 'play' && holding && smashing && graceTimer <= 0) {
        handleSmashTopRing();
      }
    } else {
      smashStreak = 0;
      if (feverTimer <= 0 && feverCharge > 0) {
        feverCharge = Math.max(0, feverCharge - dt * 3.8);
      }

      if (eggyWorldY < topTargetY - 1.5) {
        // Smoothly whooshing downward through an Open Gap to the next ring!
        eggyWorldY = Math.min(topTargetY, eggyWorldY + 780 * dt);
        bounceCycle = 0.05;
      } else {
        eggyWorldY = topTargetY;
        const prevBounce = bounceCycle;
        bounceCycle += dt * (graceTimer > 0 ? 2.0 : 2.55);
        if (bounceCycle >= 1) {
          bounceCycle -= 1;
          if (hasHeldEver || prevBounce < 1) {
            audio.play('boing', 0.32, 1.15);
          }
        }

        // Auto-Drop Through Open Gap when near the ring surface (even when NOT holding!)
        if (
          rings.length > 0 &&
          graceTimer <= 0 &&
          (bounceCycle < 0.22 || bounceCycle > 0.78) &&
          isFrontSectorGap(rings[0])
        ) {
          handleGapDropTopRing();
          bounceCycle = 0.05;
        }
      }

      if (!holding) {
        touchX += (cx - touchX) * (1 - Math.exp(-10 * dt));
      }
    }

    // Smooth frame-rate independent downward-tracking camera
    const desiredCamY = Math.max(camWorldY, eggyWorldY);
    camWorldY += (desiredCamY - camWorldY) * (1 - Math.exp(-20 * dt));
  }

  function pointer(type, pt) {
    if (type === 'pointerdown') {
      audio.unlock();
      if (soundRect && hitRect(pt, soundRect)) {
        audio.toggleMute();
        if (!audio.muted) audio.play('click', 0.6);
        return;
      }
      if (phase === 'result') {
        if (resultBtnRect && hitRect(pt, resultBtnRect)) {
          audio.play('click', 0.7, 1.1);
          restart();
        }
        return;
      }
      if (phase === 'play') {
        holding = true;
        holdPointerId = pt.id;
        lastPtX = pt.x;
        touchX = pt.x;
        hasHeldEver = true;
        graceTimer = 0;
        // Zero-Lag Hold-to-Smash: over any safe wedge or open gap, ignite smashing IMMEDIATELY (0ms lag)!
        // Only apply 0.14s steer forgiveness if pressing right over a spiked trap so player can swipe away!
        const dangerRightNow = rings.length > 0 && feverTimer <= 0 && isFrontSectorTrap(rings[0]);
        if (dangerRightNow) {
          smashing = false;
          steerHoldDelay = 0.14;
        } else {
          smashing = true;
          steerHoldDelay = 0;
        }
      }
    } else if (type === 'pointermove') {
      if (holding && phase === 'play' && (holdPointerId === null || pt.id === holdPointerId)) {
        const dx = pt.x - lastPtX;
        lastPtX = pt.x;
        touchX = pt.x;
        if (Math.abs(dx) > 0.4) {
          // 1:1 physical carousel drag: front wedge moves directly with player's thumb!
          rotateVisibleRings(-dx * 0.0138);
          manualSpinVel = clamp(-dx * 0.34, -5.2, 5.2);
          // While actively swiping away from a spike before diving, hold off plunge until swipe settles!
          if (!smashing && Math.abs(dx) > 4.2) {
            steerHoldDelay = Math.max(steerHoldDelay, 0.10);
          }
        }
      }
    } else if (type === 'pointerup' || type === 'pointercancel') {
      if (holdPointerId === null || pt.id === holdPointerId) {
        holdPointerId = null;
        if (!keyHolding) {
          holding = false;
          smashing = false;
        }
      }
    }
  }

  function drawWedge(ctx, ringY, a0, a1, topCol, sideCol, rimCol, isTrap, isBossRing) {
    const midA = (a0 + a1) * 0.5;
    const sinMid = Math.sin(midA);

    // 3D Extruded Outer Side Lip when wedge faces camera
    if (sinMid > -0.22) {
      ctx.fillStyle = sideCol;
      ctx.beginPath();
      ctx.ellipse(cx, ringY, ringRx, ringRy, 0, a0, a1, false);
      ctx.ellipse(cx, ringY + RING_DEPTH, ringRx, ringRy, 0, a1, a0, true);
      ctx.closePath();
      ctx.fill();
    }

    // Top 2.5D Elliptical Ring Face
    ctx.fillStyle = topCol;
    ctx.beginPath();
    ctx.ellipse(cx, ringY, ringRx, ringRy, 0, a0, a1, false);
    ctx.ellipse(cx, ringY, innerRx, innerRy, 0, a1, a0, true);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = isTrap
      ? '#EF4444'
      : (isBossRing ? '#FEF08A' : rimCol);
    ctx.lineWidth = isTrap ? 2.4 : 1.7;
    ctx.stroke();

    // Subtle glossy rim highlight arc on unified safe tiles
    if (!isTrap) {
      ctx.save();
      ctx.strokeStyle = isBossRing ? 'rgba(255, 255, 255, 0.65)' : 'rgba(255, 255, 255, 0.36)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(cx, ringY, ringRx - 4, Math.max(4, ringRy - 1.5), 0, a0 + 0.03, a1 - 0.03, false);
      ctx.stroke();
      ctx.restore();
    }

    // Spiked Hazard Teeth & ⚡ Icon on Dark-Crimson Trap Wedges!
    if (isTrap) {
      const midRx = (ringRx + innerRx) * 0.52;
      const midRy = (ringRy + innerRy) * 0.52;
      const sx = cx + Math.cos(midA) * midRx;
      const sy = ringY + sinMid * midRy;

      // 3 sharp crimson-gold spikes sticking straight up!
      ctx.fillStyle = '#EF4444';
      for (let sp = -1; sp <= 1; sp++) {
        const sa = midA + sp * 0.14;
        const px = cx + Math.cos(sa) * midRx;
        const py = ringY + Math.sin(sa) * midRy;
        ctx.beginPath();
        ctx.moveTo(px - 5, py + 1);
        ctx.lineTo(px, py - 12);
        ctx.lineTo(px + 5, py + 1);
        ctx.closePath();
        ctx.fill();
      }

      if (sinMid > 0.15) {
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚡', sx, sy + 1);
      }
    }
  }

  function getRingDepthAlpha(idx) {
    if (idx <= 1) return 1.0;
    if (idx === 2) return 0.86;
    return 0.38;
  }

  function drawTowerAndRings(ctx, w, h) {
    const pal = CHAPTER_PALETTES[activeChapter % CHAPTER_PALETTES.length];
    const key = `${w}|${h}|${activeChapter}`;
    if (key !== bgCacheKey) {
      bgCacheKey = key;
      bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, pal.bgTop);
      bgGrad.addColorStop(0.5, pal.bgMid);
      bgGrad.addColorStop(1, pal.bgBot);

      colFadeGrad = ctx.createLinearGradient(0, 0, 0, 78);
      colFadeGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      colFadeGrad.addColorStop(1, pal.bgBot);
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Strictly cap visible rings to MAX_VISIBLE_RINGS (4 bold, well-spaced rings — zero clutter!)
    let maxVisIdx = -1;
    const cap = Math.min(rings.length, MAX_VISIBLE_RINGS);
    for (let i = 0; i < cap; i++) {
      const sy = anchorY + (rings[i].worldY - camWorldY);
      if (sy - ringRy > h + 30) break;
      maxVisIdx = i;
    }

    const lastRingY = maxVisIdx >= 0
      ? Math.min(h, anchorY + (rings[maxVisIdx].worldY - camWorldY) + 78)
      : h;

    // --- PASS 1: Back Halves of the 4 Focused Rings (behind Central Column!) ---
    for (let i = maxVisIdx; i >= 0; i--) {
      const r = rings[i];
      const ryScreen = anchorY + (r.worldY - camWorldY);
      if (ryScreen + ringRy < -30) continue;
      const rPal = CHAPTER_PALETTES[r.chapter % CHAPTER_PALETTES.length];
      const step = (Math.PI * 2) / r.nSectors;

      ctx.save();
      ctx.globalAlpha = getRingDepthAlpha(i);
      for (let k = 0; k < r.nSectors; k++) {
        if (k === r.gapIdx) continue; // Open Drop-Through Gap sector!
        const a0 = r.rot + k * step + 0.028;
        const a1 = r.rot + (k + 1) * step - 0.028;
        if (Math.sin((a0 + a1) * 0.5) < 0) {
          const isTrap = r.traps[k];
          const topCol = r.bossId ? '#FACC15' : (isTrap ? '#1A060D' : rPal.safeTop);
          const sideCol = r.bossId ? '#B45309' : (isTrap ? '#7F1D1D' : rPal.safeSide);
          drawWedge(ctx, ryScreen, a0, a1, topCol, sideCol, rPal.safeRim, isTrap, !!r.bossId);
        }
      }
      ctx.restore();
    }

    // --- PASS 2: Central Haunted-Castle Stone Elevator Column (fades cleanly into abyss below 4th ring!) ---
    ctx.save();
    ctx.fillStyle = pal.pillar;
    ctx.fillRect(cx - colHalfW, 0, colHalfW * 2, lastRingY);

    ctx.fillStyle = pal.pillarHi;
    ctx.fillRect(cx - colHalfW + 5, 0, 11, lastRingY);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(cx + colHalfW - 10, 0, 10, lastRingY);

    const brickStep = 56;
    const offset = -(camWorldY % brickStep);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 1.5;
    for (let y = offset; y < lastRingY; y += brickStep) {
      ctx.beginPath();
      ctx.moveTo(cx - colHalfW, y);
      ctx.lineTo(cx + colHalfW, y);
      ctx.stroke();

      const courseNum = Math.round((y - offset + camWorldY) / brickStep);
      if (courseNum % 2 === 0 && y + 38 < lastRingY) {
        ctx.fillStyle = feverTimer > 0 ? 'rgba(253, 224, 71, 0.35)' : 'rgba(56, 189, 248, 0.16)';
        roundRectPath(ctx, cx - 8, y + 14, 16, 24, 8);
        ctx.fill();
      }
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - colHalfW, 0);
    ctx.lineTo(cx - colHalfW, lastRingY);
    ctx.moveTo(cx + colHalfW, 0);
    ctx.lineTo(cx + colHalfW, lastRingY);
    ctx.stroke();

    // Cached abyss fade cap at bottom of visible column (zero per-frame createLinearGradient!)
    if (lastRingY < h && colFadeGrad) {
      ctx.save();
      ctx.translate(0, lastRingY - 70);
      ctx.fillStyle = colFadeGrad;
      ctx.fillRect(cx - colHalfW - 4, 0, colHalfW * 2 + 8, 80);
      ctx.restore();
    }
    ctx.restore();

    // --- PASS 3: Front Halves of the 4 Focused Rings + Perched 15-Floor Bosses! ---
    for (let i = maxVisIdx; i >= 0; i--) {
      const r = rings[i];
      const ryScreen = anchorY + (r.worldY - camWorldY);
      if (ryScreen + ringRy < -30) continue;
      const rPal = CHAPTER_PALETTES[r.chapter % CHAPTER_PALETTES.length];
      const step = (Math.PI * 2) / r.nSectors;

      ctx.save();
      ctx.globalAlpha = getRingDepthAlpha(i);
      for (let k = 0; k < r.nSectors; k++) {
        if (k === r.gapIdx) continue; // Open Drop-Through Gap sector!
        const a0 = r.rot + k * step + 0.028;
        const a1 = r.rot + (k + 1) * step - 0.028;
        if (Math.sin((a0 + a1) * 0.5) >= 0) {
          const isTrap = r.traps[k];
          const topCol = r.bossId ? '#FACC15' : (isTrap ? '#1A060D' : rPal.safeTop);
          const sideCol = r.bossId ? '#B45309' : (isTrap ? '#991B1B' : rPal.safeSide);
          drawWedge(ctx, ryScreen, a0, a1, topCol, sideCol, rPal.safeRim, isTrap, !!r.bossId);
        }
      }

      if (r.bossId) {
        const bossY = ryScreen + (ringRy + innerRy) * 0.5 - 26;
        const bx = cx + Math.sin(t * 4 + r.floorNum) * 28;
        drawSprite(ctx, assets.getHunter(r.bossId), bx, bossY, 88, 96, {
          rot: Math.sin(t * 7) * 0.07,
          shadow: true,
        });
        drawBadge(ctx, bx, bossY - 52, `👑 ${r.floorNum}层·${hunterShort(r.bossId)} +600`, {
          bg: 'rgba(127, 29, 29, 0.92)',
          color: '#FEF08A',
          border: '#FFD43B',
          fontSize: 11.5,
          h: 22,
          padX: 8,
        });
      }
      ctx.restore();
    }

    // --- PASS 4: Shattered Flying 2.5D Wedge Pieces & Sky-Blasted Bosses ---
    for (let i = 0; i < wedgeDebris.length; i++) {
      const wd = wedgeDebris[i];
      ctx.save();
      ctx.globalAlpha = Math.min(1, wd.life * 2.2);
      ctx.translate(wd.x, wd.y);
      ctx.rotate(wd.rot);
      ctx.fillStyle = wd.sideCol;
      roundRectPath(ctx, -wd.w * 0.5, -wd.h * 0.5 + 4, wd.w, wd.h, 5);
      ctx.fill();
      ctx.fillStyle = wd.topCol;
      roundRectPath(ctx, -wd.w * 0.5, -wd.h * 0.5, wd.w, wd.h, 5);
      ctx.fill();
      ctx.restore();
    }

    for (let i = 0; i < bossFlys.length; i++) {
      const bf = bossFlys[i];
      drawSprite(ctx, assets.getHunter(bf.id), bf.x, bf.y, 94, 104, {
        rot: bf.rot,
      });
    }
  }

  function drawHeroMeteor(ctx, w, h) {
    const activeSmash = holding && smashing && graceTimer <= 0 && phase === 'play';
    const isDroppingGap = !activeSmash && rings.length > 0 && eggyWorldY < rings[0].worldY - 2;
    const isFever = feverTimer > 0;
    const frontOffsetY = (ringRy + innerRy) * 0.5;
    const topRingFrontY = rings.length > 0
      ? anchorY + (rings[0].worldY - camWorldY) + frontOffsetY
      : anchorY + frontOffsetY;
    const baseScreenY = anchorY + (eggyWorldY - camWorldY) + frontOffsetY - 27;
    const hopOffset = (activeSmash || isDroppingGap) ? 0 : Math.sin(bounceCycle * Math.PI) * (graceTimer > 0 ? 64 : 46);
    const ey = baseScreenY - hopOffset;

    ctx.save();

    // 1. Tactile Hand-Eye Target Reticle + Direct Vertical Sightline Beam on Active Ring #1!
    if (rings.length > 0 && phase === 'play') {
      const dangerUnder = !isFever && isFrontSectorTrap(rings[0]);
      const gapUnder = isFrontSectorGap(rings[0]);
      const reticleColor = isFever ? '#FDE047' : (dangerUnder ? '#EF4444' : (gapUnder ? '#4ADE80' : '#38BDF8'));

      // Vertical laser guide linking airborne Eggy straight to its exact landing spot on Ring #1
      ctx.strokeStyle = dangerUnder
        ? 'rgba(239, 68, 68, 0.48)'
        : (gapUnder ? 'rgba(74, 222, 128, 0.55)' : 'rgba(254, 240, 138, 0.42)');
      ctx.lineWidth = (activeSmash || gapUnder) ? 3.6 : 2.2;
      ctx.setLineDash(activeSmash ? [] : [5, 5]);
      ctx.beginPath();
      ctx.moveTo(cx, ey + 18);
      ctx.lineTo(cx, topRingFrontY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Pulsing landing bullseye right on the front wedge / open gap
      const pulseR = 22 + Math.sin(t * 10) * 2.5;
      ctx.fillStyle = dangerUnder
        ? 'rgba(239, 68, 68, 0.25)'
        : (gapUnder ? 'rgba(74, 222, 128, 0.22)' : 'rgba(250, 204, 21, 0.22)');
      ctx.beginPath();
      ctx.ellipse(cx, topRingFrontY, pulseR, pulseR * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = reticleColor;
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Tactile Curved Thumb-Turn Dial Arc right under Active Ring #1 (locks hand action & visual focus together!)
      const dialY = topRingFrontY + RING_DEPTH + 18;
      const trackHalfW = ringRx * 0.72;
      ctx.strokeStyle = holding ? 'rgba(56, 189, 248, 0.55)' : 'rgba(255, 255, 255, 0.20)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - trackHalfW, dialY - 6);
      ctx.quadraticCurveTo(cx, dialY + 10, cx + trackHalfW, dialY - 6);
      ctx.stroke();

      // Live glowing thumb puck mirroring player's horizontal finger position right under Ring #1!
      const demoSway = !hasHeldEver ? Math.sin(t * 2.8) * 44 : 0;
      const normX = clamp(((holding ? touchX : cx + demoSway) - cx) / (ringRx * 0.9), -1, 1);
      const puckX = cx + normX * trackHalfW;
      const puckY = dialY - 6 + (1 - normX * normX) * 8;

      ctx.fillStyle = activeSmash ? '#FDE047' : (dangerUnder ? '#FB7185' : (gapUnder ? '#4ADE80' : '#38BDF8'));
      ctx.beginPath();
      ctx.arc(puckX, puckY, holding ? 9 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // 2. Vertical Meteor Comet Flame Tail while smashing downward!
    if (activeSmash || isFever) {
      const tailH = isFever ? 136 : 92;
      ctx.fillStyle = isFever ? 'rgba(250, 204, 21, 0.38)' : 'rgba(56, 189, 248, 0.30)';
      ctx.beginPath();
      ctx.moveTo(cx - 26, ey);
      ctx.lineTo(cx, ey - tailH);
      ctx.lineTo(cx + 26, ey);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = isFever ? 'rgba(254, 240, 138, 0.60)' : 'rgba(186, 230, 253, 0.48)';
      ctx.beginPath();
      ctx.moveTo(cx - 14, ey);
      ctx.lineTo(cx, ey - tailH * 0.7);
      ctx.lineTo(cx + 14, ey);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Circular 🔥 黄金无敌陨石环 around Eggy
    const ringR = 44;
    if (isFever) {
      const remFrac = clamp(feverTimer / FEVER_DURATION, 0, 1);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
      ctx.beginPath();
      ctx.arc(cx, ey, ringR + 6 + Math.sin(t * 18) * 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, ey, ringR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * remFrac);
      ctx.stroke();
    } else if (feverCharge > 0.05) {
      const frac = clamp(feverCharge / FEVER_REQ, 0, 1);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, ey, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(cx, ey, ringR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * frac);
      ctx.stroke();
    }

    // 4. Hero Eggy Sprite (scaled up to 76x76 for clear central presence!)
    let scaleX = 1;
    let scaleY = 1;
    if (isDroppingGap) {
      scaleX = 0.95;
      scaleY = 1.06;
    } else if (!activeSmash && bounceCycle < 0.14) {
      const sq = (0.14 - bounceCycle) / 0.14;
      scaleX = 1 + sq * 0.18;
      scaleY = 1 - sq * 0.16;
    } else if (activeSmash) {
      scaleX = 0.92;
      scaleY = 1.1;
    }

    const pose = phase === 'ko' ? 'sit' : (activeSmash && heroId === 'red' ? 'angry' : 'pose');
    const blinkAlpha = graceTimer > 0 && Math.floor(t * 16) % 2 === 0 ? 0.55 : 1;
    drawSprite(ctx, assets.getEggy(heroId, pose), cx, ey, 76, 76, {
      scaleX,
      scaleY,
      rot: activeSmash ? Math.sin(t * 28) * 0.14 : 0,
      alpha: blinkAlpha,
      shadow: !(activeSmash || isDroppingGap),
    });

    // Spinning Salted-Fish Meteor Blades when holding or in Fever!
    if (activeSmash || isFever) {
      const bladeCount = isFever ? 2 : 1;
      for (let b = 0; b < bladeCount; b++) {
        const ang = fishSpin + b * Math.PI;
        drawSprite(
          ctx,
          assets.getProp('prop_fish'),
          cx + Math.cos(ang) * 42,
          ey + Math.sin(ang) * 20,
          46,
          46,
          { rot: ang + 1.2 },
        );
      }
    }
    ctx.restore();

    // 5. Right-at-Focus Finger Cue before first hold (docked cleanly under the active ring, not disconnected!)
    const safe = bridge.getSafeRect();
    if (phase === 'play' && !hasHeldEver) {
      const cueY = Math.min(safe.bottom - 38, topRingFrontY + 62);
      const swayX = cx + Math.sin(t * 2.8) * 32;
      ctx.save();
      ctx.font = '700 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('👆', swayX, cueY - 22);

      drawBadge(ctx, cx, cueY + 6, '◀ 滑向缺口秒落 · 按住彩块狂砸 ▶', {
        bg: 'rgba(15, 23, 42, 0.90)',
        color: '#FEF08A',
        border: 'rgba(255, 212, 59, 0.65)',
        fontSize: 13,
        h: 28,
        padX: 12,
      });
      ctx.restore();
    } else if (isFever && phase === 'play') {
      drawBadge(ctx, cx, safe.bottom - 24, `🔥 黄金无敌陨石 ${feverTimer.toFixed(1)}s · 陷阱全碾碎!`, {
        bg: 'rgba(161, 98, 7, 0.92)',
        color: '#FEF08A',
        border: '#FFD43B',
        fontSize: 13,
        h: 28,
        padX: 12,
      });
    }
  }

  function drawHud(ctx, w) {
    const safe = bridge.getSafeRect();
    const y = safe.top + 22;
    const pillH = 32;

    // 1. Floor & Next Boss Progress Pill (Left)
    const floorW = 86;
    const floorX = safe.left;
    const bossProg = (floorsCleared % 15) / 15;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    roundRectPath(ctx, floorX, y - pillH * 0.5, floorW, pillH, 16);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Mini 15-floor Boss progress bar inside floor pill
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    roundRectPath(ctx, floorX + 10, y + pillH * 0.5 - 7, floorW - 20, 4, 2);
    ctx.fill();
    ctx.fillStyle = '#FFD43B';
    roundRectPath(ctx, floorX + 10, y + pillH * 0.5 - 7, Math.max(4, (floorW - 20) * bossProg), 4, 2);
    ctx.fill();

    ctx.fillStyle = '#FFD43B';
    ctx.font = '900 13px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`🏰 ${floorsCleared}层`, floorX + floorW * 0.5, y - 3);

    // 4. Sound Button (Far Right)
    const soundCx = safe.right - 22;
    soundRect = drawSoundButton(ctx, soundCx, y, audio.muted);

    // Middle span for Score + 3 Shield Hearts
    const spanL = floorX + floorW + 6;
    const spanR = soundCx - 28;

    // 3. 3 Shield Hearts Pill (Right-Center): ❤️❤️❤️
    const heartsW = 74;
    const heartsX = spanR - heartsW;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    roundRectPath(ctx, heartsX, y - pillH * 0.5, heartsW, pillH, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.font = '700 14px system-ui, sans-serif';
    for (let i = 0; i < MAX_HEARTS; i++) {
      ctx.globalAlpha = i < hearts ? 1 : 0.25;
      ctx.fillText('❤️', heartsX + 15 + i * 22, y + 1);
    }
    ctx.globalAlpha = 1;

    // 2. Score Pill (Center)
    const scoreX = spanL;
    const scoreW = Math.max(78, heartsX - 6 - scoreX);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    roundRectPath(ctx, scoreX, y - pillH * 0.5, scoreW, pillH, 16);
    ctx.fill();
    ctx.strokeStyle = feverTimer > 0 ? '#FFD43B' : 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 13px "PingFang SC", system-ui, sans-serif';
    ctx.fillText(`${score}分`, scoreX + scoreW * 0.5, y + 1, scoreW - 12);
    ctx.restore();
  }

  function draw(ctx, w, h) {
    if (!layoutReady) layout(w, h);

    ctx.save();
    juice.applyShake(ctx);
    drawTowerAndRings(ctx, w, h);
    drawHeroMeteor(ctx, w, h);
    juice.draw(ctx);
    ctx.restore();

    if (redFlash > 0.01) {
      ctx.fillStyle = `rgba(239, 68, 68, ${redFlash * 0.36})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (goldFlash > 0.01) {
      ctx.fillStyle = `rgba(253, 224, 71, ${goldFlash * 0.22})`;
      ctx.fillRect(0, 0, w, h);
    }

    drawHud(ctx, w);

    if (phase === 'result') {
      const end = computeEnding();
      const res = drawResultCard(ctx, w, h, {
        title: end.title,
        scoreText: `${score} 分`,
        badge: end.badge,
        subtitle: end.subtitle,
        img: end.img,
        accent: end.accent,
        btnLabel: '再来一局',
      });
      resultBtnRect = res.btnRect;
    } else {
      resultBtnRect = null;
    }
  }

  function restart() {
    buildRun();
  }

  function cancel() {
    holding = false;
    smashing = false;
    holdPointerId = null;
    keyHolding = false;
    keySpinDir = 0;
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
