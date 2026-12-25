import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, HUNTERS } from '../../../shared/assets.js';
import {
  drawCachedBg,
  roundRectPath,
  hitRect,
  drawSprite,
  drawBadge,
  drawSoundButton,
  createJuice,
  drawResultCard,
  createEndlessGoal,
  drawZeigarnikBar,
  drawCashOutChip,
} from '../../../shared/canvas-ui.js';

const HERO_POOL = ['yellow', 'red', 'pink', 'blue'];
const BOSS_ROTATION = ['clown', 'eileen', 'catgirl', 'elephant', 'shenzhao', 'belinda'];
const RING_GAP = 112;
const MAX_VISIBLE_RINGS = 4; // Active ring + 2 upcoming + 1 soft-faded horizon ring
const MAX_HEARTS = 3;
const FEVER_REQ = 9;
const FEVER_DURATION = 3.2;

// 4 Flashy Neon Tower Color Chapters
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
    safeRim: 'rgba(224, 242, 254, 0.78)',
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
    safeRim: 'rgba(252, 231, 243, 0.78)',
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
    safeRim: 'rgba(209, 250, 229, 0.78)',
  },
  {
    bgTop: '#1c0c08',
    bgMid: '#3b1510',
    bgBot: '#170a18',
    pillar: '#3F1D2B',
    pillarHi: '#701A3C',
    accent: '#60A5FA',
    safeTop: '#60A5FA',
    safeSide: '#1D4ED8',
    safeRim: 'rgba(219, 234, 254, 0.80)',
  },
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function normPosAngle(a) {
  const twoPi = Math.PI * 2;
  let r = a % twoPi;
  if (r < 0) r += twoPi;
  return r;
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

  const endlessGoal = createEndlessGoal(
    progress,
    't1_tower',
    350,
    ['🌱破塔学徒', '⚡流星猎手', '🔥深渊破壁王', '💎千层无双', '👑坠星魔神'],
  );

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
    ['hunters', 'shenzhao'],
    ['hunters', 'belinda'],
  ]);

  let W = 390;
  let H = 844;
  let layoutReady = false;
  let t = 0;

  // Responsive 2.5D Tower Metrics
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
  let meteorShield = 1; // 1x Meteor Flame Save Shield (recharges every 20 floors + on Boss smash!)
  let nextShieldFloor = 20;
  let voluntaryCashOut = false;
  let score = 0;
  let floorsCleared = 0;
  let maxStreak = 0;
  let bossesBlasted = 0;
  let feversTriggered = 0;
  let nextFloorToGen = 1;
  let activeChapter = 0;

  // Eggy vertical physics, 1:1 horizontal dodge, Helix Freefall Meteor & Swipe-Down Ground-Pound
  let eggyWorldY = RING_GAP;
  let camWorldY = RING_GAP;
  let bounceCycle = 0.25; // 0..1 parabolic hop (touchdown at 1.0 -> 0.0)
  let touching = false;
  let holdPointerId = null;
  let lastPtX = 195;
  let lastPtY = 420;
  let swipeAnchorX = 195;
  let swipeAnchorY = 420;
  let touchX = 195;
  let manualSpinVel = 0;
  let hasInteracted = false;

  let inFreefall = false;
  let freefallVel = 0;
  let gapStreak = 0; // 2+ consecutive gaps -> ☄️ 烈焰流星 (explodes next solid ring, even fire!)
  let meteorActive = false;
  let poundActive = false; // 👇 Swipe-Down Salted-Fish Ground-Pound!
  let smashStreak = 0;
  let feverCharge = 0; // 0..9 -> 3.2s 黄金无敌陨石!
  let feverTimer = 0;
  let graceTimer = 0;
  let redFlash = 0;
  let goldFlash = 0;
  let fishSpin = 0;

  // Ring Queue & Flying Shatter Effects
  const rings = []; // { floorNum, worldY, nSectors, rot, rotSpeed, gapIdx, extraGapIdx, traps, cooled, bossId, chapter }
  const wedgeDebris = [];
  const bossFlys = [];

  let soundRect = null;
  let cashOutRect = null;
  let resultBtnRect = null;
  let resultExtraBtnRect = null;

  function addScore(pts) {
    if (pts <= 0) return;
    score += pts;
    progress.score = Math.max(progress.score || 0, score);
    const gRes = endlessGoal.updateScore(score);
    const safe = bridge.getSafeRect();
    if (gRes.justBrokeBest) {
      audio.play('firework', 0.82, 1.15);
      juice.floatText(cx, safe.top + 92, `🏆 破最高纪录! ${score}分!`, '#FDE047', 21);
    } else if (gRes.leveledUp) {
      audio.play('win', 0.76, 1.18);
      juice.floatText(cx, safe.top + 92, `🎯 晋升 ${gRes.unlockedTitle}!`, '#38BDF8', 20);
    }
  }

  function checkShieldMilestone() {
    while (floorsCleared >= nextShieldFloor) {
      const milestone = nextShieldFloor;
      nextShieldFloor += 20;
      if (meteorShield < 1) {
        meteorShield = 1;
        audio.play('win', 0.76, 1.24);
        juice.ring(cx, anchorY, 108, '#38BDF8');
        juice.floatText(cx, anchorY - 82, `🛡️ 砸穿${milestone}层! 烈焰护盾已充能!`, '#38BDF8', 20);
      } else {
        addScore(100);
        audio.play('coin', 0.72, 1.25);
        juice.floatText(cx, anchorY - 82, `🛡️ ${milestone}层满盾赏金 +100!`, '#38BDF8', 19);
      }
    }
  }

  function isRingGap(ring, sectorIdx) {
    if (!ring || ring.bossId) return false;
    return sectorIdx === ring.gapIdx || (ring.extraGapIdx >= 0 && sectorIdx === ring.extraGapIdx);
  }

  function triggerGroundPound() {
    if (phase !== 'play' || graceTimer > 0 || poundActive || feverTimer > 0) return;
    poundActive = true;
    hasInteracted = true;
    fishSpin = 0;
    audio.play('rocket', 0.55, 1.32);
  }

  function computeTowerMetrics() {
    const safe = bridge.getSafeRect();
    cx = W * 0.5;
    anchorY = safe.top + Math.round(clamp((safe.bottom - safe.top) * 0.46, 256, 344));
    ringRx = Math.round(clamp(W * 0.39, 130, 166));
    ringRy = Math.round(ringRx * 0.34);
    colHalfW = Math.round(clamp(ringRx * 0.24, 30, 38));
    innerRx = colHalfW + 3;
    innerRy = Math.round(innerRx * 0.34);
    if (!touching) touchX = cx;
  }

  function sectorAtWorldAngle(rot, nSectors, targetWorldAng) {
    const twoPi = Math.PI * 2;
    const step = twoPi / nSectors;
    const rel = normPosAngle(targetWorldAng - rot);
    return Math.floor(rel / step) % nSectors;
  }

  function generateNextRing() {
    const floorNum = nextFloorToGen++;
    const worldY = floorNum * RING_GAP;
    const chapter = Math.floor((floorNum - 1) / 15) % CHAPTER_PALETTES.length;

    let bossId = null;
    if (floorNum % 15 === 0) {
      const bossIdx = (Math.floor(floorNum / 15) - 1) % BOSS_ROTATION.length;
      bossId = BOSS_ROTATION[bossIdx];
    }

    const nSectors = floorNum < 16 ? 6 : (floorNum < 46 ? 7 : 8);
    const step = (Math.PI * 2) / nSectors;
    const gapIdx = bossId ? -1 : ((floorNum * 2) % nSectors);
    // Dynamic chapter gap patterns: dual-gap express rings on select floors in Chapters 1 & 3+ for high-speed meteor chains!
    let extraGapIdx = -1;
    if (!bossId && floorNum >= 16 && (chapter === 1 || chapter === 3) && (floorNum % 3 === 1)) {
      extraGapIdx = (gapIdx + Math.floor(nSectors * 0.5)) % nSectors;
    }

    const traps = new Array(nSectors).fill(false);
    const cooled = new Array(nSectors).fill(false);

    // Floors 1..10 have ZERO forced auto-spin! Floors 11+ have gentle drift that pauses 100% on touch!
    let rotSpeed = 0;
    if (floorNum >= 11 && !bossId) {
      const gentleSpd = clamp(0.35 + (floorNum - 11) * 0.006, 0.35, 0.72);
      rotSpeed = (floorNum % 2 === 0 ? 1 : -1) * gentleSpd;
    }

    const prevRing = rings.length > 0 ? rings[rings.length - 1] : null;
    let initRot = 0;
    if (floorNum === 1) {
      // Floor 1 starts with a Safe Tile directly under Eggy (front = PI/2), Open Gap 1 sector to the side, AND 1 visible Flame Wedge on the other side!
      const safeFrontIdx = (gapIdx + 1) % nSectors;
      initRot = normPosAngle(Math.PI * 0.5 - (safeFrontIdx + 0.5) * step);
      const demoFireIdx = (safeFrontIdx + 2) % nSectors;
      if (demoFireIdx !== gapIdx) traps[demoFireIdx] = true;
    } else if (floorNum === 2 || (chapter === 2 && prevRing && prevRing.gapIdx >= 0 && !bossId)) {
      // Slalom staircase gap alignment (~0.42..0.52 rad shift) so players can chain rhythmic multi-layer ☄️烈焰流星!
      const prevGapWorld = prevRing ? (prevRing.rot + (prevRing.gapIdx + 0.5) * ((Math.PI * 2) / prevRing.nSectors)) : Math.PI * 0.5;
      const dir = floorNum % 2 === 0 ? 1 : -1;
      initRot = normPosAngle(prevGapWorld + dir * (floorNum === 2 ? 0.42 : 0.52) - (gapIdx + 0.5) * step);
    } else {
      initRot = normPosAngle(floorNum * 1.13 + (floorNum % 3) * 0.62);
    }

    // Place 1-2 Burning Fire Wedges (never on gapIdx/extraGapIdx, and never unfair-ambush directly under previous ring's open gap!)
    let protectedIdx = -1;
    if (prevRing && prevRing.gapIdx >= 0) {
      const prevStep = (Math.PI * 2) / prevRing.nSectors;
      const prevGapCenter = prevRing.rot + (prevRing.gapIdx + 0.5) * prevStep;
      protectedIdx = sectorAtWorldAngle(initRot, nSectors, prevGapCenter);
    }
    const frontAtInit = rotSpeed === 0 ? sectorAtWorldAngle(initRot, nSectors, Math.PI * 0.5) : -1;

    if (floorNum >= 2 && !bossId) {
      let firstTrap = (floorNum * 5 + 1) % nSectors;
      for (let tries = 0; tries < nSectors; tries++) {
        const cand = (firstTrap + tries) % nSectors;
        if (cand !== gapIdx && cand !== extraGapIdx && cand !== protectedIdx && (floorNum > 3 || cand !== frontAtInit)) {
          firstTrap = cand;
          break;
        }
      }
      if (firstTrap !== gapIdx && firstTrap !== extraGapIdx && firstTrap !== protectedIdx) {
        traps[firstTrap] = true;
      }

      if (floorNum >= 7 && (floorNum % 3 !== 0)) {
        const half = Math.floor(nSectors * 0.5);
        for (let tries = 0; tries < nSectors; tries++) {
          const cand = (firstTrap + half + tries) % nSectors;
          if (cand !== gapIdx && cand !== extraGapIdx && cand !== protectedIdx && !traps[cand]) {
            traps[cand] = true;
            break;
          }
        }
      }
    }

    rings.push({
      floorNum,
      worldY,
      nSectors,
      rot: initRot,
      rotSpeed,
      gapIdx,
      extraGapIdx,
      traps,
      cooled,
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
    meteorShield = 1;
    nextShieldFloor = 20;
    voluntaryCashOut = false;
    score = 0;
    floorsCleared = 0;
    maxStreak = 0;
    bossesBlasted = 0;
    feversTriggered = 0;
    nextFloorToGen = 1;
    activeChapter = 0;

    rings.length = 0;
    wedgeDebris.length = 0;
    bossFlys.length = 0;
    juice.clear();
    endlessGoal.reset();

    ensureRingsAhead();

    eggyWorldY = rings[0].worldY;
    camWorldY = eggyWorldY;
    bounceCycle = 0.18;
    touching = false;
    holdPointerId = null;
    touchX = cx;
    manualSpinVel = 0;
    hasInteracted = false;

    inFreefall = false;
    freefallVel = 0;
    gapStreak = 0;
    meteorActive = false;
    poundActive = false;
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
      if (isRingGap(ring, k)) continue;
      if (wedgeDebris.length >= 68) break;
      const midA = ring.rot + ((k + 0.5) * Math.PI * 2) / n;
      const wx = cx + Math.cos(midA) * ringRx * 0.68;
      const wy = screenY + Math.sin(midA) * ringRy * 0.68;
      const isTrap = ring.traps[k];
      const isCooled = ring.cooled[k];

      const outVx = Math.cos(midA) * (185 + Math.random() * 145);
      const outVy = -115 - Math.random() * 135 + Math.sin(midA) * 55;

      wedgeDebris.push({
        x: wx,
        y: wy,
        vx: outVx,
        vy: outVy,
        w: 28 + Math.random() * 10,
        h: 16 + Math.random() * 6,
        rot: midA,
        vrot: (Math.cos(midA) >= 0 ? 1 : -1) * (10 + Math.random() * 8),
        topCol: fiery ? '#FDE047' : (isTrap ? '#EA580C' : (isCooled ? '#475569' : pal.safeTop)),
        sideCol: fiery ? '#DC2626' : (isTrap ? '#991B1B' : (isCooled ? '#334155' : pal.safeSide)),
        life: 0.60,
      });
    }
  }

  function isFrontSectorGap(ring) {
    if (!ring || ring.bossId || ring.gapIdx < 0) return false;
    const twoPi = Math.PI * 2;
    const step = twoPi / ring.nSectors;
    const rel = normPosAngle(Math.PI * 0.5 - ring.rot);
    const idx = Math.floor(rel / step) % ring.nSectors;
    return isRingGap(ring, idx);
  }

  function getFrontTrapIndex(ring) {
    if (!ring || ring.bossId) return -1;
    const twoPi = Math.PI * 2;
    const step = twoPi / ring.nSectors;
    const rel = normPosAngle(Math.PI * 0.5 - ring.rot);
    const idx = Math.floor(rel / step) % ring.nSectors;
    if (isRingGap(ring, idx) || !ring.traps[idx]) return -1;

    // Generous 0.085 rad (~4.8 deg) grazing-edge forgiveness toward adjacent safe wedges / open gap!
    const localPos = rel - idx * step;
    const prevSafe = !ring.traps[(idx - 1 + ring.nSectors) % ring.nSectors];
    const nextSafe = !ring.traps[(idx + 1 + ring.nSectors) % ring.nSectors];
    if (prevSafe && localPos < 0.085) return -1;
    if (nextSafe && step - localPos < 0.085) return -1;

    return idx;
  }

  function checkAndTriggerFever(frontY) {
    if (feverTimer <= 0 && feverCharge >= FEVER_REQ) {
      feverCharge = 0;
      feverTimer = FEVER_DURATION;
      feversTriggered++;
      goldFlash = 1.0;
      poundActive = false;
      inFreefall = false;
      meteorActive = false;
      gapStreak = 0;
      audio.play('rocket', 0.90, 1.06);
      audio.play('combo', 0.88, 1.22);
      juice.hitStop(0.05);
      juice.flash('#FDE047', 0.25, 0.08);
      juice.punch(14, 0, 1, 0.028);
      juice.ring(cx, frontY, 132, '#FFD43B');
      juice.floatText(cx, anchorY - 66, '🔥 黄金无敌陨石! 烈焰全碾碎!', '#FFD43B', 23);
    }
  }

  function burnHeroOnFlame(ring, trapIdx, frontY) {
    // 1x Meteor Flame Save Shield: brushing a spike/flame blasts the entire ring apart instead of losing HP!
    if (meteorShield > 0) {
      meteorShield = 0;
      shatterSolidTopRing('shield');
      return;
    }

    hearts = Math.max(0, hearts - 1);
    redFlash = 1.0;
    smashStreak = 0;
    gapStreak = 0;
    feverCharge = 0;
    inFreefall = false;
    freefallVel = 0;
    meteorActive = false;
    poundActive = false;
    graceTimer = 0.88;
    bounceCycle = 0.08;
    eggyWorldY = ring.worldY;

    // Extinguish ONLY that single touched fire wedge into safe cooled stone (never double-burns!)
    if (trapIdx >= 0 && trapIdx < ring.traps.length) {
      ring.traps[trapIdx] = false;
      ring.cooled[trapIdx] = true;
    }

    audio.play('slam', 0.88, 0.90);
    audio.play('alarm', 0.78, 1.06);
    audio.play('boing', 0.72, 1.18);
    juice.hitStop(0.05);
    juice.flash('#EF4444', 0.28, 0.09);
    juice.punch(12, 0, -1, 0.024);
    juice.slash(cx, frontY, 0.4, 78, '#F97316', 7);
    juice.burst(cx, frontY, 22, ['#F97316', '#EF4444', '#FDE047', '#CBD5E1'], 260, 7);

    if (hearts <= 0) {
      voluntaryCashOut = false;
      phase = 'ko';
      phaseTimer = 0;
      audio.play('fail', 0.88, 0.92);
      juice.floatText(cx, anchorY - 58, '💥 烈焰灼尽 · 战绩结算!', '#FF595E', 24);
    } else {
      juice.floatText(cx, anchorY - 54, `🔥 烈焰烫脚! -1❤️ (剩${hearts}心)`, '#FF595E', 21);
    }
  }

  function passThroughOpenGap() {
    if (rings.length === 0) return;
    const topRing = rings[0];
    const ringScreenY = anchorY + (topRing.worldY - camWorldY);
    const frontY = ringScreenY + (ringRy + innerRy) * 0.5;
    const pal = CHAPTER_PALETTES[topRing.chapter % CHAPTER_PALETTES.length];

    inFreefall = true;
    poundActive = false;
    freefallVel = Math.max(freefallVel, 520);
    gapStreak++;
    smashStreak++;
    if (smashStreak > maxStreak) maxStreak = smashStreak;
    floorsCleared = topRing.floorNum;

    spawnRingShatter(topRing, ringScreenY, gapStreak >= 2);

    if (gapStreak >= 2) {
      const justIgnited = !meteorActive;
      meteorActive = true;
      const pts = 40 + gapStreak * 25;
      addScore(pts);
      feverCharge += 1.2;
      audio.playCombo('combo', Math.min(9, gapStreak), 0.84);
      if (justIgnited) {
        audio.play('rocket', 0.86, 1.12);
      }
      juice.punch(6, 0, 1, 0.014);
      juice.ring(cx, frontY, 106, '#F97316');
      juice.burst(cx, frontY, 14, ['#FDE047', '#F97316', '#FFFFFF'], 230, 6);
      juice.floatText(cx, anchorY - 56, `☄️ ${gapStreak}连穿! 破甲火球!`, '#FDE047', 22);
    } else {
      addScore(30);
      feverCharge += 0.8;
      audio.playCombo('pop', 1, 0.66);
      juice.ring(cx, frontY, 88, pal.accent);
      juice.burst(cx, frontY, 10, ['#FEF08A', pal.accent, '#FFFFFF'], 185, 5);
    }

    rings.shift();
    ensureRingsAhead();
    checkShieldMilestone();
    checkAndTriggerFever(frontY);
  }

  function shatterSolidTopRing(mode) {
    // mode: 'meteor' | 'pound' | 'fever' | 'shield'
    if (rings.length === 0) return;
    const topRing = rings[0];
    const ringScreenY = anchorY + (topRing.worldY - camWorldY);
    const frontY = ringScreenY + (ringRy + innerRy) * 0.5;
    const isMeteor = mode === 'meteor';
    const isFever = mode === 'fever';
    const isShield = mode === 'shield';
    const hitTrap = getFrontTrapIndex(topRing) >= 0;

    spawnRingShatter(topRing, ringScreenY, isMeteor || isShield || (isFever && hitTrap));
    floorsCleared = topRing.floorNum;
    smashStreak++;
    if (smashStreak > maxStreak) maxStreak = smashStreak;

    if (topRing.bossId) {
      bossesBlasted++;
      const chapNum = Math.max(1, Math.round(topRing.floorNum / 15));
      const bossBonus = 600 + (chapNum - 1) * 160;
      addScore(bossBonus);
      if (hearts < MAX_HEARTS) hearts++;
      meteorShield = 1; // Recharges Meteor Flame Save Shield on every Abyss Boss breakthrough!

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

      activeChapter = (activeChapter + 1) % CHAPTER_PALETTES.length;
      goldFlash = 1.0;

      audio.play('firework', 0.92, 1.02);
      audio.play('win', 0.88, 1.08);
      audio.play('fish_slap', 0.88, 1.05);
      juice.hitStop(0.06);
      juice.flash('#FDE047', 0.28, 0.09);
      juice.punch(16, 0, 1, 0.034);
      juice.slash(cx, frontY, 0.38, 124, '#FFD43B', 9);
      juice.ring(cx, frontY, 144, '#FFD43B');
      juice.burst(cx, frontY, 38, ['#FFD43B', '#38BDF8', '#FF7EB6', '#8CE99A'], 370, 8);
      juice.floatText(
        cx,
        anchorY - 64,
        `☄️ 砸穿第 ${chapNum} 重熔岩深渊! 护盾充能 · 直坠第 ${chapNum + 1} 重!`,
        '#FFD43B',
        18.5,
      );
    } else if (isShield) {
      addScore(90);
      audio.play('firework', 0.88, 1.12);
      audio.play('slam', 0.88, 0.98);
      juice.hitStop(0.05);
      juice.flash('#38BDF8', 0.26, 0.08);
      juice.punch(13, 0, 1, 0.026);
      juice.slash(cx, frontY, 0.38, 108, '#38BDF8', 8);
      juice.ring(cx, frontY, 128, '#38BDF8');
      juice.burst(cx, frontY, 26, ['#38BDF8', '#FDE047', '#FFFFFF', '#F97316'], 310, 7);
      juice.floatText(cx, anchorY - 60, '🛡️ 烈焰护盾救场! 整环震碎 +90!', '#38BDF8', 21);
    } else if (isMeteor) {
      const pts = 110 + gapStreak * 30 + (hitTrap ? 40 : 0);
      addScore(pts);
      audio.play('slam', 0.92, 0.94);
      audio.play('firework', 0.86, 1.06);
      audio.play('crack', 0.86, 1.05);
      juice.hitStop(0.055);
      juice.punch(14, 0, 1, 0.030);
      juice.flash('#FDE047', 0.24, 0.08);
      juice.slash(cx, frontY, 0.35, 112, '#FEF08A', 8);
      juice.ring(cx, frontY, 132, '#F97316');
      juice.burst(cx, frontY, 30, ['#FDE047', '#F97316', '#EF4444', '#FFFFFF'], 330, 8);
      const label = hitTrap ? `☄️ 流星碾碎烈焰环! +${pts}` : `☄️ 烈焰流星炸环! +${pts}`;
      juice.floatText(cx, anchorY - 60, label, '#FFD43B', 23);
    } else if (mode === 'pound') {
      const pts = 45 + Math.min(45, smashStreak * 5);
      addScore(pts);
      audio.playCombo('crack', Math.min(9, smashStreak), 0.78);
      audio.play('fish_slap', 0.78, 1.08);
      juice.hitStop(0.032);
      juice.punch(9, 0, 1, 0.018);
      juice.slash(cx, frontY, -0.35, 80, '#38BDF8', 7);
      juice.burst(cx, frontY, 14, ['#38BDF8', '#FEF08A', '#FFFFFF'], 230, 6);
      juice.floatText(cx + 38, frontY - 16, `🐟 咔嚓! +${pts}`, '#FEF08A', 19);
    } else {
      // Fever continuous crush
      const trapBonus = hitTrap ? 40 : 0;
      addScore(35 + trapBonus);
      audio.playCombo('crack', Math.min(9, smashStreak), 0.74);
      juice.punch(7, 0, 1, 0.014);
      juice.slash(cx, frontY, (smashStreak % 2 === 0 ? 0.35 : -0.35), 76, '#FDE047', 6);
    }

    rings.shift();
    ensureRingsAhead();
    checkShieldMilestone();

    if (!isFever) {
      feverCharge += isMeteor ? 1.8 : 1.5;
      checkAndTriggerFever(frontY);
    }

    if (feverTimer <= 0) {
      // Land cleanly onto a safe high bounce on the next ring so player has full control!
      meteorActive = false;
      inFreefall = false;
      poundActive = false;
      freefallVel = 0;
      gapStreak = 0;
      eggyWorldY = rings[0].worldY;
      bounceCycle = 0.06;
      graceTimer = Math.max(graceTimer, isShield ? 0.42 : (isMeteor ? 0.24 : 0.16));
    }
  }

  function computeEnding() {
    const snap = endlessGoal.getSnapshot(score);
    const rankLabel = snap.tier > 0 ? snap.currentRank : '🌱破塔学徒';
    if (hearts <= 0 && !voluntaryCashOut) {
      return {
        title: `☄️ ${rankLabel} · 烈焰受阻`,
        badge: `🏰 已砸穿 ${floorsCleared} 层 · 轰飞 ${bossesBlasted} 重深渊王!`,
        subtitle: `最高纪录 ${endlessGoal.best} 分 · 差 ${snap.remain} 分晋升 ${snap.nextTitle}!`,
        img: assets.getHunter('clown'),
        accent: '#FF595E',
      };
    }
    if (floorsCleared >= 45) {
      return {
        title: `👑 ${rankLabel}`,
        badge: `☄️ 已砸穿 ${floorsCleared} 层 · 连破 ${bossesBlasted} 重熔岩深渊!`,
        subtitle: `最高纪录 ${endlessGoal.best} 分 · 再拿 ${snap.remain} 分冲击 ${snap.nextTitle}!`,
        img: assets.getEggy(heroId, 'pose'),
        accent: '#FFD43B',
      };
    }
    if (floorsCleared >= 15) {
      return {
        title: `☄️ ${rankLabel}`,
        badge: `💥 已砸穿 ${floorsCleared} 层 · 最高连砸 ${maxStreak} 层!`,
        subtitle: `再差 ${snap.remain} 分晋升 ${snap.nextTitle} · 点继续破塔直坠更深层!`,
        img: assets.getProp('prop_fish'),
        accent: '#38BDF8',
      };
    }
    return {
      title: `🥚 ${rankLabel}`,
      badge: `✨ 已砸穿 ${floorsCleared} 层 · 每20层充能烈焰护盾!`,
      subtitle: `差 ${snap.remain} 分晋升 ${snap.nextTitle} · 连穿2层变破甲流星!`,
      img: assets.getEggy(heroId, 'pose'),
      accent: '#FFD43B',
    };
  }

  function layout(w, h) {
    W = w;
    H = h;
    computeTowerMetrics();
    if (!layoutReady) {
      layoutReady = true;
      buildRun();
    }
  }

  function rotateVisibleRings(deltaRad) {
    const cnt = Math.min(rings.length, MAX_VISIBLE_RINGS + 3);
    for (let i = 0; i < cnt; i++) {
      rings[i].rot = normPosAngle(rings[i].rot + deltaRad);
    }
  }

  function update(dt) {
    if (!layoutReady) layout(W, H);
    t += dt;
    redFlash = Math.max(0, redFlash - dt * 2.6);
    goldFlash = Math.max(0, goldFlash - dt * 2.4);
    juice.update(dt);

    const simDt = juice.consumeDt(dt);

    for (let i = wedgeDebris.length - 1; i >= 0; i--) {
      const wd = wedgeDebris[i];
      wd.life -= simDt;
      if (wd.life <= 0) {
        wedgeDebris[i] = wedgeDebris[wedgeDebris.length - 1];
        wedgeDebris.pop();
        continue;
      }
      wd.x += wd.vx * simDt;
      wd.y += wd.vy * simDt;
      wd.vy += 560 * simDt;
      wd.rot += wd.vrot * simDt;
    }

    for (let i = bossFlys.length - 1; i >= 0; i--) {
      const bf = bossFlys[i];
      bf.life -= simDt;
      if (bf.life <= 0) {
        bossFlys[i] = bossFlys[bossFlys.length - 1];
        bossFlys.pop();
        continue;
      }
      bf.x += bf.vx * simDt;
      bf.y += bf.vy * simDt;
      bf.vy += 420 * simDt;
      bf.rot += bf.vrot * simDt;
    }

    // 1:1 Horizontal Tower Rotation + Flick Momentum
    if (!touching && Math.abs(manualSpinVel) > 0.02) {
      rotateVisibleRings(manualSpinVel * simDt);
      manualSpinVel *= Math.exp(-10.5 * simDt);
    }
    // Auto-spin is 0 on Floors 1..10, and pauses 100% (0.0) whenever player's finger is touching the screen!
    if (!touching) {
      const rotCount = Math.min(rings.length, MAX_VISIBLE_RINGS + 3);
      for (let i = 0; i < rotCount; i++) {
        if (rings[i].rotSpeed !== 0) {
          rings[i].rot = normPosAngle(rings[i].rot + rings[i].rotSpeed * simDt);
        }
      }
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
      graceTimer = Math.max(0, graceTimer - simDt);
    }

    if (feverTimer > 0) {
      feverTimer = Math.max(0, feverTimer - simDt);
      fishSpin += 24 * simDt;
      bounceCycle = 0;
      eggyWorldY += 680 * simDt;
      while (rings.length > 0 && eggyWorldY >= rings[0].worldY && phase === 'play' && feverTimer > 0) {
        shatterSolidTopRing('fever');
      }
      if (feverTimer <= 0 && rings.length > 0) {
        eggyWorldY = rings[0].worldY;
        bounceCycle = 0.06;
        graceTimer = 0.42;
      }
    } else if (poundActive) {
      // Way B: 👇 Swipe-Down Salted-Fish Ground-Pound!
      fishSpin += 20 * simDt;
      bounceCycle = 0;
      eggyWorldY += 940 * simDt;

      if (rings.length > 0 && eggyWorldY >= rings[0].worldY) {
        const topRing = rings[0];
        if (isFrontSectorGap(topRing)) {
          passThroughOpenGap();
        } else {
          const trapIdx = getFrontTrapIndex(topRing);
          if (trapIdx >= 0) {
            const frontY = anchorY + (topRing.worldY - camWorldY) + (ringRy + innerRy) * 0.5;
            burnHeroOnFlame(topRing, trapIdx, frontY);
          } else {
            shatterSolidTopRing('pound');
          }
        }
      }
    } else if (inFreefall) {
      // Way A: Helix Open-Gap Accelerating Freefall -> 2+ gaps ignites ☄️ 烈焰流星!
      freefallVel = Math.min(1220, freefallVel + 1750 * simDt);
      if (meteorActive) fishSpin += 22 * simDt;
      bounceCycle = 0;
      eggyWorldY += freefallVel * simDt;

      while (rings.length > 0 && eggyWorldY >= rings[0].worldY && phase === 'play' && inFreefall) {
        const topRing = rings[0];
        if (isFrontSectorGap(topRing)) {
          passThroughOpenGap();
          if (feverTimer > 0) break;
        } else if (meteorActive || topRing.bossId) {
          // ☄️ 烈焰流星 (or falling onto Boss ring) EXPLODES THE ENTIRE RING — even Burning Fire!
          shatterSolidTopRing('meteor');
          break;
        } else {
          // Landed after a 1-gap drop onto a solid sector: check if it's Fire or Safe Tile!
          const trapIdx = graceTimer <= 0 ? getFrontTrapIndex(topRing) : -1;
          if (trapIdx >= 0) {
            const frontY = anchorY + (topRing.worldY - camWorldY) + (ringRy + innerRy) * 0.5;
            burnHeroOnFlame(topRing, trapIdx, frontY);
          } else {
            eggyWorldY = topRing.worldY;
            inFreefall = false;
            freefallVel = 0;
            gapStreak = 0;
            bounceCycle = 0.04;
            audio.play('boing', 0.36, 1.16);
          }
          break;
        }
      }
    } else {
      // Normal Hopping State on rings[0] (100% controllable horizontal dodge!)
      const topTargetY = rings.length > 0 ? rings[0].worldY : eggyWorldY;
      eggyWorldY = topTargetY;

      if (feverCharge > 0) {
        feverCharge = Math.max(0, feverCharge - simDt * 0.55);
      }

      // Drop immediately if the Open Gap is rotated under Eggy near the ring surface!
      if (
        rings.length > 0 &&
        (bounceCycle < 0.25 || bounceCycle > 0.75) &&
        isFrontSectorGap(rings[0])
      ) {
        passThroughOpenGap();
      } else {
        bounceCycle += simDt * (graceTimer > 0 ? 1.85 : 2.05);
        if (bounceCycle >= 1.0) {
          bounceCycle -= 1.0;
          if (rings.length > 0) {
            const topRing = rings[0];
            if (isFrontSectorGap(topRing)) {
              passThroughOpenGap();
            } else if (topRing.bossId) {
              shatterSolidTopRing('pound');
            } else {
              // Bottom of bounce touchdown: REAL FIRE CHECK!
              const trapIdx = graceTimer <= 0 ? getFrontTrapIndex(topRing) : -1;
              if (trapIdx >= 0) {
                const frontY = anchorY + (topRing.worldY - camWorldY) + (ringRy + innerRy) * 0.5;
                burnHeroOnFlame(topRing, trapIdx, frontY);
              } else {
                smashStreak = 0;
                if (hasInteracted) {
                  audio.play('boing', 0.30, 1.15);
                }
              }
            }
          }
        }
      }

      if (!touching) {
        touchX += (cx - touchX) * (1 - Math.exp(-10 * simDt));
      }
    }

    const desiredCamY = Math.max(camWorldY, eggyWorldY);
    camWorldY += (desiredCamY - camWorldY) * (1 - Math.exp(-20 * simDt));
  }

  function pointer(type, pt) {
    if (type === 'pointerdown') {
      audio.unlock();
      const hitSound = soundRect && hitRect(pt, soundRect);
      const hitCash = phase === 'play' && cashOutRect && hitRect(pt, cashOutRect);
      if (hitSound && (!hitCash || pt.y < (soundRect.y + soundRect.h * 0.5 + cashOutRect.y + cashOutRect.h * 0.5) * 0.5)) {
        audio.toggleMute();
        if (!audio.muted) audio.play('click', 0.6);
        return;
      }
      if (phase === 'result') {
        if (resultBtnRect && hitRect(pt, resultBtnRect)) {
          audio.play('click', 0.7, 1.1);
          if (voluntaryCashOut) {
            voluntaryCashOut = false;
            phase = 'play';
          } else {
            restart();
          }
          return;
        }
        if (resultExtraBtnRect && hitRect(pt, resultExtraBtnRect)) {
          audio.play('click', 0.7, 1.05);
          restart();
          return;
        }
        return;
      }
      if (hitCash) {
        voluntaryCashOut = true;
        touching = false;
        holdPointerId = null;
        poundActive = false;
        phase = 'result';
        audio.play('win', 0.72, 1.12);
        return;
      }
      if (phase === 'play') {
        // Touching ONLY grabs the carousel for 1:1 horizontal dodge — ZERO forced downward plunge!
        touching = true;
        holdPointerId = pt.id;
        lastPtX = pt.x;
        lastPtY = pt.y;
        swipeAnchorX = pt.x;
        swipeAnchorY = pt.y;
        touchX = pt.x;
        manualSpinVel = 0;
        hasInteracted = true;
      }
    } else if (type === 'pointermove') {
      if (touching && phase === 'play' && (holdPointerId === null || pt.id === holdPointerId)) {
        const stepDx = pt.x - lastPtX;
        const stepDy = pt.y - lastPtY;
        lastPtX = pt.x;
        lastPtY = pt.y;
        touchX = pt.x;

        // 1:1 Horizontal Carousel Dodge
        if (Math.abs(stepDx) > 0.35) {
          rotateVisibleRings(-stepDx * 0.0142);
          manualSpinVel = clamp(-stepDx * 0.28, -4.5, 4.5);
        }

        // Reset swipe-down anchor during horizontal steering or upward motion so horizontal dodging NEVER misfires a pound!
        if (stepDy < -1.0 || Math.abs(stepDx) > Math.abs(stepDy) * 1.35) {
          swipeAnchorX = pt.x;
          swipeAnchorY = pt.y;
        } else {
          const dy = pt.y - swipeAnchorY;
          const dx = pt.x - swipeAnchorX;
          if (dy > 24 && dy > Math.abs(dx) * 1.15) {
            triggerGroundPound();
            swipeAnchorX = pt.x;
            swipeAnchorY = pt.y;
          }
        }
      }
    } else if (type === 'pointerup' || type === 'pointercancel') {
      if (holdPointerId === null || pt.id === holdPointerId) {
        holdPointerId = null;
        touching = false;
      }
    }
  }

  function drawWedge(ctx, ringY, a0, a1, topCol, sideCol, rimCol, isTrap, isCooled, isBossRing) {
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
      ? '#F97316'
      : (isBossRing ? '#FEF08A' : (isCooled ? 'rgba(203, 213, 225, 0.6)' : rimCol));
    ctx.lineWidth = isTrap ? 2.6 : 1.7;
    ctx.stroke();

    if (!isTrap) {
      ctx.save();
      ctx.strokeStyle = isBossRing ? 'rgba(255, 255, 255, 0.65)' : 'rgba(255, 255, 255, 0.36)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(cx, ringY, ringRx - 4, Math.max(4, ringRy - 1.5), 0, a0 + 0.03, a1 - 0.03, false);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // 🔥 VIVID ANIMATED BURNING FLAME TONGUES on Every Fire Wedge!
    const midRx = (ringRx + innerRx) * 0.54;
    const midRy = (ringRy + innerRy) * 0.54;

    // Glowing molten magma fissure arc across the fire tile
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.68)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(cx, ringY, midRx, midRy, 0, a0 + 0.08, a1 - 0.08, false);
    ctx.stroke();

    // 4 dancing layered orange/gold/crimson flame tongues!
    for (let sp = -1.5; sp <= 1.5; sp += 1.0) {
      const sa = midA + sp * 0.13;
      const px = cx + Math.cos(sa) * midRx;
      const py = ringY + Math.sin(sa) * midRy;
      const flicker = Math.sin(t * 18 + sp * 2.3 + midA * 4);
      const sway = Math.cos(t * 15 + sp * 1.9) * 3.5;
      const flameH = 16 + flicker * 4.5;

      // Outer crimson-orange flame tongue
      ctx.fillStyle = sp % 2 === 0 ? '#EA580C' : '#EF4444';
      ctx.beginPath();
      ctx.moveTo(px - 6.5, py + 2);
      ctx.quadraticCurveTo(px - 5, py - flameH * 0.55, px + sway, py - flameH);
      ctx.quadraticCurveTo(px + 5, py - flameH * 0.55, px + 6.5, py + 2);
      ctx.closePath();
      ctx.fill();

      // Inner blazing golden-yellow flame core
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(px - 3.2, py + 1);
      ctx.lineTo(px + sway * 0.6, py - flameH * 0.62);
      ctx.lineTo(px + 3.2, py + 1);
      ctx.closePath();
      ctx.fill();
    }

    if (sinMid > 0.10) {
      const sx = cx + Math.cos(midA) * midRx;
      const sy = ringY + sinMid * midRy;
      ctx.font = '700 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔥', sx, sy - 2);
    }
    ctx.restore();
  }

  function getRingDepthAlpha(idx) {
    if (idx <= 1) return 1.0;
    if (idx === 2) return 0.86;
    return 0.38;
  }

  function drawTowerAndRings(ctx, w, h) {
    const pal = CHAPTER_PALETTES[activeChapter % CHAPTER_PALETTES.length];
    drawCachedBg(ctx, w, h, pal.bgTop, pal.bgBot, pal.bgMid);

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

    // --- PASS 1: Back Halves of the 4 Focused Rings ---
    for (let i = maxVisIdx; i >= 0; i--) {
      const r = rings[i];
      const ryScreen = anchorY + (r.worldY - camWorldY);
      if (ryScreen + ringRy < -30) continue;
      const rPal = CHAPTER_PALETTES[r.chapter % CHAPTER_PALETTES.length];
      const step = (Math.PI * 2) / r.nSectors;

      ctx.save();
      ctx.globalAlpha = getRingDepthAlpha(i);
      for (let k = 0; k < r.nSectors; k++) {
        if (isRingGap(r, k)) continue;
        const a0 = r.rot + k * step + 0.028;
        const a1 = r.rot + (k + 1) * step - 0.028;
        if (Math.sin((a0 + a1) * 0.5) < 0) {
          const isTrap = r.traps[k];
          const isCooled = !isTrap && r.cooled[k];
          const topCol = r.bossId ? '#FACC15' : (isTrap ? '#2B0908' : (isCooled ? '#475569' : rPal.safeTop));
          const sideCol = r.bossId ? '#B45309' : (isTrap ? '#9A3412' : (isCooled ? '#334155' : rPal.safeSide));
          drawWedge(ctx, ryScreen, a0, a1, topCol, sideCol, rPal.safeRim, isTrap, isCooled, !!r.bossId);
        }
      }
      ctx.restore();
    }

    // --- PASS 2: Central Haunted-Castle Stone Elevator Column ---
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
        ctx.fillStyle = (feverTimer > 0 || meteorActive) ? 'rgba(253, 224, 71, 0.35)' : 'rgba(56, 189, 248, 0.16)';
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

    if (lastRingY < h) {
      ctx.save();
      ctx.fillStyle = pal.bgBot;
      const fx = cx - colHalfW - 4;
      const fw = colHalfW * 2 + 8;
      const fy = lastRingY - 70;
      const alphas = [0.22, 0.48, 0.76, 1.0];
      for (let s = 0; s < 4; s++) {
        ctx.globalAlpha = alphas[s];
        ctx.fillRect(fx, fy + s * 20, fw, 21);
      }
      ctx.restore();
    }
    ctx.restore();

    // --- PASS 3: Front Halves of the 4 Focused Rings + Open-Gap Drop Beacons + 15-Floor Bosses ---
    for (let i = maxVisIdx; i >= 0; i--) {
      const r = rings[i];
      const ryScreen = anchorY + (r.worldY - camWorldY);
      if (ryScreen + ringRy < -30) continue;
      const rPal = CHAPTER_PALETTES[r.chapter % CHAPTER_PALETTES.length];
      const step = (Math.PI * 2) / r.nSectors;

      ctx.save();
      ctx.globalAlpha = getRingDepthAlpha(i);

      // Subtle glowing green drop arrow inside Ring #1's Open Gap(s) when visible in front!
      if (i === 0 && r.gapIdx >= 0 && !r.bossId) {
        for (let gSlot = 0; gSlot < 2; gSlot++) {
          const gIdx = gSlot === 0 ? r.gapIdx : r.extraGapIdx;
          if (gIdx < 0) continue;
          const gapMid = r.rot + (gIdx + 0.5) * step;
          if (Math.sin(gapMid) > 0.05) {
            const gx = cx + Math.cos(gapMid) * (ringRx + innerRx) * 0.52;
            const gy = ryScreen + Math.sin(gapMid) * (ringRy + innerRy) * 0.52;
            ctx.fillStyle = 'rgba(74, 222, 128, 0.22)';
            ctx.beginPath();
            ctx.ellipse(gx, gy, 20, 9, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#4ADE80';
            ctx.font = '900 13px "PingFang SC", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('▼缺口', gx, gy + Math.sin(t * 9) * 2.5);
          }
        }
      }

      for (let k = 0; k < r.nSectors; k++) {
        if (isRingGap(r, k)) continue;
        const a0 = r.rot + k * step + 0.028;
        const a1 = r.rot + (k + 1) * step - 0.028;
        if (Math.sin((a0 + a1) * 0.5) >= 0) {
          const isTrap = r.traps[k];
          const isCooled = !isTrap && r.cooled[k];
          const topCol = r.bossId ? '#FACC15' : (isTrap ? '#2B0908' : (isCooled ? '#475569' : rPal.safeTop));
          const sideCol = r.bossId ? '#B45309' : (isTrap ? '#C2410C' : (isCooled ? '#334155' : rPal.safeSide));
          drawWedge(ctx, ryScreen, a0, a1, topCol, sideCol, rPal.safeRim, isTrap, isCooled, !!r.bossId);
        }
      }

      if (r.bossId) {
        const chapNum = Math.max(1, Math.round(r.floorNum / 15));
        const bossBonus = 600 + (chapNum - 1) * 160;
        const bossY = ryScreen + (ringRy + innerRy) * 0.5 - 26;
        const bx = cx + Math.sin(t * 4 + r.floorNum) * 28;
        drawSprite(ctx, assets.getHunter(r.bossId), bx, bossY, 88, 96, {
          rot: Math.sin(t * 7) * 0.07,
          shadow: true,
        });
        drawBadge(ctx, bx, bossY - 52, `👑 第${chapNum}渊·${hunterShort(r.bossId)} +${bossBonus}`, {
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

    // --- PASS 4: Shattered Flying 2.5D Wedge Chunks & Sky-Blasted Bosses ---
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

  function drawHeroMeteor(ctx) {
    const isFever = feverTimer > 0;
    const activePlunge = (poundActive || inFreefall || isFever) && phase === 'play';
    const frontOffsetY = (ringRy + innerRy) * 0.5;
    const topRingFrontY = rings.length > 0
      ? anchorY + (rings[0].worldY - camWorldY) + frontOffsetY
      : anchorY + frontOffsetY;
    const baseScreenY = anchorY + (eggyWorldY - camWorldY) + frontOffsetY - 27;
    const hopOffset = activePlunge ? 0 : Math.sin(bounceCycle * Math.PI) * (graceTimer > 0 ? 64 : 52);
    const ey = baseScreenY - hopOffset;

    ctx.save();

    // 1. Tactile Hand-Eye Target Reticle + Sightline Beam on Active Ring #1!
    if (rings.length > 0 && phase === 'play') {
      const dangerUnder = !isFever && !meteorActive && getFrontTrapIndex(rings[0]) >= 0;
      const gapUnder = isFrontSectorGap(rings[0]);
      const reticleColor = (isFever || meteorActive)
        ? '#FDE047'
        : (dangerUnder ? (meteorShield > 0 ? '#38BDF8' : '#EF4444') : (gapUnder ? '#4ADE80' : '#38BDF8'));

      ctx.strokeStyle = dangerUnder
        ? (meteorShield > 0 ? 'rgba(56, 189, 248, 0.62)' : 'rgba(239, 68, 68, 0.55)')
        : (gapUnder ? 'rgba(74, 222, 128, 0.62)' : 'rgba(254, 240, 138, 0.44)');
      ctx.lineWidth = (activePlunge || gapUnder) ? 3.8 : 2.2;
      ctx.setLineDash(activePlunge ? [] : [5, 5]);
      ctx.beginPath();
      ctx.moveTo(cx, ey + 18);
      ctx.lineTo(cx, topRingFrontY);
      ctx.stroke();
      ctx.setLineDash([]);

      const pulseR = 22 + Math.sin(t * 10) * 2.5;
      ctx.fillStyle = dangerUnder
        ? 'rgba(239, 68, 68, 0.28)'
        : (gapUnder ? 'rgba(74, 222, 128, 0.24)' : 'rgba(250, 204, 21, 0.22)');
      ctx.beginPath();
      ctx.ellipse(cx, topRingFrontY, pulseR, pulseR * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = reticleColor;
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Live warning badge right when hovering over Fire so player sees they can simply slide left/right!
      if (dangerUnder && !activePlunge) {
        drawBadge(ctx, cx, topRingFrontY + 26, meteorShield > 0 ? '🛡️ 护盾在身 · 左右滑转开烈焰!' : '🔥 左右滑转开烈焰!', {
          bg: meteorShield > 0 ? 'rgba(14, 116, 144, 0.92)' : 'rgba(153, 27, 27, 0.92)',
          color: '#FEF08A',
          border: meteorShield > 0 ? '#38BDF8' : '#F97316',
          fontSize: 11,
          h: 21,
          padX: 8,
        });
      }

      // Curved Thumb-Turn Dial Arc right under Active Ring #1
      const dialY = topRingFrontY + RING_DEPTH + 18;
      const trackHalfW = ringRx * 0.72;
      ctx.strokeStyle = touching ? 'rgba(56, 189, 248, 0.58)' : 'rgba(255, 255, 255, 0.20)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - trackHalfW, dialY - 6);
      ctx.quadraticCurveTo(cx, dialY + 10, cx + trackHalfW, dialY - 6);
      ctx.stroke();

      const demoSway = floorsCleared === 0 && !touching ? Math.sin(t * 2.8) * 44 : 0;
      const normX = clamp(((touching ? touchX : cx + demoSway) - cx) / (ringRx * 0.9), -1, 1);
      const puckX = cx + normX * trackHalfW;
      const puckY = dialY - 6 + (1 - normX * normX) * 8;

      ctx.fillStyle = (isFever || meteorActive) ? '#FDE047' : (dangerUnder ? '#FB7185' : (gapUnder ? '#4ADE80' : '#38BDF8'));
      ctx.beginPath();
      ctx.arc(puckX, puckY, touching ? 9 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // 2. Blazing Comet Flame Tail during ☄️ 烈焰流星 / 👇 咸鱼重砸 / 🔥 黄金无敌陨石!
    if (meteorActive || isFever || poundActive) {
      const fiery = meteorActive || isFever;
      const tailH = isFever ? 142 : (meteorActive ? 128 : 88);
      ctx.fillStyle = fiery ? 'rgba(249, 115, 22, 0.48)' : 'rgba(56, 189, 248, 0.34)';
      ctx.beginPath();
      ctx.moveTo(cx - 28, ey);
      ctx.lineTo(cx, ey - tailH);
      ctx.lineTo(cx + 28, ey);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = fiery ? 'rgba(253, 224, 71, 0.72)' : 'rgba(186, 230, 253, 0.55)';
      ctx.beginPath();
      ctx.moveTo(cx - 15, ey);
      ctx.lineTo(cx, ey - tailH * 0.7);
      ctx.lineTo(cx + 15, ey);
      ctx.closePath();
      ctx.fill();

      if (meteorActive) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
        ctx.beginPath();
        ctx.arc(cx, ey, 46 + Math.sin(t * 22) * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2.5 Active 1x Meteor Flame Save Shield Halo around Eggy!
    if (meteorShield > 0 && phase === 'play') {
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.beginPath();
      ctx.arc(cx, ey, 40 + Math.sin(t * 8) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(cx, ey, 40 + Math.sin(t * 8) * 2, t * 2.2, t * 2.2 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 3. Circular 🔥 黄金无敌陨石 Charge Ring around Eggy
    const ringR = 46;
    if (isFever) {
      const remFrac = clamp(feverTimer / FEVER_DURATION, 0, 1);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.26)';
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

    // 4. Hero Eggy Sprite with Squash & Stretch
    let scaleX = 1;
    let scaleY = 1;
    if (activePlunge) {
      scaleX = 0.91;
      scaleY = 1.11;
    } else if (bounceCycle < 0.14) {
      const sq = (0.14 - bounceCycle) / 0.14;
      scaleX = 1 + sq * 0.20;
      scaleY = 1 - sq * 0.17;
    }

    const pose = phase === 'ko' ? 'sit' : ((activePlunge && heroId === 'red') ? 'angry' : 'pose');
    const blinkAlpha = graceTimer > 0.3 && Math.floor(t * 16) % 2 === 0 ? 0.55 : 1;
    drawSprite(ctx, assets.getEggy(heroId, pose), cx, ey, 76, 76, {
      scaleX,
      scaleY,
      rot: activePlunge ? Math.sin(t * 28) * 0.14 : 0,
      alpha: blinkAlpha,
      shadow: !activePlunge,
    });

    // Spinning Salted-Fish Blades during Ground-Pound / Meteor / Fever!
    if (poundActive || meteorActive || isFever) {
      const bladeCount = (isFever || meteorActive) ? 2 : 1;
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

    // 5. Crisp Focus Tutorial Prompt & Animated Horizontal-Turn + Gap-Drop / Swipe-Down Guide!
    const safe = bridge.getSafeRect();
    if (phase === 'play' && floorsCleared < 2) {
      const cueY = Math.min(safe.bottom - 38, topRingFrontY + 66);
      const swayX = cx + Math.sin(t * 2.8) * 34;
      ctx.save();
      ctx.font = '700 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('◀ 👆 ▶', swayX, cueY - 22);

      drawBadge(ctx, cx, cueY + 6, '◀ 左右滑转塔落缺口 · 连穿2层变无敌火球 / 下滑重砸 ▶', {
        bg: 'rgba(15, 23, 42, 0.92)',
        color: '#FEF08A',
        border: 'rgba(255, 212, 59, 0.68)',
        fontSize: 12,
        h: 28,
        padX: 10,
      });
      ctx.restore();
    } else if (isFever && phase === 'play') {
      drawBadge(ctx, cx, safe.bottom - 24, `🔥 黄金无敌陨石 ${feverTimer.toFixed(1)}s · 烈焰全碾碎!`, {
        bg: 'rgba(161, 98, 7, 0.92)',
        color: '#FEF08A',
        border: '#FFD43B',
        fontSize: 13,
        h: 28,
        padX: 12,
      });
    } else if (meteorActive && phase === 'play') {
      drawBadge(ctx, cx, safe.bottom - 24, `☄️ ${gapStreak}连穿破甲火球 · 下一层整环爆破!`, {
        bg: 'rgba(180, 83, 9, 0.92)',
        color: '#FEF08A',
        border: '#F97316',
        fontSize: 13,
        h: 28,
        padX: 12,
      });
    }
  }

  function drawHud(ctx) {
    const safe = bridge.getSafeRect();
    const y1 = safe.top + 20;
    const pillH = 30;
    const r1Right = Math.max(safe.left + 210, Math.min(safe.right, bridge.getRightSafeX(y1, 8)));

    const floorW = 86;
    const floorX = safe.left;
    const bossProg = (floorsCleared % 15) / 15;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    roundRectPath(ctx, floorX, y1 - pillH * 0.5, floorW, pillH, 15);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    roundRectPath(ctx, floorX + 9, y1 + pillH * 0.5 - 6.5, floorW - 18, 3.5, 1.8);
    ctx.fill();
    ctx.fillStyle = '#FFD43B';
    roundRectPath(ctx, floorX + 9, y1 + pillH * 0.5 - 6.5, Math.max(4, (floorW - 18) * bossProg), 3.5, 1.8);
    ctx.fill();

    ctx.fillStyle = '#FFD43B';
    ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`🏰已砸${floorsCleared}层`, floorX + floorW * 0.5, y1 - 2.5, floorW - 8);

    const soundCx = r1Right - 22;
    soundRect = drawSoundButton(ctx, soundCx, y1, audio.muted);

    const spanL = floorX + floorW + 5;
    const spanR = soundCx - 27;

    const heartsW = meteorShield > 0 ? 86 : 68;
    const heartsX = spanR - heartsW;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    roundRectPath(ctx, heartsX, y1 - pillH * 0.5, heartsW, pillH, 15);
    ctx.fill();
    ctx.strokeStyle = meteorShield > 0 ? 'rgba(56, 189, 248, 0.65)' : 'rgba(244, 63, 94, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.font = '700 13px system-ui, sans-serif';
    for (let i = 0; i < MAX_HEARTS; i++) {
      ctx.globalAlpha = i < hearts ? 1 : 0.25;
      ctx.fillText('❤️', heartsX + 14 + i * 19, y1 + 1);
    }
    ctx.globalAlpha = 1;
    if (meteorShield > 0) {
      ctx.fillText('🛡️', heartsX + 14 + MAX_HEARTS * 19, y1 + 1);
    }

    const scoreX = spanL;
    const scoreW = Math.max(66, heartsX - 5 - scoreX);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    roundRectPath(ctx, scoreX, y1 - pillH * 0.5, scoreW, pillH, 15);
    ctx.fill();
    ctx.strokeStyle = (feverTimer > 0 || meteorActive) ? '#FFD43B' : 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
    const scoreLabel = smashStreak >= 2 ? `🔥${smashStreak}连·${score}分` : `${score}分`;
    ctx.fillText(scoreLabel, scoreX + scoreW * 0.5, y1 + 1, scoreW - 10);
    ctx.restore();

    // Row 2: Always-visible Zeigarnik Near-Goal Bar + Voluntary Anytime Cash-Out Chip!
    const y2 = safe.top + 53;
    const r2Right = Math.max(safe.left + 210, Math.min(safe.right, bridge.getRightSafeX(y2, 8)));
    const avail2 = r2Right - safe.left;
    const chipW = 74;
    const chipCx = r2Right - chipW * 0.5;
    const zBarW = Math.max(128, Math.min(278, avail2 - chipW - 8));
    const zBarCx = safe.left + zBarW * 0.5;
    drawZeigarnikBar(ctx, zBarCx, y2, endlessGoal, score, { w: zBarW, h: 21 });
    cashOutRect = phase === 'play'
      ? drawCashOutChip(ctx, chipCx, y2, '🏆结算', { w: chipW, h: 26 })
      : null;
  }

  function draw(ctx, w, h) {
    if (!layoutReady) layout(w, h);

    ctx.save();
    juice.applyShake(ctx, w, h);
    drawTowerAndRings(ctx, w, h);
    drawHeroMeteor(ctx);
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

    drawHud(ctx);

    if (phase === 'result') {
      const end = computeEnding();
      const res = drawResultCard(ctx, w, h, {
        title: end.title,
        scoreText: `${score} 分`,
        badge: end.badge,
        subtitle: end.subtitle,
        img: end.img,
        accent: end.accent,
        btnLabel: voluntaryCashOut ? '继续破塔' : '再来一局',
        extraBtnLabel: voluntaryCashOut ? '再来一局' : '',
      });
      resultBtnRect = res.btnRect;
      resultExtraBtnRect = res.extraRect;
    } else {
      resultBtnRect = null;
      resultExtraBtnRect = null;
    }
  }

  function restart() {
    buildRun();
  }

  function cancel() {
    touching = false;
    poundActive = false;
    holdPointerId = null;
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
