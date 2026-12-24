import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, EGGY_INFO, HUNTERS } from '../../../shared/assets.js';
import {
  roundRectPath,
  hitRect,
  drawSprite,
  drawBadge,
  drawSoundButton,
  createJuice,
  drawResultCard,
} from '../../../shared/canvas-ui.js';

const EGGY_ORDER = ['yellow', 'red', 'pink', 'blue', 'black'];
const GRAVITY = 370;
const WALL_RESTITUTION = 0.82;
const TOTAL_STAGES = 5;
const SHOTS_PER_STAGE = 3;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function hunterShort(id) {
  for (let i = 0; i < HUNTERS.length; i++) {
    if (HUNTERS[i].id === id) return HUNTERS[i].short;
  }
  return '追捕者';
}

function isFishSkillEggy(eggyId) {
  return eggyId === 'red' || eggyId === 'black';
}

// 5 Escalating Destructible Castle Stage Blueprints (base units relative to castle floor center)
// Blocks: [ox, oyBottom, w, h, 'wood'|'ice']
// TNTs: [ox, oyCenter]
// Springs: [ox, oyCenter]
// Hunters: [id, ox, oyBottom, isBoss]
const STAGE_BLUEPRINTS = [
  // Stage 1: Twin-Pillar Ice Arch + Center TNT Barrel
  {
    name: '古堡前哨',
    blocks: [
      [-66, 0, 22, 58, 'wood'],
      [66, 0, 22, 58, 'wood'],
      [-32, 0, 14, 48, 'ice'],
      [32, 0, 14, 48, 'ice'],
      [0, 58, 174, 16, 'ice'],
      [-48, 74, 40, 14, 'wood'],
      [48, 74, 40, 14, 'wood'],
    ],
    tnts: [[0, 24]],
    springs: [],
    hunters: [
      ['clown', -48, 88, false],
      ['catgirl', 48, 88, false],
    ],
  },
  // Stage 2: Pinball Side-Bumper Bunker
  {
    name: '弹簧折射堡',
    blocks: [
      [-46, 0, 20, 60, 'wood'],
      [46, 0, 20, 60, 'wood'],
      [0, 60, 122, 16, 'wood'],
      [-34, 76, 16, 52, 'ice'],
      [34, 76, 16, 52, 'ice'],
      [0, 128, 102, 15, 'ice'],
    ],
    tnts: [[0, 98]],
    springs: [
      [-118, 82],
      [118, 82],
    ],
    hunters: [
      ['eileen', 0, 0, false],
      ['stella', 0, 143, false],
    ],
  },
  // Stage 3: Triple-Tier Chain-TNT Pagoda
  {
    name: '连环火药塔',
    blocks: [
      [-104, 0, 18, 56, 'wood'],
      [-46, 0, 18, 56, 'ice'],
      [-75, 56, 84, 15, 'wood'],
      [46, 0, 18, 56, 'ice'],
      [104, 0, 18, 56, 'wood'],
      [75, 56, 84, 15, 'wood'],
      [-34, 71, 18, 54, 'wood'],
      [34, 71, 18, 54, 'wood'],
      [0, 125, 104, 16, 'ice'],
    ],
    tnts: [
      [-75, 23],
      [75, 23],
    ],
    springs: [[0, 26]],
    hunters: [
      ['clown', -75, 71, false],
      ['catgirl', 75, 71, false],
      ['eileen', 0, 141, false],
    ],
  },
  // Stage 4: Diamond Ricochet Ice Vault
  {
    name: '天顶冰晶阵',
    blocks: [
      [-86, 0, 22, 64, 'wood'],
      [86, 0, 22, 64, 'wood'],
      [0, 0, 20, 64, 'wood'],
      [-43, 64, 96, 15, 'ice'],
      [43, 64, 96, 15, 'ice'],
      [-56, 79, 18, 52, 'ice'],
      [56, 79, 18, 52, 'ice'],
      [0, 131, 144, 15, 'ice'],
    ],
    tnts: [
      [-43, 24],
      [43, 24],
    ],
    springs: [
      [-122, 56],
      [122, 56],
      [0, 196],
    ],
    hunters: [
      ['stella', -43, 79, false],
      ['catgirl', 43, 79, false],
      ['eileen', 0, 146, false],
    ],
  },
  // Stage 5: Giant Boss 疯象·莫比 Citadel
  {
    name: '疯象王座',
    blocks: [
      [-108, 0, 20, 62, 'wood'],
      [-56, 0, 18, 62, 'ice'],
      [-82, 62, 78, 15, 'wood'],
      [56, 0, 18, 62, 'ice'],
      [108, 0, 20, 62, 'wood'],
      [82, 62, 78, 15, 'wood'],
      [-36, 0, 22, 76, 'wood'],
      [36, 0, 22, 76, 'wood'],
      [0, 76, 108, 18, 'wood'],
      [-44, 94, 16, 56, 'ice'],
      [44, 94, 16, 56, 'ice'],
      [0, 150, 114, 14, 'ice'],
    ],
    tnts: [
      [-82, 24],
      [82, 24],
      [0, 26],
    ],
    springs: [
      [-124, 112],
      [124, 112],
    ],
    hunters: [
      ['clown', -82, 77, false],
      ['stella', 82, 77, false],
      ['elephant', 0, 94, true],
    ],
  },
];

