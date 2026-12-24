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
const RING_GAP = 56;
const MAX_HEARTS = 3;
const FEVER_REQ = 10;
const FEVER_DURATION = 3.0;

// 4 Flashy Neon Tower Color Chapters (shifts every 20-Floor Boss!)
const CHAPTER_PALETTES = [
  {
    bgTop: '#090d22',
    bgMid: '#18143c',
    bgBot: '#0a0e24',
    pillar: '#1E293B',
    pillarHi: '#334155',
    accent: '#38BDF8',
    wedges: [
      { top: '#38BDF8', side: '#0369A1' },
      { top: '#FACC15', side: '#B45309' },
    ],
  },
  {
    bgTop: '#160724',
    bgMid: '#2e104c',
    bgBot: '#130824',
    pillar: '#2E1065',
    pillarHi: '#4C1D95',
    accent: '#F472B6',
    wedges: [
      { top: '#F472B6', side: '#9D174D' },
      { top: '#A855F7', side: '#6B21A8' },
    ],
  },
  {
    bgTop: '#061a1c',
    bgMid: '#0d3330',
    bgBot: '#07171c',
    pillar: '#134E4A',
    pillarHi: '#115E59',
    accent: '#34D399',
    wedges: [
      { top: '#34D399', side: '#047857' },
      { top: '#FB923C', side: '#C2410C' },
    ],
  },
  {
    bgTop: '#1c0c08',
    bgMid: '#3b1510',
    bgBot: '#170a18',
    pillar: '#3F1D2B',
    pillarHi: '#701A3C',
    accent: '#FDE047',
    wedges: [
      { top: '#FDE047', side: '#A16207' },
      { top: '#22D3EE', side: '#0E7490' },
    ],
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

  // Responsive 2.5D Tower Metrics
  let cx = 195;
  let anchorY = 250;
  let colHalfW = 33;
  let ringRx = 136;
  let ringRy = 41;
  let innerRx = 36;
  let innerRy = 11;
  const RING_DEPTH = 13;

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

  // Eggy vertical physics & Fever state
  let eggyWorldY = RING_GAP;
  let camWorldY = RING_GAP;
  let bounceCycle = 0; // 0..1 parabolic hop
  let holding = false;
  let holdPointerId = null;
  let keyHolding = false;
  let hasHeldEver = false;
  let smashStreak = 0;
  let feverCharge = 0; // 0..10 continuous rings -> 3.0s Golden Invincible Meteor!
  let feverTimer = 0;
  let graceTimer = 0;
  let redFlash = 0;
  let goldFlash = 0;
  let fishSpin = 0;

  // Ring Queue & Flying Shatter Effects (flat zero-closure arrays)
  const rings = []; // { floorNum, worldY, nSectors, rot, rotSpeed, traps, bossId, chapter }
  const wedgeDebris = []; // { x, y, vx, vy, w, h, rot, vrot, topCol, sideCol, life }
  const bossFlys = []; // { id, x, y, vx, vy, rot, vrot, life }

  let soundRect = null;
  let resultBtnRect = null;
  let bgCacheKey = '';
  let bgGrad = null;

  function onKeyDown(e) {
    if (!bridge.isDetailActive?.()) return;
    if (e.key === ' ' || e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      if (phase === 'play' && graceTimer <= 0) {
        keyHolding = true;
        holding = true;
        hasHeldEver = true;
      }
    }
  }

  function onKeyUp(e) {
    if (e.key === ' ' || e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      keyHolding = false;
      if (holdPointerId === null) holding = false;
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
  }

  function computeTowerMetrics() {
    const safe = bridge.getSafeRect();
    cx = W * 0.5;
    anchorY = safe.top + Math.round(clamp((safe.bottom - safe.top) * 0.34, 195, 255));
    ringRx = Math.round(clamp(W * 0.355, 118, 152));
    ringRy = Math.round(ringRx * 0.30);
    colHalfW = Math.round(clamp(ringRx * 0.245, 28, 36));
    innerRx = colHalfW + 3;
    innerRy = Math.round(innerRx * 0.30);
  }

  function generateNextRing() {
    const floorNum = nextFloorToGen++;
    const worldY = floorNum * RING_GAP;
    const chapter = Math.floor((floorNum - 1) / 20) % CHAPTER_PALETTES.length;

    // Boss Floor every 20 rings: 20 小丑, 40 艾琳, 60 猫女, 80+ 疯象·莫比!
    let bossId = null;
    if (floorNum % 20 === 0) {
      const bossIdx = Math.min(BOSS_ROTATION.length - 1, Math.floor(floorNum / 20) - 1);
      bossId = floorNum >= 100
        ? BOSS_ROTATION[(Math.floor(floorNum / 20) - 1) % BOSS_ROTATION.length]
        : BOSS_ROTATION[bossIdx];
    }

    const nSectors = floorNum < 20 ? 6 : (floorNum < 50 ? 7 : 8);
    const traps = new Array(nSectors).fill(false);

    // Floors 1..3 & Boss Floors have 0 trap sectors; Floors 4+ have 1-2 dark-crimson spiked trap sectors!
    if (floorNum > 3 && !bossId) {
      const firstTrap = (floorNum * 5) % nSectors;
      traps[firstTrap] = true;
      if (floorNum >= 12 && (floorNum % 3 !== 0)) {
        const secondOffset = Math.floor(nSectors * 0.5);
        traps[(firstTrap + secondOffset) % nSectors] = true;
      }
    }

    const baseSpd = 1.38 + Math.min(1.05, floorNum * 0.012);
    const dir = floorNum % 2 === 0 ? 1 : -1;

    rings.push({
      floorNum,
      worldY,
      nSectors,
      rot: (floorNum * 0.77) % (Math.PI * 2),
      rotSpeed: dir * baseSpd,
      traps,
      bossId,
      chapter,
    });
  }

  function ensureRingsAhead() {
    while (rings.length < 14) {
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
    holdPointerId = null;
    keyHolding = false;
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
      if (wedgeDebris.length >= 64) break;
      const midA = ring.rot + ((k + 0.5) * Math.PI * 2) / n;
      const wx = cx + Math.cos(midA) * ringRx * 0.68;
      const wy = screenY + Math.sin(midA) * ringRy * 0.68;
      const isTrap = ring.traps[k];
      const colPair = pal.wedges[k % pal.wedges.length];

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
        topCol: fiery ? '#FDE047' : (isTrap ? '#1F0910' : colPair.top),
        sideCol: fiery ? '#EA580C' : (isTrap ? '#991B1B' : colPair.side),
        life: 0.58,
      });
    }
  }

  function isFrontSectorTrap(ring) {
    if (ring.bossId) return false;
    const twoPi = Math.PI * 2;
    const step = twoPi / ring.nSectors;
    let rel = (Math.PI * 0.5 - ring.rot) % twoPi;
    if (rel < 0) rel += twoPi;
    const idx = Math.floor(rel / step) % ring.nSectors;
    if (!ring.traps[idx]) return false;

    // Generous 0.085 rad (~4.8 deg) grazing-edge forgiveness toward adjacent safe wedges!
    const localPos = rel - idx * step;
    const prevSafe = !ring.traps[(idx - 1 + ring.nSectors) % ring.nSectors];
    const nextSafe = !ring.traps[(idx + 1) % ring.nSectors];
    if (prevSafe && localPos < 0.085) return false;
    if (nextSafe && step - localPos < 0.085) return false;

    return true;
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
      // 20-Floor BOSS RING OBLITERATED!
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
      if (smashStreak % 5 === 0) {
        juice.floatText(cx + (smashStreak % 10 === 0 ? -36 : 36), frontY - 18, `🔥${smashStreak}连砸!`, '#FEF08A', 20);
      }
    }

    // Charge 10-Ring Continuous Smash Fever Ring!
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
        juice.ring(cx, frontY, 120, '#FFD43B');
        juice.floatText(cx, anchorY - 66, '🔥 黄金无敌陨石! 无视陷阱!', '#FFD43B', 23);
      }
    }

    rings.shift();
    ensureRingsAhead();
  }

  function computeEnding() {
    if (floorsCleared >= 60) {
      return {
        title: '👑 千层塔咸鱼战神',
        badge: `☄️ 狂砸 ${floorsCleared} 层 · 轰飞 ${bossesBlasted} 大Boss!`,
        subtitle: `最高连续一指砸穿 ${maxStreak} 层 · 惊魂电梯被你干碎啦!`,
        img: assets.getEggy(heroId, 'pose'),
        accent: '#FFD43B',
      };
    }
    if (floorsCleared >= 20) {
      return {
        title: '🔥 黄金陨石破塔王',
        badge: `💥 砸穿 ${floorsCleared} 层 · 连击 ${maxStreak} 层!`,
        subtitle: '连砸10层触发黄金无敌陨石，连黑红尖刺也能一路碾碎!',
        img: assets.getProp('prop_fish'),
        accent: '#38BDF8',
      };
    }
    return {
      title: '🥚 惊魂电梯试炼生',
      badge: `✨ 突破 ${floorsCleared} 层 · ${score} 分`,
      subtitle: '看到黑红⚡尖刺松手停一下，转过去再按住狂砸!',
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

    // Rotate visible rings smoothly
    const rotCount = Math.min(rings.length, 12);
    for (let i = 0; i < rotCount; i++) {
      rings[i].rot = (rings[i].rot + rings[i].rotSpeed * dt) % (Math.PI * 2);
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

    const activeSmash = holding && graceTimer <= 0;
    const topTargetY = rings.length > 0 ? rings[0].worldY : eggyWorldY;

    if (activeSmash) {
      // Hold-to-Smash Salted-Fish Meteor Descent! (1.65x speed in Fever!)
      const smashSpeed = (feverTimer > 0 ? 1.65 : 1.0) * 495;
      fishSpin += (feverTimer > 0 ? 24 : 16) * dt;
      bounceCycle = 0;
      eggyWorldY += smashSpeed * dt;

      // Smash every ring crossed during this frame
      while (rings.length > 0 && eggyWorldY >= rings[0].worldY && phase === 'play' && holding && graceTimer <= 0) {
        handleSmashTopRing();
      }
    } else {
      // Happily bouncing in place on top ring while waiting out danger sectors!
      eggyWorldY = topTargetY;
      smashStreak = 0;
      if (feverTimer <= 0 && feverCharge > 0) {
        feverCharge = Math.max(0, feverCharge - dt * 4.2);
      }
      const prevBounce = bounceCycle;
      bounceCycle += dt * (graceTimer > 0 ? 2.0 : 2.55);
      if (bounceCycle >= 1) {
        bounceCycle -= 1;
        if (hasHeldEver || prevBounce < 1) {
          audio.play('boing', 0.32, 1.15);
        }
      }
    }

    // Smooth downward-tracking camera
    const desiredCamY = Math.max(camWorldY, eggyWorldY);
    camWorldY += (desiredCamY - camWorldY) * Math.min(1, dt * 18);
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
        hasHeldEver = true;
        graceTimer = 0; // Fresh press immediately lets player resume smashing!
      }
    } else if (type === 'pointerup' || type === 'pointercancel') {
      if (holdPointerId === null || pt.id === holdPointerId) {
        holdPointerId = null;
        if (!keyHolding) holding = false;
      }
    }
  }

  function drawWedge(ctx, ringY, a0, a1, topCol, sideCol, isTrap, isBossRing) {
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
      : (isBossRing ? '#FEF08A' : 'rgba(255, 255, 255, 0.36)');
    ctx.lineWidth = isTrap ? 2.2 : 1.3;
    ctx.stroke();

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
        ctx.moveTo(px - 4.5, py + 1);
        ctx.lineTo(px, py - 10);
        ctx.lineTo(px + 4.5, py + 1);
        ctx.closePath();
        ctx.fill();
      }

      if (sinMid > 0.15) {
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚡', sx, sy + 1);
      }
    }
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
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Determine visible rings on screen
    let maxVisIdx = -1;
    for (let i = 0; i < rings.length; i++) {
      const sy = anchorY + (rings[i].worldY - camWorldY);
      if (sy - ringRy > h + 40) break;
      maxVisIdx = i;
    }

    // --- PASS 1: Back Halves of Visible Rings (behind Central Column!) ---
    for (let i = maxVisIdx; i >= 0; i--) {
      const r = rings[i];
      const ryScreen = anchorY + (r.worldY - camWorldY);
      if (ryScreen + ringRy < -30) continue;
      const rPal = CHAPTER_PALETTES[r.chapter % CHAPTER_PALETTES.length];
      const step = (Math.PI * 2) / r.nSectors;

      for (let k = 0; k < r.nSectors; k++) {
        const a0 = r.rot + k * step + 0.028;
        const a1 = r.rot + (k + 1) * step - 0.028;
        if (Math.sin((a0 + a1) * 0.5) < 0) {
          const isTrap = r.traps[k];
          const c = rPal.wedges[k % rPal.wedges.length];
          const topCol = r.bossId ? '#FACC15' : (isTrap ? '#1A060D' : c.top);
          const sideCol = r.bossId ? '#B45309' : (isTrap ? '#7F1D1D' : c.side);
          drawWedge(ctx, ryScreen, a0, a1, topCol, sideCol, isTrap, !!r.bossId);
        }
      }
    }

    // --- PASS 2: Central Haunted-Castle Stone Elevator Column ---
    ctx.save();
    ctx.fillStyle = pal.pillar;
    ctx.fillRect(cx - colHalfW, 0, colHalfW * 2, h);

    // 3D cylindrical left highlight & right shadow bands (zero gradient alloc!)
    ctx.fillStyle = pal.pillarHi;
    ctx.fillRect(cx - colHalfW + 5, 0, 11, h);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(cx + colHalfW - 10, 0, 10, h);

    // Scrolling stone courses & glowing haunted elevator windows!
    const brickStep = 56;
    const offset = -(camWorldY % brickStep);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 1.5;
    for (let y = offset; y < h + brickStep; y += brickStep) {
      ctx.beginPath();
      ctx.moveTo(cx - colHalfW, y);
      ctx.lineTo(cx + colHalfW, y);
      ctx.stroke();

      // Glowing arched gothic window every 2 courses
      const courseNum = Math.round((y - offset + camWorldY) / brickStep);
      if (courseNum % 2 === 0) {
        ctx.fillStyle = feverTimer > 0 ? 'rgba(253, 224, 71, 0.35)' : 'rgba(56, 189, 248, 0.16)';
        roundRectPath(ctx, cx - 8, y + 14, 16, 24, 8);
        ctx.fill();
      }
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - colHalfW, 0);
    ctx.lineTo(cx - colHalfW, h);
    ctx.moveTo(cx + colHalfW, 0);
    ctx.lineTo(cx + colHalfW, h);
    ctx.stroke();
    ctx.restore();

    // --- PASS 3: Front Halves of Visible Rings + Perched 20-Floor Bosses! ---
    for (let i = maxVisIdx; i >= 0; i--) {
      const r = rings[i];
      const ryScreen = anchorY + (r.worldY - camWorldY);
      if (ryScreen + ringRy < -30) continue;
      const rPal = CHAPTER_PALETTES[r.chapter % CHAPTER_PALETTES.length];
      const step = (Math.PI * 2) / r.nSectors;

      for (let k = 0; k < r.nSectors; k++) {
        const a0 = r.rot + k * step + 0.028;
        const a1 = r.rot + (k + 1) * step - 0.028;
        if (Math.sin((a0 + a1) * 0.5) >= 0) {
          const isTrap = r.traps[k];
          const c = rPal.wedges[k % rPal.wedges.length];
          const topCol = r.bossId ? '#FACC15' : (isTrap ? '#1A060D' : c.top);
          const sideCol = r.bossId ? '#B45309' : (isTrap ? '#991B1B' : c.side);
          drawWedge(ctx, ryScreen, a0, a1, topCol, sideCol, isTrap, !!r.bossId);
        }
      }

      // Draw Boss Hunter standing on every 20th Golden Boss Ring!
      if (r.bossId) {
        const bossY = ryScreen + (ringRy + innerRy) * 0.5 - 24;
        const bx = cx + Math.sin(t * 4 + r.floorNum) * 26;
        drawSprite(ctx, assets.getHunter(r.bossId), bx, bossY, 84, 92, {
          rot: Math.sin(t * 7) * 0.07,
          shadow: true,
        });
        drawBadge(ctx, bx, bossY - 50, `👑 ${r.floorNum}层·${hunterShort(r.bossId)} +600`, {
          bg: 'rgba(127, 29, 29, 0.92)',
          color: '#FEF08A',
          border: '#FFD43B',
          fontSize: 11,
          h: 22,
          padX: 8,
        });
      }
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
      drawSprite(ctx, assets.getHunter(bf.id), bf.x, bf.y, 92, 102, {
        rot: bf.rot,
      });
    }
  }

  function drawHeroMeteor(ctx, w, h) {
    const activeSmash = holding && graceTimer <= 0 && phase === 'play';
    const isFever = feverTimer > 0;
    const frontOffsetY = (ringRy + innerRy) * 0.5;
    const baseScreenY = anchorY + (eggyWorldY - camWorldY) + frontOffsetY - 24;
    const hopOffset = activeSmash ? 0 : Math.sin(bounceCycle * Math.PI) * (graceTimer > 0 ? 62 : 42);
    const ey = baseScreenY - hopOffset;

    ctx.save();

    // Target Landing Spot Crosshair on top ring front wedge!
    if (rings.length > 0 && phase === 'play') {
      const topScreenY = anchorY + (rings[0].worldY - camWorldY) + frontOffsetY;
      const dangerUnder = !isFever && isFrontSectorTrap(rings[0]);
      ctx.strokeStyle = dangerUnder ? '#EF4444' : '#FEF08A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, topScreenY, 18, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Vertical Meteor Comet Flame Tail while smashing downward!
    if (activeSmash || isFever) {
      const tailH = isFever ? 128 : 86;
      ctx.fillStyle = isFever ? 'rgba(250, 204, 21, 0.36)' : 'rgba(56, 189, 248, 0.28)';
      ctx.beginPath();
      ctx.moveTo(cx - 24, ey);
      ctx.lineTo(cx, ey - tailH);
      ctx.lineTo(cx + 24, ey);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = isFever ? 'rgba(254, 240, 138, 0.58)' : 'rgba(186, 230, 253, 0.45)';
      ctx.beginPath();
      ctx.moveTo(cx - 13, ey);
      ctx.lineTo(cx, ey - tailH * 0.7);
      ctx.lineTo(cx + 13, ey);
      ctx.closePath();
      ctx.fill();
    }

    // Circular 🔥 黄金无敌陨石环 around Eggy (fills 0..10 on continuous smash, blazes gold in Fever!)
    const ringR = 40;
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

    // Squash-and-stretch on idle bounce vs taut meteor spin when holding!
    let scaleX = 1;
    let scaleY = 1;
    if (!activeSmash && bounceCycle < 0.14) {
      const sq = (0.14 - bounceCycle) / 0.14;
      scaleX = 1 + sq * 0.18;
      scaleY = 1 - sq * 0.16;
    } else if (activeSmash) {
      scaleX = 0.92;
      scaleY = 1.1;
    }

    const pose = phase === 'ko' ? 'sit' : (activeSmash && heroId === 'red' ? 'angry' : 'pose');
    const blinkAlpha = graceTimer > 0 && Math.floor(t * 16) % 2 === 0 ? 0.55 : 1;
    drawSprite(ctx, assets.getEggy(heroId, pose), cx, ey, 68, 68, {
      scaleX,
      scaleY,
      rot: activeSmash ? Math.sin(t * 28) * 0.14 : 0,
      alpha: blinkAlpha,
      shadow: !activeSmash,
    });

    // Spinning Salted-Fish Meteor Blades when holding or in Fever!
    if (activeSmash || isFever) {
      const bladeCount = isFever ? 2 : 1;
      for (let b = 0; b < bladeCount; b++) {
        const ang = fishSpin + b * Math.PI;
        drawSprite(
          ctx,
          assets.getProp('prop_fish'),
          cx + Math.cos(ang) * 38,
          ey + Math.sin(ang) * 18,
          44,
          44,
          { rot: ang + 1.2 },
        );
      }
    }
    ctx.restore();

    // 0.2s Animated Press-and-Hold Finger Cue before first hold!
    if (phase === 'play' && !hasHeldEver) {
      const safe = bridge.getSafeRect();
      const gy = Math.min(safe.bottom - 74, h * 0.77);
      const pressScale = 0.86 + (Math.sin(t * 4.5) * 0.5 + 0.5) * 0.24;

      ctx.save();
      ctx.fillStyle = 'rgba(255, 212, 59, 0.28)';
      ctx.beginPath();
      ctx.arc(cx, gy, 26 * pressScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.font = '700 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('👆', cx, gy + 3);

      drawBadge(ctx, cx, gy + 44, '按住变咸鱼陨石狂砸 · 遇黑红⚡松手停!', {
        bg: 'rgba(15, 23, 42, 0.88)',
        color: '#FEF08A',
        border: 'rgba(255, 212, 59, 0.55)',
        fontSize: 13,
        h: 28,
        padX: 12,
      });
      ctx.restore();
    } else if (isFever && phase === 'play') {
      const safe = bridge.getSafeRect();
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
    const bossProg = (floorsCleared % 20) / 20;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    roundRectPath(ctx, floorX, y - pillH * 0.5, floorW, pillH, 16);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Mini 20-floor Boss progress bar inside floor pill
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
    holdPointerId = null;
    keyHolding = false;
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