export function createDetail(progress, bridge) {
  const audio = progress._audio || (progress._audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_pose'], ['eggies', 'yellow_std'], ['eggies', 'yellow_sit'],
    ['eggies', 'red_angry'], ['eggies', 'red_cheer'], ['eggies', 'red_sit'],
    ['eggies', 'pink_pose'], ['eggies', 'pink_std'], ['eggies', 'pink_sit'],
    ['eggies', 'blue_pose'], ['eggies', 'blue_std'], ['eggies', 'blue_sit'],
    ['eggies', 'black_pose'], ['eggies', 'black_std'], ['eggies', 'black_sit'],
    ['props', 'prop_fish'],
    ['hunters', 'clown'],
    ['hunters', 'catgirl'],
    ['hunters', 'eileen'],
    ['hunters', 'stella'],
    ['hunters', 'elephant'],
  ]);

  let W = 390;
  let H = 844;
  let layoutReady = false;
  let t = 0;

  // Dynamic responsive arena coordinates
  let arenaLeft = 20;
  let arenaRight = 370;
  let arenaTop = 64;
  let floorY = 470;
  let ledgeHalfW = 148;
  let slingX = 195;
  let slingY = 700;

  // Game & Stage State: 'aim' | 'flying' | 'settling' | 'stageClear' | 'gameOver' | 'result'
  let state = 'aim';
  let stateTimer = 0;
  let stageIdx = 0; // 0..4
  let shotsLeft = SHOTS_PER_STAGE;
  let eggyCursor = 0;
  let currentEggyId = 'yellow';
  let score = 0;
  let huntersBlasted = 0;
  let tntsBlasted = 0;
  let stagesCleared = 0;
  let wonAll = false;
  let hasFiredEver = false;
  let hasFiredStage = false;
  let totalShotsFired = 0;
  let skillUsed = false;
  let flightElapsed = 0;
  let wallFlashL = 0;
  let wallFlashR = 0;
  let wallFlashT = 0;

  // Aiming state
  let aiming = false;
  let aimPointerId = null;
  let dragAnchorX = 195;
  let dragAnchorY = 700;
  let useRelativeGrab = false;
  let aimAngle = -Math.PI * 0.5;
  let aimPower = 0;
  let pouchX = 195;
  let pouchY = 700;

  // Reusable trajectory preview buffer (zero per-frame allocations)
  const previewPts = Array.from({ length: 30 }, () => ({ x: 0, y: 0, bounce: false }));
  let previewCount = 0;

  // Stage Entities
  const blocks = []; // { x, y, w, h, mat, hp, maxHp, vy, rot, flash } (x = centerX, y = bottomY)
  const tnts = []; // { x, y, r, fuseTimer, exploded }
  const springs = []; // { x, y, r, pulse }
  const hunters = []; // { id, x, y, r, drawSize, hp, maxHp, vy, isBoss, flash } (y = bottomY)
  const flyingEggies = []; // { id, x, y, vx, vy, r, rot, fishAura, trail: [{x,y}] }
  const ragdolls = []; // { id, x, y, vx, vy, rot, vrot, size, life }
  const shards = []; // { x, y, vx, vy, w, h, rot, vrot, color, life }

  let soundRect = null;
  let resultBtnRect = null;
  let bgCacheKey = '';
  let bgGrad = null;

  function computeArenaMetrics() {
    const safe = bridge.getSafeRect();
    arenaLeft = safe.left + 8;
    arenaRight = safe.right - 8;
    arenaTop = safe.top + 52;
    slingX = W * 0.5;
    slingY = safe.bottom - 140;
    // Leave ample room between castle floor ledge and Golden Slingshot on all aspect ratios!
    floorY = Math.round(clamp(arenaTop + (slingY - arenaTop) * 0.66, arenaTop + 205, slingY - 108));
    const sx = Math.min(1.06, (arenaRight - arenaLeft) / 316);
    ledgeHalfW = 140 * sx;
  }

  function loadNextEggy() {
    currentEggyId = EGGY_ORDER[eggyCursor % EGGY_ORDER.length];
    pouchX = slingX;
    pouchY = slingY;
    skillUsed = false;
    aiming = false;
    aimPointerId = null;
    aimPower = 0;
  }

  function buildStage(idx) {
    computeArenaMetrics();
    const bp = STAGE_BLUEPRINTS[idx % STAGE_BLUEPRINTS.length];
    const sx = Math.min(1.06, (arenaRight - arenaLeft) / 316);
    const sy = Math.min(1.02, (floorY - arenaTop) / 260);

    blocks.length = 0;
    tnts.length = 0;
    springs.length = 0;
    hunters.length = 0;
    flyingEggies.length = 0;
    shards.length = 0;

    for (let i = 0; i < bp.blocks.length; i++) {
      const [ox, oyBottom, bw, bh, mat] = bp.blocks[i];
      const hp = mat === 'wood' ? 2 : 1;
      blocks.push({
        x: slingX + ox * sx,
        y: floorY - oyBottom * sy,
        w: bw * sx,
        h: bh * sy,
        mat,
        hp,
        maxHp: hp,
        vy: 0,
        rot: 0,
        flash: 0,
      });
    }

    for (let i = 0; i < bp.tnts.length; i++) {
      const [ox, oyCenter] = bp.tnts[i];
      tnts.push({
        x: slingX + ox * sx,
        y: floorY - oyCenter * sy,
        r: 21 * Math.min(1.05, sx),
        fuseTimer: -1,
        exploded: false,
      });
    }

    for (let i = 0; i < bp.springs.length; i++) {
      const [ox, oyCenter] = bp.springs[i];
      springs.push({
        x: slingX + ox * sx,
        y: floorY - oyCenter * sy,
        r: 22 * Math.min(1.05, sx),
        pulse: 0,
      });
    }

    for (let i = 0; i < bp.hunters.length; i++) {
      const [hid, ox, oyBottom, isBoss] = bp.hunters[i];
      hunters.push({
        id: hid,
        x: slingX + ox * sx,
        y: floorY - oyBottom * sy,
        r: (isBoss ? 40 : 25) * Math.min(1.05, sx),
        drawSize: (isBoss ? 114 : 70) * Math.min(1.05, sx),
        hp: isBoss ? 3 : 1,
        maxHp: isBoss ? 3 : 1,
        vy: 0,
        isBoss,
        flash: 0,
      });
    }

    shotsLeft = SHOTS_PER_STAGE;
    hasFiredStage = false;
    state = 'aim';
    stateTimer = 0;
    loadNextEggy();
  }

  function buildRun() {
    stageIdx = 0;
    eggyCursor = 0;
    score = 0;
    huntersBlasted = 0;
    tntsBlasted = 0;
    stagesCleared = 0;
    wonAll = false;
    hasFiredEver = false;
    totalShotsFired = 0;
    ragdolls.length = 0;
    juice.clear();
    buildStage(0);
  }

  function spawnBlockShards(b) {
    const colA = b.mat === 'ice' ? '#7DD3FC' : '#D97706';
    const colB = b.mat === 'ice' ? '#E0F2FE' : '#92400E';
    for (let k = 0; k < 6; k++) {
      if (shards.length >= 64) break;
      const ang = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
      const sp = 110 + Math.random() * 190;
      shards.push({
        x: b.x + (Math.random() - 0.5) * b.w * 0.6,
        y: b.y - b.h * 0.5,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 50,
        w: 7 + Math.random() * 8,
        h: 5 + Math.random() * 6,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 14,
        color: k % 2 === 0 ? colA : colB,
        life: 0.55 + Math.random() * 0.25,
      });
    }
  }

  function damageBlock(idx, dmg) {
    const b = blocks[idx];
    if (!b) return false;
    b.hp -= dmg;
    b.flash = 0.14;
    if (b.hp > 0) {
      audio.play('crack', 0.68, 1.05);
      return false;
    }
    score += b.mat === 'wood' ? 45 : 30;
    audio.play('crack', 0.8, b.mat === 'ice' ? 1.24 : 0.96);
    spawnBlockShards(b);
    blocks[idx] = blocks[blocks.length - 1];
    blocks.pop();
    return true;
  }

  function damageHunter(idx, dmg, knockVx, knockVy) {
    const hu = hunters[idx];
    if (!hu) return;
    hu.hp -= dmg;
    hu.flash = 0.16;
    if (hu.hp > 0) {
      audio.play('fish_slap', 0.82, 0.95);
      juice.addShake(9);
      juice.floatText(hu.x, hu.y - hu.drawSize * 0.7, `啪! Boss -${dmg}`, '#FEF08A', 20);
      return;
    }

    huntersBlasted++;
    const pts = hu.isBoss ? 900 : 280;
    score += pts;

    audio.play(hu.isBoss ? 'rocket' : 'fish_slap', 0.88, hu.isBoss ? 1.02 : 1.1);
    audio.play('slam', 0.8, 1.08);
    juice.addShake(hu.isBoss ? 24 : 13);
    juice.burst(hu.x, hu.y - hu.drawSize * 0.45, hu.isBoss ? 34 : 18, ['#FFD43B', '#FF7EB6', '#38BDF8', '#FFFFFF'], 320, 7);
    juice.floatText(hu.x, hu.y - hu.drawSize * 0.7, `💥 轰飞${hunterShort(hu.id)}! +${pts}`, '#FFD43B', hu.isBoss ? 25 : 21);

    const side = knockVx >= 0 ? 1 : -1;
    ragdolls.push({
      id: hu.id,
      x: hu.x,
      y: hu.y - hu.drawSize * 0.42,
      vx: Math.abs(knockVx) > 60 ? knockVx : side * 260,
      vy: Math.min(-340, knockVy - 220),
      rot: 0,
      vrot: side * 14,
      size: hu.drawSize,
      life: 1.2,
    });

    hunters[idx] = hunters[hunters.length - 1];
    hunters.pop();
  }

  function detonateTnt(tntObj) {
    if (tntObj.exploded) return;
    tntObj.exploded = true;
    tntsBlasted++;
    score += 150;

    const bx = tntObj.x;
    const by = tntObj.y;
    const blastR = 134;

    audio.play('firework', 0.9, 0.95);
    audio.play('slam', 0.92, 0.92);
    juice.addShake(22);
    juice.ring(bx, by, blastR, '#FFD43B');
    juice.ring(bx, by, blastR * 0.72, '#FF595E');
    juice.burst(bx, by, 32, ['#FFD43B', '#F97316', '#EF4444', '#FFFFFF'], 360, 8);
    juice.floatText(bx, by - 28, '💣 大爆破! +150', '#FFD43B', 23);

    // Destroy blocks in blast radius
    for (let i = blocks.length - 1; i >= 0; i--) {
      const b = blocks[i];
      const bcY = b.y - b.h * 0.5;
      if (Math.hypot(b.x - bx, bcY - by) <= blastR + Math.max(b.w, b.h) * 0.35) {
        damageBlock(i, 3);
      }
    }

    // Blast Hunters sky-high!
    for (let i = hunters.length - 1; i >= 0; i--) {
      const hu = hunters[i];
      const hcY = hu.y - hu.drawSize * 0.42;
      const dx = hu.x - bx;
      const dy = hcY - by;
      const d = Math.hypot(dx, dy);
      if (d <= blastR + hu.r) {
        const ang = d > 1 ? Math.atan2(dy, dx) : -Math.PI * 0.5;
        damageHunter(i, 2, Math.cos(ang) * 420, Math.sin(ang) * 420 - 240);
      }
    }

    // Chain-detonate nearby TNT barrels with a juicy 0.09s fuse beat!
    for (let i = 0; i < tnts.length; i++) {
      const other = tnts[i];
      if (!other.exploded && other.fuseTimer < 0) {
        if (Math.hypot(other.x - bx, other.y - by) <= blastR + other.r) {
          other.fuseTimer = 0.09;
        }
      }
    }

    // Propel nearby airborne Eggies outward!
    for (let i = 0; i < flyingEggies.length; i++) {
      const eg = flyingEggies[i];
      const dx = eg.x - bx;
      const dy = eg.y - by;
      const d = Math.hypot(dx, dy) || 1;
      if (d < blastR + 24) {
        eg.vx += (dx / d) * 320;
        eg.vy += (dy / d) * 320 - 120;
      }
    }
  }

  function computeAimFromPointer(pt) {
    const dx = pt.x - dragAnchorX;
    const dy = pt.y - dragAnchorY;
    const dist = Math.hypot(dx, dy);

    if (!useRelativeGrab && pt.y <= floorY + 20 && (pt.y - slingY) < -12) {
      // Direct Drag-Toward-Target mode when touching directly in upper castle arena!
      const tdx = pt.x - slingX;
      const tdy = pt.y - slingY;
      aimAngle = clamp(Math.atan2(tdy, tdx), -Math.PI + 0.30, -0.30);
      aimPower = clamp(Math.hypot(tdx, tdy) / 155, 0.52, 1.0);
    } else if (dy < -14) {
      // Upward drag from lower aiming area
      aimAngle = clamp(Math.atan2(dy, dx), -Math.PI + 0.28, -0.28);
      aimPower = clamp(dist / 115, 0.38, 1.0);
    } else {
      // Classic Slingshot Pull-Back mode from anywhere in lower aiming area!
      if (dist < 7) {
        aimPower = 0;
        pouchX = slingX;
        pouchY = slingY;
        previewCount = 0;
        return;
      }
      const launchX = -dx;
      const launchY = -Math.max(18, dy);
      aimAngle = clamp(Math.atan2(launchY, launchX), -Math.PI + 0.28, -0.28);
      aimPower = clamp(dist / 84, 0.22, 1.0);
    }

    const pullLen = aimPower * 54;
    const safe = bridge.getSafeRect();
    pouchX = clamp(slingX - Math.cos(aimAngle) * pullLen, arenaLeft + 24, arenaRight - 24);
    pouchY = clamp(slingY - Math.sin(aimAngle) * pullLen, slingY - 12, safe.bottom - 18);

    updateTrajectoryPreview(aimAngle, aimPower);
  }

  function updateTrajectoryPreview(angle, power) {
    previewCount = 0;
    if (power < 0.18) return;
    const speed = 530 + power * 330;
    let sx = slingX;
    let sy = slingY;
    let vx = Math.cos(angle) * speed;
    let vy = Math.sin(angle) * speed;
    const r = 18;
    const dtStep = 0.032;
    let wallBounces = 0;
    let postBounceSteps = 0;

    for (let step = 0; step < 28; step++) {
      vy += GRAVITY * dtStep;
      sx += vx * dtStep;
      sy += vy * dtStep;
      let bounced = false;

      if (sx - r < arenaLeft) {
        sx = arenaLeft + r;
        vx = Math.abs(vx) * WALL_RESTITUTION;
        wallBounces++;
        bounced = true;
      } else if (sx + r > arenaRight) {
        sx = arenaRight - r;
        vx = -Math.abs(vx) * WALL_RESTITUTION;
        wallBounces++;
        bounced = true;
      }
      if (sy - r < arenaTop) {
        sy = arenaTop + r;
        vy = Math.abs(vy) * WALL_RESTITUTION;
        wallBounces++;
        bounced = true;
      }

      const slot = previewPts[previewCount++];
      slot.x = sx;
      slot.y = sy;
      slot.bounce = bounced;

      if (wallBounces >= 1) {
        postBounceSteps++;
        if (postBounceSteps >= 10 || wallBounces >= 2) break;
      }
      if (sy > slingY + 40) break;
    }
  }

  function fireSlingshot() {
    if (aimPower < 0.18 || shotsLeft <= 0) {
      aiming = false;
      pouchX = slingX;
      pouchY = slingY;
      previewCount = 0;
      return;
    }

    hasFiredEver = true;
    hasFiredStage = true;
    totalShotsFired++;
    shotsLeft--;
    eggyCursor++;
    state = 'flying';
    flightElapsed = 0;
    skillUsed = false;

    const speed = 530 + aimPower * 330;
    flyingEggies.length = 0;
    flyingEggies.push({
      id: currentEggyId,
      x: slingX,
      y: slingY,
      vx: Math.cos(aimAngle) * speed,
      vy: Math.sin(aimAngle) * speed,
      r: 20,
      rot: 0,
      fishAura: false,
      ledgeBounces: 0,
      stallTime: 0,
    });

    pouchX = slingX;
    pouchY = slingY;
    aiming = false;
    aimPower = 0;
    previewCount = 0;

    audio.play('rocket', 0.78, 1.15);
    audio.play('boing', 0.8, 1.08);
    juice.ring(slingX, slingY, 64, '#FFD43B');
  }

  function triggerMidAirSkill() {
    if (state !== 'flying' || skillUsed || flyingEggies.length === 0) return;
    skillUsed = true;
    const lead = flyingEggies[0];

    if (isFishSkillEggy(lead.id)) {
      // 🐟 咸鱼重锤爆破! Huge shockwave + comet boost!
      lead.fishAura = true;
      const curSp = Math.hypot(lead.vx, lead.vy) || 400;
      const boostSp = Math.min(920, curSp * 1.3);
      lead.vx = (lead.vx / curSp) * boostSp;
      lead.vy = (lead.vy / curSp) * boostSp;

      const blastR = 128;
      audio.play('fish_slap', 0.92, 1.04);
      audio.play('slam', 0.88, 1.06);
      audio.play('combo', 0.78, 1.2);
      juice.addShake(18);
      juice.ring(lead.x, lead.y, blastR, '#FFD43B');
      juice.burst(lead.x, lead.y, 24, ['#FFD43B', '#FF595E', '#FFFFFF'], 320, 7);
      juice.floatText(lead.x, lead.y - 30, '🐟 咸鱼重锤爆破!', '#FFD43B', 23);

      for (let i = blocks.length - 1; i >= 0; i--) {
        const b = blocks[i];
        if (Math.hypot(b.x - lead.x, (b.y - b.h * 0.5) - lead.y) <= blastR) {
          damageBlock(i, 2);
        }
      }
      for (let i = 0; i < tnts.length; i++) {
        const tn = tnts[i];
        if (!tn.exploded && Math.hypot(tn.x - lead.x, tn.y - lead.y) <= blastR + tn.r) {
          detonateTnt(tn);
        }
      }
      for (let i = hunters.length - 1; i >= 0; i--) {
        const hu = hunters[i];
        const hcY = hu.y - hu.drawSize * 0.42;
        const d = Math.hypot(hu.x - lead.x, hcY - lead.y);
        if (d <= blastR + hu.r) {
          const ang = Math.atan2(hcY - lead.y, hu.x - lead.x);
          damageHunter(i, 2, Math.cos(ang) * 380, Math.sin(ang) * 380 - 180);
        }
      }
    } else {
      // ✨ 三连分身蛋! Splits into 3 bouncing Eggies!
      const baseAng = Math.atan2(lead.vy, lead.vx);
      const sp = Math.min(880, Math.max(460, Math.hypot(lead.vx, lead.vy) * 1.14));
      const cloneColors = ['pink', 'blue'];
      const offsets = [-0.34, 0.34];

      lead.vx = Math.cos(baseAng) * sp;
      lead.vy = Math.sin(baseAng) * sp;

      for (let k = 0; k < 2; k++) {
        const a = baseAng + offsets[k];
        flyingEggies.push({
          id: cloneColors[k],
          x: lead.x,
          y: lead.y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          r: 17,
          rot: 0,
          fishAura: false,
          ledgeBounces: lead.ledgeBounces || 0,
          stallTime: 0,
        });
      }

      audio.play('pop', 0.85, 1.2);
      audio.play('combo', 0.85, 1.16);
      juice.addShake(11);
      juice.ring(lead.x, lead.y, 78, '#38BDF8');
      juice.burst(lead.x, lead.y, 20, ['#FFD43B', '#FF7EB6', '#4CC9F0', '#FFFFFF'], 280, 6);
      juice.floatText(lead.x, lead.y - 28, '✨ 三连分身蛋!', '#38BDF8', 23);
    }
  }

  function updateStructuralGravity(dt) {
    const ledgeL = slingX - ledgeHalfW;
    const ledgeR = slingX + ledgeHalfW;

    // Blocks topple/fall when their support underneath shatters!
    for (let i = blocks.length - 1; i >= 0; i--) {
      const b = blocks[i];
      if (!b) continue;
      if (b.flash > 0) b.flash -= dt;

      let supportY = Infinity;
      if (b.x + b.w * 0.35 >= ledgeL && b.x - b.w * 0.35 <= ledgeR) {
        supportY = floorY;
      }
      for (let j = 0; j < blocks.length; j++) {
        if (i === j) continue;
        const other = blocks[j];
        const otherTop = other.y - other.h;
        if (otherTop >= b.y - 5) {
          const overlap = Math.min(b.x + b.w * 0.44, other.x + other.w * 0.44) - Math.max(b.x - b.w * 0.44, other.x - other.w * 0.44);
          if (overlap > 4 && otherTop < supportY) {
            supportY = otherTop;
          }
        }
      }

      if (b.y < supportY - 1.5) {
        b.vy += 620 * dt;
        b.y += b.vy * dt;

        // Check if falling block crushes a TNT barrel below!
        for (let k = 0; k < tnts.length; k++) {
          const tn = tnts[k];
          if (!tn.exploded && Math.abs(b.x - tn.x) < b.w * 0.5 + tn.r * 0.7 && Math.abs(b.y - tn.y) < tn.r + 8 && b.vy > 110) {
            detonateTnt(tn);
          }
        }
        // Guard against swap-and-pop mutation from detonateTnt()
        if (i >= blocks.length || blocks[i] !== b) continue;

        if (b.y >= supportY) {
          const impactVy = b.vy;
          b.y = supportY;
          b.vy = 0;
          if (impactVy > 220) {
            damageBlock(i, 1);
            continue;
          }
        }
      } else {
        b.y = supportY;
        b.vy = 0;
      }

      if (i < blocks.length && blocks[i] === b && b.y > H + 80) {
        blocks[i] = blocks[blocks.length - 1];
        blocks.pop();
      }
    }

    // Perched Hunters fall when their platform collapses!
    for (let i = hunters.length - 1; i >= 0; i--) {
      const hu = hunters[i];
      if (!hu) continue;
      if (hu.flash > 0) hu.flash -= dt;

      let supportY = Infinity;
      if (hu.x >= ledgeL && hu.x <= ledgeR) {
        supportY = floorY;
      }
      for (let j = 0; j < blocks.length; j++) {
        const b = blocks[j];
        const bTop = b.y - b.h;
        if (bTop >= hu.y - 8 && Math.abs(hu.x - b.x) <= b.w * 0.5 + hu.r * 0.45) {
          if (bTop < supportY) supportY = bTop;
        }
      }

      if (hu.y < supportY - 1.5) {
        hu.vy += 620 * dt;
        hu.y += hu.vy * dt;

        // Falling onto a TNT barrel triggers explosion!
        for (let k = 0; k < tnts.length; k++) {
          const tn = tnts[k];
          if (!tn.exploded && Math.hypot(hu.x - tn.x, (hu.y - hu.r) - tn.y) <= hu.r + tn.r) {
            detonateTnt(tn);
            break;
          }
        }
        if (i >= hunters.length || hunters[i] !== hu) continue;

        if (hu.y >= supportY) {
          const impactVy = hu.vy;
          hu.y = supportY;
          hu.vy = 0;
          if (impactVy > 195) {
            damageHunter(i, 1, (Math.random() < 0.5 ? -1 : 1) * 180, -240);
            continue;
          }
        }
      } else {
        hu.y = supportY;
        hu.vy = 0;
      }

      if (i < hunters.length && hunters[i] === hu && hu.y > H + 40) {
        damageHunter(i, 3, 120, -260);
      }
    }
  }

  function retireFlyingEggy(idx, withPuff = false) {
    const eg = flyingEggies[idx];
    if (eg && withPuff) {
      juice.burst(eg.x, eg.y, 8, ['#FFD43B', '#38BDF8', '#FFFFFF'], 135, 4);
      audio.play('pop', 0.36, 1.22);
    }
    flyingEggies[idx] = flyingEggies[flyingEggies.length - 1];
    flyingEggies.pop();
  }

  function stepFlyingEggies(dt) {
    const SUBSTEPS = 3;
    const sdt = dt / SUBSTEPS;
    const safe = bridge.getSafeRect();

    for (let s = 0; s < SUBSTEPS; s++) {
      for (let i = flyingEggies.length - 1; i >= 0; i--) {
        const eg = flyingEggies[i];
        eg.vy += GRAVITY * sdt;
        eg.x += eg.vx * sdt;
        eg.y += eg.vy * sdt;
        eg.rot += eg.vx * 0.014 * sdt;

        // Crisp Pinball Arena Wall Ricochets (restitution = 0.82)!
        if (eg.x - eg.r < arenaLeft) {
          eg.x = arenaLeft + eg.r;
          eg.vx = Math.abs(eg.vx) * WALL_RESTITUTION;
          wallFlashL = 1.0;
          audio.play('boing', 0.5, 1.22);
        } else if (eg.x + eg.r > arenaRight) {
          eg.x = arenaRight - eg.r;
          eg.vx = -Math.abs(eg.vx) * WALL_RESTITUTION;
          wallFlashR = 1.0;
          audio.play('boing', 0.5, 1.22);
        }
        if (eg.y - eg.r < arenaTop) {
          eg.y = arenaTop + eg.r;
          eg.vy = Math.abs(eg.vy) * WALL_RESTITUTION;
          wallFlashT = 1.0;
          audio.play('boing', 0.52, 1.28);
        }

        // Bounce off stone castle foundation ledge top (retire cleanly once spent instead of vibrating for 4s!)
        if (
          eg.vy > 0 &&
          eg.x >= slingX - ledgeHalfW - 8 &&
          eg.x <= slingX + ledgeHalfW + 8 &&
          eg.y + eg.r >= floorY &&
          eg.y - eg.r < floorY + 16
        ) {
          eg.ledgeBounces = (eg.ledgeBounces || 0) + 1;
          const nextVy = Math.abs(eg.vy) * 0.68;
          eg.vx *= 0.86;
          if (eg.ledgeBounces >= 2 || nextVy < 180) {
            retireFlyingEggy(i, true);
            continue;
          }
          eg.y = floorY - eg.r;
          eg.vy = -nextVy;
          audio.play('pop', 0.45, 1.05);
        }

        // 1. Check 🟢 Q弹弹簧垫 Pinball Boosters!
        for (let k = 0; k < springs.length; k++) {
          const sp = springs[k];
          const dx = eg.x - sp.x;
          const dy = eg.y - sp.y;
          const d = Math.hypot(dx, dy);
          if (d > 0.001 && d <= eg.r + sp.r) {
            const nx = dx / d;
            const ny = dy / d;
            eg.x = sp.x + nx * (eg.r + sp.r + 2);
            eg.y = sp.y + ny * (eg.r + sp.r + 2);
            const curSpeed = Math.hypot(eg.vx, eg.vy) || 420;
            const boosted = clamp(curSpeed * 1.35, 580, 940);
            eg.vx = nx * boosted;
            eg.vy = ny * boosted;
            eg.ledgeBounces = 0;
            eg.stallTime = 0;
            sp.pulse = 1.0;
            score += 35;
            audio.play('boing', 0.85, 1.28);
            juice.ring(sp.x, sp.y, 62, '#4ADE80');
          }
        }

        // 2. Check 💣 爆破炸药桶 TNT Barrels!
        for (let k = 0; k < tnts.length; k++) {
          const tn = tnts[k];
          if (!tn.exploded && Math.hypot(eg.x - tn.x, eg.y - tn.y) <= eg.r + tn.r) {
            detonateTnt(tn);
          }
        }

        // 3. Check Wood & Ice Castle Blocks!
        for (let k = blocks.length - 1; k >= 0; k--) {
          const b = blocks[k];
          const left = b.x - b.w * 0.5;
          const right = b.x + b.w * 0.5;
          const top = b.y - b.h;
          const bot = b.y;
          const nearX = clamp(eg.x, left, right);
          const nearY = clamp(eg.y, top, bot);
          const dx = eg.x - nearX;
          const dy = eg.y - nearY;
          const dSq = dx * dx + dy * dy;

          if (dSq <= eg.r * eg.r) {
            const isIce = b.mat === 'ice';
            const shattered = damageBlock(k, eg.fishAura ? 2 : 1);
            juice.addShake(shattered ? 7 : 4);

            if (isIce && shattered) {
              // Plow cleanly through shattered ice with slight momentum tax!
              eg.vx *= 0.82;
              eg.vy *= 0.82;
            } else if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) {
              // Center penetrated inside AABB: eject out nearest unobstructed face (never wedge into floorY!)
              const dL = eg.x - left;
              const dR = right - eg.x;
              const dT = eg.y - top;
              const dB = (bot + eg.r + 4 >= floorY) ? 1e9 : (bot - eg.y);
              const minFace = Math.min(dL, dR, dT, dB);
              if (minFace === dL) {
                eg.x = left - eg.r - 1.5;
                eg.vx = -Math.max(180, Math.abs(eg.vx) * 0.80);
              } else if (minFace === dR) {
                eg.x = right + eg.r + 1.5;
                eg.vx = Math.max(180, Math.abs(eg.vx) * 0.80);
              } else if (minFace === dB) {
                eg.y = bot + eg.r + 1.5;
                eg.vy = Math.max(180, Math.abs(eg.vy) * 0.80);
              } else {
                eg.y = top - eg.r - 1.5;
                eg.vy = -Math.max(210, Math.abs(eg.vy) * 0.80);
              }
            } else {
              // Crisp pinball reflection off solid wood / surviving block!
              const wouldWedgeFloor = dy >= 0 && (bot + eg.r + 4 >= floorY);
              if (Math.abs(dx) > Math.abs(dy) || (wouldWedgeFloor && Math.abs(dx) > 1.5)) {
                eg.x = dx >= 0 ? right + eg.r + 1.5 : left - eg.r - 1.5;
                eg.vx = (dx >= 0 ? 1 : -1) * Math.max(175, Math.abs(eg.vx) * 0.80);
              } else if (wouldWedgeFloor) {
                eg.y = top - eg.r - 1.5;
                eg.vy = -Math.max(210, Math.abs(eg.vy) * 0.80);
              } else {
                eg.y = dy >= 0 ? bot + eg.r + 1.5 : top - eg.r - 1.5;
                eg.vy = (dy >= 0 ? 1 : -1) * Math.max(175, Math.abs(eg.vy) * 0.80);
              }
            }
            break;
          }
        }

        // 4. Check Target Hunters!
        for (let k = hunters.length - 1; k >= 0; k--) {
          const hu = hunters[k];
          const hcY = hu.y - hu.drawSize * 0.42;
          const dx = eg.x - hu.x;
          const dy = eg.y - hcY;
          const d = Math.hypot(dx, dy);
          if (d <= eg.r + hu.r) {
            const nx = d > 0.1 ? dx / d : 0;
            const ny = d > 0.1 ? dy / d : -1;
            damageHunter(k, eg.fishAura ? 2 : 1, eg.vx * 0.9, eg.vy * 0.7 - 160);
            // Pinball bounce off Boss / Hunter!
            eg.x = hu.x + nx * (eg.r + hu.r + 2);
            eg.y = hcY + ny * (eg.r + hu.r + 2);
            const sp = Math.max(360, Math.hypot(eg.vx, eg.vy) * 0.82);
            eg.vx = nx * sp;
            eg.vy = ny * sp;
            eg.stallTime = 0;
            break;
          }
        }

        // Low-speed stall detector & crisp flight timeout so player never waits on a slow ball!
        if (flightElapsed > 0.55 && Math.hypot(eg.vx, eg.vy) < 125) {
          eg.stallTime = (eg.stallTime || 0) + sdt;
        } else {
          eg.stallTime = 0;
        }

        if (eg.y - eg.r > safe.bottom + 36 || eg.stallTime > 0.24 || flightElapsed > 2.65) {
          retireFlyingEggy(i, eg.y - eg.r <= safe.bottom + 36);
        }
      }
    }
  }

  function computeEnding() {
    if (wonAll) {
      return {
        title: '👑 一炮入魂神射手',
        badge: `💥 5关全破 · 轰飞 ${huntersBlasted} 名追捕者!`,
        subtitle: '疯象王座都被你一弹弓轰上天啦!',
        img: assets.getEggy('yellow', 'pose'),
        accent: '#FFD43B',
      };
    }
    if (stagesCleared >= 3) {
      return {
        title: '💣 连环爆破大师',
        badge: `🔥 攻克 ${stagesCleared}/${TOTAL_STAGES} 关 · 引爆 ${tntsBlasted} 桶火药!`,
        subtitle: '善用墙壁反弹与空中点屏绝招即可通关第5关!',
        img: assets.getEggy('red', 'cheer'),
        accent: '#38BDF8',
      };
    }
    const survivorBoss = hunters.length > 0 ? hunters[0].id : 'clown';
    return {
      title: '🏹 弹弓拆迁新秀',
      badge: `✨ 轰飞 ${huntersBlasted} 名追捕者 · ${score} 分`,
      subtitle: '瞄准 💣 炸药桶 + 空中点屏分身威力翻倍!',
      img: assets.getHunter(survivorBoss),
      accent: '#FF595E',
    };
  }

  function layout(w, h) {
    const prevW = W;
    const prevH = H;
    W = w;
    H = h;
    bgCacheKey = '';
    if (!layoutReady) {
      layoutReady = true;
      buildRun();
      return;
    }
    if (!hasFiredStage && state === 'aim' && (Math.abs(w - prevW) > 1 || Math.abs(h - prevH) > 1)) {
      buildStage(stageIdx);
      return;
    }
    computeArenaMetrics();
    if (!aiming) {
      pouchX = slingX;
      pouchY = slingY;
    }
  }

  function update(dt) {
    if (!layoutReady) layout(W, H);
    t += dt;
    wallFlashL = Math.max(0, wallFlashL - dt * 4);
    wallFlashR = Math.max(0, wallFlashR - dt * 4);
    wallFlashT = Math.max(0, wallFlashT - dt * 4);
    juice.update(dt);

    for (let i = 0; i < springs.length; i++) {
      springs[i].pulse = Math.max(0, springs[i].pulse - dt * 3.5);
    }

    // Update chain-reaction TNT fuse timers
    for (let i = 0; i < tnts.length; i++) {
      const tn = tnts[i];
      if (!tn.exploded && tn.fuseTimer >= 0) {
        tn.fuseTimer -= dt;
        if (tn.fuseTimer <= 0) detonateTnt(tn);
      }
    }

    // Update shards & starry Hunter ragdolls
    for (let i = shards.length - 1; i >= 0; i--) {
      const sh = shards[i];
      sh.life -= dt;
      if (sh.life <= 0) {
        shards[i] = shards[shards.length - 1];
        shards.pop();
        continue;
      }
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.vy += 480 * dt;
      sh.rot += sh.vrot * dt;
    }

    for (let i = ragdolls.length - 1; i >= 0; i--) {
      const rg = ragdolls[i];
      rg.life -= dt;
      if (rg.life <= 0) {
        ragdolls[i] = ragdolls[ragdolls.length - 1];
        ragdolls.pop();
        continue;
      }
      rg.x += rg.vx * dt;
      rg.y += rg.vy * dt;
      rg.vy += 460 * dt;
      rg.rot += rg.vrot * dt;
    }

    if (state === 'result') return;

    updateStructuralGravity(dt);

    if (state === 'flying') {
      flightElapsed += dt;
      stepFlyingEggies(dt);

      if (hunters.length === 0) {
        // Stage immediately won as soon as last Hunter goes flying!
        flyingEggies.length = 0;
        const unusedBonus = shotsLeft * 300;
        score += 350 + unusedBonus;
        stagesCleared = Math.max(stagesCleared, stageIdx + 1);
        state = 'stageClear';
        stateTimer = 0;
        audio.play('win', 0.88, 1.06);
        audio.play('firework', 0.82, 1.05);
        const bonusTxt = unusedBonus > 0 ? ` · 剩${shotsLeft}蛋+${unusedBonus}!` : '!';
        juice.floatText(W * 0.5, H * 0.36, `🎉 第${stageIdx + 1}关全灭${bonusTxt}`, '#FFD43B', 24);
        return;
      }

      if (flyingEggies.length === 0) {
        state = 'settling';
        stateTimer = 0;
      }
    } else if (state === 'settling') {
      stateTimer += dt;
      if (hunters.length === 0) {
        const unusedBonus = shotsLeft * 300;
        score += 350 + unusedBonus;
        stagesCleared = Math.max(stagesCleared, stageIdx + 1);
        state = 'stageClear';
        stateTimer = 0;
        audio.play('win', 0.88, 1.06);
        audio.play('firework', 0.82, 1.05);
        const bonusTxt = unusedBonus > 0 ? ` · 剩${shotsLeft}蛋+${unusedBonus}!` : '!';
        juice.floatText(W * 0.5, H * 0.36, `🎉 第${stageIdx + 1}关全灭${bonusTxt}`, '#FFD43B', 24);
        return;
      }
      // Wait briefly for any falling blocks or chain TNTs to settle (with hard 0.82s failsafe!)
      let anyChainFuse = false;
      for (let i = 0; i < tnts.length; i++) {
        if (!tnts[i].exploded && tnts[i].fuseTimer >= 0) {
          if (stateTimer >= 0.78) {
            detonateTnt(tnts[i]);
          } else {
            anyChainFuse = true;
          }
        }
      }
      if ((!anyChainFuse && stateTimer >= 0.34) || stateTimer >= 0.82) {
        if (shotsLeft > 0) {
          state = 'aim';
          loadNextEggy();
        } else {
          state = 'gameOver';
          stateTimer = 0;
          audio.play('fail', 0.85, 0.94);
          juice.floatText(W * 0.5, H * 0.42, '💥 炮弹用尽 · 战绩结算!', '#FF595E', 23);
        }
      }
    } else if (state === 'stageClear') {
      stateTimer += dt;
      if (stateTimer >= 1.2) {
        if (stageIdx + 1 < TOTAL_STAGES) {
          stageIdx++;
          buildStage(stageIdx);
        } else {
          wonAll = true;
          state = 'result';
        }
      }
    } else if (state === 'gameOver') {
      stateTimer += dt;
      if (stateTimer >= 1.05) {
        state = 'result';
      }
    }
  }

  function pointer(type, pt) {
    if (type === 'pointerdown') {
      audio.unlock();
      if (soundRect && hitRect(pt, soundRect)) {
        audio.toggleMute();
        if (!audio.muted) audio.play('click', 0.6);
        return;
      }
      if (state === 'result') {
        if (resultBtnRect && hitRect(pt, resultBtnRect)) {
          audio.play('click', 0.7, 1.1);
          restart();
        }
        return;
      }
      if (state === 'flying') {
        if (!skillUsed) {
          triggerMidAirSkill();
        } else if (flightElapsed >= 0.55 && flyingEggies.length > 0) {
          // Player already triggered skill and tapped again -> recall spent balls immediately so next shot loads right away!
          for (let i = flyingEggies.length - 1; i >= 0; i--) {
            retireFlyingEggy(i, true);
          }
          state = 'settling';
          stateTimer = 0.24;
        }
        return;
      }
      if (state === 'aim') {
        if (pt.y <= arenaTop) return;
        aiming = true;
        aimPointerId = pt.id;
        if (pt.y > floorY + 20) {
          const distPouch = Math.hypot(pt.x - slingX, pt.y - slingY);
          if (distPouch > 38) {
            useRelativeGrab = true;
            dragAnchorX = pt.x;
            dragAnchorY = pt.y;
          } else {
            useRelativeGrab = false;
            dragAnchorX = slingX;
            dragAnchorY = slingY;
          }
        } else {
          useRelativeGrab = false;
          dragAnchorX = slingX;
          dragAnchorY = slingY;
        }
        computeAimFromPointer(pt);
        audio.play('click', 0.35, 1.1);
      }
    } else if (type === 'pointermove') {
      if (aiming && state === 'aim' && (aimPointerId === null || pt.id === aimPointerId)) {
        computeAimFromPointer(pt);
      }
    } else if (type === 'pointerup' || type === 'pointercancel') {
      if (aiming && (aimPointerId === null || pt.id === aimPointerId)) {
        if (type === 'pointerup' && state === 'aim') {
          fireSlingshot();
        } else {
          aiming = false;
          pouchX = slingX;
          pouchY = slingY;
          previewCount = 0;
        }
        aimPointerId = null;
      }
    }
  }

  function drawPinballArena(ctx, w, h) {
    const key = `${w}|${h}`;
    if (key !== bgCacheKey) {
      bgCacheKey = key;
      bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, '#0b1024');
      bgGrad.addColorStop(0.55, '#19163c');
      bgGrad.addColorStop(1, '#0e1328');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle starry background dots
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    for (let i = 0; i < 14; i++) {
      const sx = ((i * 89 + 31) % (w - 30)) + 15;
      const sy = ((i * 113 + 47) % (h - 140)) + 60;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing Pinball Ricochet Bumper Walls (Left, Right, Top)!
    ctx.save();
    ctx.lineCap = 'round';

    ctx.strokeStyle = wallFlashL > 0 ? '#FEF08A' : 'rgba(56, 189, 248, 0.36)';
    ctx.lineWidth = 4 + wallFlashL * 4;
    ctx.beginPath();
    ctx.moveTo(arenaLeft, arenaTop + 8);
    ctx.lineTo(arenaLeft, slingY + 20);
    ctx.stroke();

    ctx.strokeStyle = wallFlashR > 0 ? '#FEF08A' : 'rgba(56, 189, 248, 0.36)';
    ctx.lineWidth = 4 + wallFlashR * 4;
    ctx.beginPath();
    ctx.moveTo(arenaRight, arenaTop + 8);
    ctx.lineTo(arenaRight, slingY + 20);
    ctx.stroke();

    ctx.strokeStyle = wallFlashT > 0 ? '#FEF08A' : 'rgba(255, 212, 59, 0.42)';
    ctx.lineWidth = 4 + wallFlashT * 4;
    ctx.beginPath();
    ctx.moveTo(arenaLeft + 8, arenaTop);
    ctx.lineTo(arenaRight - 8, arenaTop);
    ctx.stroke();

    // Stone Castle Foundation Ledge
    const lx = slingX - ledgeHalfW;
    const lw = ledgeHalfW * 2;
    ctx.fillStyle = '#334155';
    roundRectPath(ctx, lx, floorY, lw, 16, 8);
    ctx.fill();
    ctx.fillStyle = '#475569';
    roundRectPath(ctx, lx + 4, floorY + 2, lw - 8, 6, 3);
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    roundRectPath(ctx, lx, floorY, lw, 16, 8);
    ctx.stroke();
    ctx.restore();
  }

  function drawCastleAndProps(ctx) {
    // 1. 🟢 Q弹弹簧垫 Pinball Spring Bumpers
    for (let i = 0; i < springs.length; i++) {
      const sp = springs[i];
      const sc = 1 + Math.sin(sp.pulse * Math.PI) * 0.28;
      const r = sp.r * sc;
      ctx.save();
      ctx.fillStyle = 'rgba(34, 197, 94, 0.24)';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r + 6 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#BBF7D0';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y - r * 0.15, r * 0.56, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#052E16';
      ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Q弹', sp.x, sp.y + 1);
      ctx.restore();
    }

    // 2. Stacked Wood & Ice Destructible Blocks
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      const bx = b.x - b.w * 0.5;
      const by = b.y - b.h;
      const isIce = b.mat === 'ice';

      ctx.save();
      ctx.fillStyle = b.flash > 0
        ? '#FEF08A'
        : (isIce ? 'rgba(56, 189, 248, 0.72)' : '#B45309');
      roundRectPath(ctx, bx, by, b.w, b.h, 4);
      ctx.fill();

      // Top highlight strip (zero gradient allocation!)
      ctx.fillStyle = isIce ? 'rgba(224, 242, 254, 0.45)' : 'rgba(251, 191, 36, 0.28)';
      roundRectPath(ctx, bx + 2, by + 2, Math.max(2, b.w - 4), Math.max(2, b.h * 0.35), 2);
      ctx.fill();

      ctx.strokeStyle = isIce ? '#BAE6FD' : '#78350F';
      ctx.lineWidth = 2;
      roundRectPath(ctx, bx, by, b.w, b.h, 4);
      ctx.stroke();

      // Crack lines on damaged wood block
      if (!isIce && b.hp < b.maxHp) {
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(b.x - b.w * 0.2, by + 3);
        ctx.lineTo(b.x + 2, by + b.h * 0.5);
        ctx.lineTo(b.x - 3, b.y - 3);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. 💣 爆破炸药桶 TNT Barrels
    for (let i = 0; i < tnts.length; i++) {
      const tn = tnts[i];
      if (tn.exploded) continue;
      const r = tn.r;
      const pulse = 1 + Math.sin(t * 9 + i) * 0.05;
      ctx.save();
      ctx.translate(tn.x, tn.y);
      ctx.scale(pulse, pulse);

      ctx.fillStyle = '#DC2626';
      roundRectPath(ctx, -r * 0.9, -r, r * 1.8, r * 2, 7);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Metal barrel bands
      ctx.fillStyle = '#450A0A';
      ctx.fillRect(-r * 0.9, -r * 0.45, r * 1.8, 4);
      ctx.fillRect(-r * 0.9, r * 0.32, r * 1.8, 4);

      ctx.font = '700 19px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💣', 0, 1);

      // Sizzling fuse spark on top!
      ctx.fillStyle = Math.floor(t * 16) % 2 === 0 ? '#FEF08A' : '#F97316';
      ctx.beginPath();
      ctx.arc(4, -r - 3, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Subtle pulsing 🎯 reticle on the first TNT barrel before Shot 1!
      if (!hasFiredEver && state === 'aim' && i === 0) {
        const retR = r + 11 + Math.sin(t * 9) * 3;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 212, 59, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(tn.x, tn.y, retR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🎯', tn.x, tn.y - retR - 9);
        ctx.restore();
      }
    }

    // 4. Target Hunters & Stage 5 Giant Boss
    for (let i = 0; i < hunters.length; i++) {
      const hu = hunters[i];
      const wobble = Math.sin(t * 6 + i * 1.4) * 0.06;
      const cy = hu.y - hu.drawSize * 0.46;

      drawSprite(ctx, assets.getHunter(hu.id), hu.x, cy, hu.drawSize, hu.drawSize * 1.08, {
        rot: wobble,
        shadow: true,
      });

      if (hu.flash > 0) {
        ctx.save();
        ctx.globalAlpha = 0.65;
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(hu.x, cy, hu.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (hu.isBoss) {
        const bw = 68;
        const bx = hu.x - bw * 0.5;
        const by = hu.y - hu.drawSize - 8;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        roundRectPath(ctx, bx - 2, by - 2, bw + 4, 10, 5);
        ctx.fill();
        ctx.fillStyle = '#EF4444';
        roundRectPath(ctx, bx, by, Math.max(6, bw * (hu.hp / hu.maxHp)), 6, 3);
        ctx.fill();

        ctx.fillStyle = '#FFD43B';
        ctx.font = '900 11px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('👑 疯象·莫比', hu.x, by - 5);
      }
    }

    // 5. Shattered Block Shards
    for (let i = 0; i < shards.length; i++) {
      const sh = shards[i];
      ctx.save();
      ctx.globalAlpha = Math.min(1, sh.life * 2);
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);
      ctx.fillStyle = sh.color;
      ctx.fillRect(-sh.w * 0.5, -sh.h * 0.5, sh.w, sh.h);
      ctx.restore();
    }

    // 6. Starry Knocked-Out Hunter Ragdolls!
    for (let i = 0; i < ragdolls.length; i++) {
      const rg = ragdolls[i];
      drawSprite(ctx, assets.getHunter(rg.id), rg.x, rg.y, rg.size, rg.size, {
        rot: rg.rot,
      });
      // Orbiting dizzy stars!
      ctx.font = '700 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let s = 0; s < 2; s++) {
        const sa = t * 12 + s * Math.PI;
        ctx.fillText('⭐', rg.x + Math.cos(sa) * 26, rg.y - 18 + Math.sin(sa) * 10);
      }
    }
  }

  function drawSlingshotAndEggies(ctx, w) {
    const safe = bridge.getSafeRect();

    // Waiting Queue of Remaining Eggy Shots at Left of Slingshot Base
    if (shotsLeft > 0) {
      const queueCount = state === 'aim' ? shotsLeft - 1 : shotsLeft;
      for (let q = 0; q < queueCount; q++) {
        const qId = EGGY_ORDER[(eggyCursor + (state === 'aim' ? 1 : 0) + q) % EGGY_ORDER.length];
        const qx = slingX - 72 - q * 38;
        const qy = slingY + 38 - Math.abs(Math.sin(t * 6 + q * 1.3)) * 7;
        drawSprite(ctx, assets.getEggy(qId, 'pose'), qx, qy, 44, 44, { shadow: true });
      }
    }

    // Golden Dotted Trajectory Preview Line (when aiming OR 0.3s Ghost-Pull Parabolic Demo before Shot 1!)
    if (state === 'aim' && aiming && previewCount > 0) {
      ctx.save();
      for (let i = 0; i < previewCount; i++) {
        const pt = previewPts[i];
        const frac = 1 - i / (previewCount + 3);
        if (pt.bounce) {
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 10, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = i % 2 === 0 ? '#FEF08A' : '#FFD43B';
        ctx.globalAlpha = 0.35 + frac * 0.65;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2.6 + frac * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (state === 'aim' && !hasFiredEver && !aiming) {
      // 0.3s Visual Ghost-Pull Demo: ghost hand 👇 pulls down-left/down-right while parabolic arc sweeps across TNT!
      const demoSway = Math.sin(t * 2.2) * 0.24;
      const demoAngle = -Math.PI * 0.5 + demoSway;
      const demoPower = 0.72 + Math.sin(t * 3.6) * 0.14;
      updateTrajectoryPreview(demoAngle, demoPower);

      ctx.save();
      for (let i = 0; i < previewCount; i++) {
        const pt = previewPts[i];
        const frac = 1 - i / (previewCount + 3);
        ctx.fillStyle = i % 2 === 0 ? '#FEF08A' : '#FFD43B';
        ctx.globalAlpha = (0.28 + frac * 0.56);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2.4 + frac * 3.0, 0, Math.PI * 2);
        ctx.fill();
      }
      previewCount = 0;

      const demoPullLen = demoPower * 54;
      const gx = clamp(slingX - Math.cos(demoAngle) * demoPullLen, arenaLeft + 28, arenaRight - 28);
      const gy = clamp(slingY - Math.sin(demoAngle) * demoPullLen, slingY + 18, safe.bottom - 24);

      // Glowing pull-down guide vector from slingshot pouch to ghost hand
      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(slingX, slingY + 6);
      ctx.lineTo(gx, gy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Animated Ghost Hand 👇 Pulling Down-Left / Down-Right below Pouch
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(255, 212, 59, 0.28)';
      ctx.beginPath();
      ctx.arc(gx, gy + 8, 21 + Math.sin(t * 8) * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.font = '700 23px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('👇', gx, gy + 8);
      ctx.restore();
    }

    // --- Big Golden Slingshot (Back Elastic + Y-Fork + Loaded Eggy + Front Elastic) ---
    const forkL = slingX - 32;
    const forkR = slingX + 32;
    const forkTop = slingY - 18;
    const drawPx = state === 'aim' ? pouchX : slingX;
    const drawPy = state === 'aim' ? pouchY : slingY;

    ctx.save();
    ctx.lineCap = 'round';

    // Back elastic band
    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(forkL, forkTop);
    ctx.lineTo(drawPx, drawPy);
    ctx.stroke();

    // Golden Y-Fork Post
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(slingX, slingY + 54);
    ctx.lineTo(slingX, slingY + 10);
    ctx.moveTo(forkL, forkTop - 4);
    ctx.quadraticCurveTo(forkL + 4, slingY + 12, slingX, slingY + 12);
    ctx.quadraticCurveTo(forkR - 4, slingY + 12, forkR, forkTop - 4);
    ctx.stroke();

    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Pedestal base
    ctx.fillStyle = '#78350F';
    roundRectPath(ctx, slingX - 24, slingY + 48, 48, 12, 6);
    ctx.fill();

    // Loaded Eggy in Pouch
    if (state === 'aim' && shotsLeft > 0) {
      const pose = currentEggyId === 'red' ? 'angry' : 'pose';
      drawSprite(ctx, assets.getEggy(currentEggyId, pose), drawPx, drawPy - 4, 62, 62, {
        shadow: false,
      });

      // Tiny skill icon tag above loaded Eggy
      const skillTag = isFishSkillEggy(currentEggyId) ? '🐟重锤' : '✨分身';
      drawBadge(ctx, drawPx, drawPy - 38, skillTag, {
        bg: 'rgba(15, 23, 42, 0.88)',
        color: '#FEF08A',
        border: 'rgba(255, 212, 59, 0.55)',
        fontSize: 10,
        h: 19,
        padX: 6,
      });
    }

    // Front elastic band + leather pouch
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(forkR, forkTop);
    ctx.lineTo(drawPx, drawPy + 4);
    ctx.stroke();

    ctx.fillStyle = '#78350F';
    roundRectPath(ctx, drawPx - 14, drawPy + 1, 28, 9, 4);
    ctx.fill();
    ctx.restore();

    // Airborne Flying Eggies!
    for (let i = 0; i < flyingEggies.length; i++) {
      const eg = flyingEggies[i];
      if (!skillUsed && i === 0) {
        const showDiscovery = totalShotsFired <= 2 && state === 'flying' && flightElapsed > 0.12;
        const pulseR = eg.r + (showDiscovery ? 11 + Math.sin(t * 16) * 4 : 7 + Math.sin(t * 14) * 3);
        ctx.save();
        if (showDiscovery) {
          ctx.fillStyle = isFishSkillEggy(eg.id) ? 'rgba(250, 204, 21, 0.22)' : 'rgba(56, 189, 248, 0.22)';
          ctx.beginPath();
          ctx.arc(eg.x, eg.y, pulseR + 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = showDiscovery
          ? (isFishSkillEggy(eg.id) ? '#FFD43B' : '#38BDF8')
          : 'rgba(56, 189, 248, 0.65)';
        ctx.lineWidth = showDiscovery ? 3 : 2.5;
        ctx.beginPath();
        ctx.arc(eg.x, eg.y, pulseR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (eg.fishAura) {
        const fa = t * 16;
        drawSprite(
          ctx,
          assets.getProp('prop_fish'),
          eg.x + Math.cos(fa) * 28,
          eg.y + Math.sin(fa) * 28,
          38,
          38,
          { rot: fa },
        );
      }
      const info = EGGY_INFO[eg.id] || EGGY_INFO.yellow;
      const pose = eg.id === 'red' ? 'angry' : 'pose';
      ctx.save();
      ctx.fillStyle = info.color;
      ctx.globalAlpha = 0.24;
      ctx.beginPath();
      ctx.arc(eg.x - eg.vx * 0.025, eg.y - eg.vy * 0.025, eg.r * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawSprite(ctx, assets.getEggy(eg.id, pose), eg.x, eg.y, eg.r * 2.55, eg.r * 2.55, {
        rot: eg.rot,
      });

      // Mid-Air Skill Discovery floating tag on first 2 shots right around the flying lead Eggy!
      if (i === 0 && totalShotsFired <= 2 && state === 'flying' && !skillUsed && flightElapsed > 0.12) {
        const skillTag = isFishSkillEggy(eg.id) ? '👆点屏爆破!' : '👆点屏分身!';
        const tagX = clamp(eg.x, arenaLeft + 52, arenaRight - 52);
        const tagY = eg.y > arenaTop + 58 ? eg.y - eg.r - 22 : eg.y + eg.r + 22;
        drawBadge(ctx, tagX, tagY, skillTag, {
          bg: 'rgba(15, 23, 42, 0.92)',
          color: '#FEF08A',
          border: isFishSkillEggy(eg.id) ? '#FFD43B' : '#38BDF8',
          fontSize: 11.5,
          h: 22,
          padX: 8,
        });
      }
    }

    // Bottom Contextual 1-Line Action Cue
    if (state === 'aim' && !hasFiredEver && !aiming) {
      drawBadge(ctx, w * 0.5, safe.bottom - 22, '👇 下半屏任意处下拉瞄准炸药桶 · 松手发射!', {
        bg: 'rgba(15, 23, 42, 0.88)',
        color: '#FEF08A',
        border: 'rgba(255, 212, 59, 0.55)',
        fontSize: 12.5,
        h: 28,
        padX: 12,
      });
    } else if (state === 'flying' && !skillUsed && flyingEggies.length > 0) {
      const lead = flyingEggies[0];
      const label = isFishSkillEggy(lead.id) ? '👆 点屏触发：🐟咸鱼重锤爆破!' : '👆 点屏触发：✨三连分身蛋!';
      drawBadge(ctx, w * 0.5, safe.bottom - 22, label, {
        bg: 'rgba(14, 116, 144, 0.92)',
        color: '#FEF08A',
        border: '#38BDF8',
        fontSize: 13,
        h: 28,
        padX: 12,
      });
    } else if (state === 'flying' && skillUsed && flightElapsed > 0.75 && flyingEggies.length > 0 && shotsLeft > 0) {
      drawBadge(ctx, w * 0.5, safe.bottom - 22, '👆 点屏立即装填下一发!', {
        bg: 'rgba(15, 23, 42, 0.86)',
        color: '#BAE6FD',
        border: 'rgba(56, 189, 248, 0.45)',
        fontSize: 12.5,
        h: 26,
        padX: 12,
      });
    }
  }

  function drawHud(ctx, w) {
    const safe = bridge.getSafeRect();
    const y = safe.top + 22;

    drawBadge(ctx, safe.left + 48, y, `第${stageIdx + 1}/${TOTAL_STAGES}关`, {
      bg: 'rgba(15, 23, 42, 0.86)',
      color: '#FFD43B',
      border: '#FFD43B',
      fontSize: 14,
      h: 32,
      padX: 11,
    });

    const eggyPips = '🥚'.repeat(shotsLeft) + '·'.repeat(Math.max(0, SHOTS_PER_STAGE - shotsLeft));
    drawBadge(ctx, w * 0.5, y, `${eggyPips} · 剩${hunters.length}怪 · ${score}分`, {
      bg: 'rgba(15, 23, 42, 0.86)',
      color: '#FFFFFF',
      border: 'rgba(255, 255, 255, 0.24)',
      fontSize: 12.5,
      h: 32,
      padX: 10,
    });

    soundRect = drawSoundButton(ctx, safe.right - 22, y, audio.muted);
  }

  function draw(ctx, w, h) {
    if (!layoutReady) layout(w, h);

    ctx.save();
    juice.applyShake(ctx);
    drawPinballArena(ctx, w, h);
    drawCastleAndProps(ctx);
    drawSlingshotAndEggies(ctx, w);
    juice.draw(ctx);
    ctx.restore();

    drawHud(ctx, w);

    if (state === 'result') {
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
    aiming = false;
    aimPointerId = null;
    previewCount = 0;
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
