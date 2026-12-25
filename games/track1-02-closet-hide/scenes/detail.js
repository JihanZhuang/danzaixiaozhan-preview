import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, EGGY_INFO, HUNTERS } from '../../../shared/assets.js';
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

const DEFAULT_EGGY_ORDER = ['yellow', 'red', 'pink', 'blue', 'black'];
const BOSS_POOL = ['elephant', 'shenzhao', 'clown', 'liwen', 'belinda'];
const GRAVITY = 370;
const WALL_RESTITUTION = 0.82;
const MAX_PREVIEW_DOTS = 15; // Skillful Angry-Birds first ~55% fading arc preview!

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

// 5 Tactical Multi-Material Fortress Blueprints (cannot brainlessly pull straight down!)
// Blocks: [ox, oyBottom, w, h, 'wood'|'ice'|'stone', opts?]
//   opts: { pinned?: boolean, oscAxis?: 'x'|'y', oscAmp?: number, oscSpeed?: number, oscPhase?: number }
// TNTs: [ox, oyCenter, moveOpts?]
// Springs: [ox, oyCenter]
// Hunters: [id, ox, oyBottom, isBoss, hp?]
const STAGE_BLUEPRINTS = [
  // Stage 1: 破梁天窗堡 — Front low stone parapet blocks lazy straight shots -> high arc through ice skylight!
  {
    name: '破梁天窗堡',
    shots: 3,
    lineup: ['yellow', 'red', 'blue'],
    hint: '🎯 绕开正前玄铁石盾 · 高抛砸破冰天窗引爆火药!',
    blocks: [
      [0, 0, 74, 22, 'stone', { pinned: true }],
      [-100, 0, 18, 60, 'wood'],
      [-58, 0, 16, 60, 'ice'],
      [-79, 60, 64, 14, 'wood'],
      [58, 0, 16, 60, 'ice'],
      [100, 0, 18, 60, 'wood'],
      [79, 60, 64, 14, 'wood'],
      [-34, 22, 12, 68, 'ice'],
      [34, 22, 12, 68, 'ice'],
      [0, 90, 84, 14, 'ice'],
    ],
    tnts: [[0, 48]],
    springs: [
      [-118, 150],
      [118, 150],
    ],
    hunters: [
      ['clown', -79, 74, false, 1],
      ['catgirl', 79, 74, false, 1],
    ],
  },
  // Stage 2: 折壁绕盾阵 — Front/cheek stone shield guards bunker -> bank off Left/Right wall or spring behind shield!
  {
    name: '折壁绕盾阵',
    shots: 3,
    lineup: ['blue', 'red', 'pink'],
    hint: '🧱 玄铁盾封死正面 · 借左右弹墙/弹簧绕后爆破!',
    blocks: [
      [0, 0, 122, 22, 'stone', { pinned: true }],
      [-53, 22, 18, 52, 'stone', { pinned: true }],
      [53, 22, 18, 52, 'stone', { pinned: true }],
      [-38, 74, 26, 14, 'stone', { pinned: true }],
      [38, 74, 26, 14, 'stone', { pinned: true }],
      [-36, 88, 14, 32, 'ice'],
      [36, 88, 14, 32, 'ice'],
      [0, 120, 92, 14, 'ice'],
    ],
    tnts: [[0, 50]],
    springs: [
      [-122, 134],
      [122, 134],
    ],
    hunters: [
      ['eileen', 0, 22, false, 1],
      ['stella', 0, 134, false, 1],
    ],
  },
  // Stage 3: 双塔分身阵 — Two wide armored towers + oscillating center hunter perch -> mid-air ✨三连分身!
  {
    name: '双塔分身阵',
    shots: 3,
    lineup: ['yellow', 'pink', 'red'],
    hint: '✨ 高抛越顶 · 空中点屏【三连分身】齐袭左中右!',
    blocks: [
      [0, 0, 56, 20, 'stone', { pinned: true }],
      [-94, 0, 62, 18, 'stone', { pinned: true }],
      [-117, 18, 16, 56, 'stone', { pinned: true }],
      [-71, 18, 14, 56, 'ice'],
      [-94, 74, 62, 13, 'ice'],
      [94, 0, 62, 18, 'stone', { pinned: true }],
      [117, 18, 16, 56, 'stone', { pinned: true }],
      [71, 18, 14, 56, 'ice'],
      [94, 74, 62, 13, 'ice'],
      [0, 108, 66, 15, 'wood', { oscAxis: 'x', oscAmp: 46, oscSpeed: 2.15, oscPhase: 0 }],
    ],
    tnts: [
      [-94, 42],
      [94, 42],
    ],
    springs: [[0, 210]],
    hunters: [
      ['clown', -94, 87, false, 1],
      ['catgirl', 94, 87, false, 1],
      ['eileen', 0, 123, false, 1],
    ],
  },
  // Stage 4: 玄铁移动门 — Sliding stone gate (oscAmp: 68) beneath ice vault + 2-HP armored hunters -> time gate OR 🐟咸鱼重锤俯冲 through roof!
  {
    name: '玄铁移动门',
    shots: 4,
    lineup: ['red', 'yellow', 'black', 'blue'],
    hint: '🚪 抓移动门空隙 · 或高抛点屏【咸鱼重锤俯冲】砸穿屋顶!',
    blocks: [
      [0, 16, 88, 20, 'stone', { oscAxis: 'x', oscAmp: 68, oscSpeed: 2.05, oscPhase: 0 }],
      [-76, 66, 68, 16, 'stone', { pinned: true }],
      [76, 66, 68, 16, 'stone', { pinned: true }],
      [-102, 82, 16, 54, 'stone', { pinned: true }],
      [102, 82, 16, 54, 'stone', { pinned: true }],
      [-50, 136, 76, 14, 'ice'],
      [50, 136, 76, 14, 'ice'],
      [0, 150, 94, 15, 'wood'],
    ],
    tnts: [
      [-28, 95],
      [28, 95],
    ],
    springs: [
      [-124, 62],
      [124, 62],
    ],
    hunters: [
      ['stella', -64, 82, false, 2],
      ['eileen', 64, 82, false, 2],
      ['catgirl', 0, 165, false, 1],
    ],
  },
  // Stage 5: 疯象终极王城 — 4-HP armored Boss 疯象·莫比 + 2 elite guards behind stone ramparts + swinging chain-TNT pendulums!
  {
    name: '疯象终极王城',
    shots: 4,
    lineup: ['red', 'yellow', 'black', 'blue'],
    hint: '👑 4血疯象王城 · 引爆钟摆火药桶+重锤连招破城!',
    blocks: [
      [0, 0, 88, 22, 'stone', { pinned: true }],
      [-94, 0, 56, 20, 'stone', { pinned: true }],
      [94, 0, 56, 20, 'stone', { pinned: true }],
      [-36, 22, 16, 50, 'stone', { pinned: true }],
      [36, 22, 16, 50, 'stone', { pinned: true }],
      [0, 72, 96, 16, 'wood'],
      [-114, 20, 16, 42, 'wood'],
      [-74, 20, 14, 42, 'ice'],
      [-94, 62, 60, 14, 'wood'],
      [74, 20, 14, 42, 'ice'],
      [114, 20, 16, 42, 'wood'],
      [94, 62, 60, 14, 'wood'],
      [-46, 88, 14, 54, 'ice'],
      [46, 88, 14, 54, 'ice'],
      [0, 142, 110, 15, 'wood'],
    ],
    tnts: [
      [0, 44],
      [-68, 178, { oscAxis: 'x', oscAmp: 34, oscSpeed: 1.95, oscPhase: 0 }],
      [68, 178, { oscAxis: 'x', oscAmp: 34, oscSpeed: 1.95, oscPhase: Math.PI }],
    ],
    springs: [
      [-126, 122],
      [126, 122],
    ],
    hunters: [
      ['clown', -94, 76, false, 2],
      ['stella', 94, 76, false, 2],
      ['elephant', 0, 88, true, 4],
    ],
  },
];

export function createDetail(progress, bridge) {
  const audio = progress._audio || (progress._audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  const juice = createJuice();

  const endlessGoal = createEndlessGoal(
    progress,
    't1_cannon',
    600,
    ['🌱弹弓新秀', '⚡破城猎手', '🔥爆破宗师', '💎神射无双', '👑轰天霸主'],
  );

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
    ['hunters', 'shenzhao'],
    ['hunters', 'liwen'],
    ['hunters', 'belinda'],
  ]);

  let W = 390;
  let H = 844;
  let layoutReady = false;
  let t = 0;
  let moveTime = 0;

  // Dynamic responsive arena coordinates
  let arenaLeft = 20;
  let arenaRight = 370;
  let arenaTop = 88;
  let floorY = 470;
  let ledgeHalfW = 148;
  let slingX = 195;
  let slingY = 700;

  // Game & Stage State: 'aim' | 'flying' | 'settling' | 'stageClear' | 'gameOver' | 'result'
  let state = 'aim';
  let resumeState = 'aim';
  let stateTimer = 0;
  let stageIdx = 0; // 0 .. ∞ endless castles!
  let stageMaxShots = 4;
  let shotsLeft = 4;
  let stageShotIdx = 0;
  let currentEggyId = 'yellow';
  let score = 0;
  let bountyMult = 1.0;
  let huntersBlasted = 0;
  let tntsBlasted = 0;
  let stagesCleared = 0;
  let destroyCombo = 0;
  let voluntaryCashOut = false;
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

  // Reusable 15-dot skillful trajectory preview buffer (zero per-frame allocations)
  const previewPts = Array.from({ length: MAX_PREVIEW_DOTS + 2 }, () => ({ x: 0, y: 0, bounce: false }));
  let previewCount = 0;

  // Stage Entities
  const blocks = [];
  const tnts = [];
  const springs = [];
  const hunters = [];
  const flyingEggies = [];
  const ragdolls = [];
  const shards = [];

  let soundRect = null;
  let cashOutRect = null;
  let resultBtnRect = null;
  let resultExtraBtnRect = null;

  function addScore(basePts) {
    if (basePts <= 0) return 0;
    const gained = Math.round(basePts * bountyMult);
    score += gained;
    progress.score = Math.max(progress.score || 0, score);
    const gRes = endlessGoal.updateScore(score);
    const safe = bridge.getSafeRect();
    if (gRes.justBrokeBest) {
      audio.play('firework', 0.82, 1.15);
      juice.floatText(W * 0.5, safe.top + 96, `🏆 破最高纪录! ${score}分!`, '#FDE047', 21);
    } else if (gRes.leveledUp) {
      audio.play('win', 0.76, 1.18);
      juice.floatText(W * 0.5, safe.top + 96, `🎯 晋升 ${gRes.unlockedTitle}!`, '#38BDF8', 20);
    }
    return gained;
  }

  function computeArenaMetrics() {
    const safe = bridge.getSafeRect();
    arenaLeft = safe.left + 8;
    arenaRight = safe.right - 8;
    arenaTop = safe.top + 76;
    slingX = W * 0.5;
    slingY = safe.bottom - 140;
    floorY = Math.round(clamp(arenaTop + (slingY - arenaTop) * 0.66, arenaTop + 204, slingY - 108));
    const sx = Math.min(1.06, (arenaRight - arenaLeft) / 316);
    ledgeHalfW = 140 * sx;
  }

  function getEggyForShot(shotIdx) {
    const bp = STAGE_BLUEPRINTS[stageIdx % STAGE_BLUEPRINTS.length];
    const list = bp.lineup || DEFAULT_EGGY_ORDER;
    return list[(shotIdx + stageIdx) % list.length];
  }

  function loadNextEggy() {
    currentEggyId = getEggyForShot(stageShotIdx);
    pouchX = slingX;
    pouchY = slingY;
    skillUsed = false;
    aiming = false;
    aimPointerId = null;
    aimPower = 0;
  }

  function pushBlockSpec(ox, oyBottom, bw, bh, mat, opts, sx, sy) {
    const hp = mat === 'stone' ? 999 : (mat === 'wood' ? 2 : 1);
    const bx = slingX + ox * sx;
    const by = floorY - oyBottom * sy;
    const hasOsc = !!(opts && opts.oscAmp > 0);
    blocks.push({
      x: bx,
      y: by,
      baseX: bx,
      baseY: by,
      sx,
      sy,
      w: bw * sx,
      h: bh * sy,
      mat,
      hp,
      maxHp: hp,
      vy: 0,
      rot: 0,
      flash: 0,
      pinned: !!(opts && opts.pinned) || hasOsc,
      moveCfg: hasOsc ? opts : null,
      frameDx: 0,
      frameDy: 0,
      crushedCd: 0,
    });
  }

  function buildStage(idx, carryOver = false) {
    computeArenaMetrics();
    const bp = STAGE_BLUEPRINTS[idx % STAGE_BLUEPRINTS.length];
    const tier = Math.floor(idx / STAGE_BLUEPRINTS.length);
    const mirror = (tier % 2 === 1) ? -1 : 1;
    const sx = Math.min(1.06, (arenaRight - arenaLeft) / 316);
    const sy = Math.min(1.02, (floorY - arenaTop) / 262);
    bountyMult = +(1 + idx * 0.2).toFixed(1);

    blocks.length = 0;
    tnts.length = 0;
    springs.length = 0;
    hunters.length = 0;
    flyingEggies.length = 0;
    shards.length = 0;
    moveTime = 0;
    destroyCombo = 0;

    for (let i = 0; i < bp.blocks.length; i++) {
      const [ox, oyBottom, bw, bh, mat, opts] = bp.blocks[i];
      pushBlockSpec(ox * mirror, oyBottom, bw, bh, mat, opts, sx, sy);
    }

    for (let i = 0; i < bp.tnts.length; i++) {
      const [ox, oyCenter, moveOpts] = bp.tnts[i];
      const tx = slingX + (ox * mirror) * sx;
      const ty = floorY - oyCenter * sy;
      tnts.push({
        x: tx,
        y: ty,
        baseX: tx,
        baseY: ty,
        sx,
        r: 21 * Math.min(1.05, sx),
        fuseTimer: -1,
        exploded: false,
        moveCfg: (moveOpts && moveOpts.oscAmp > 0) ? moveOpts : null,
      });
    }

    for (let i = 0; i < bp.springs.length; i++) {
      const [ox, oyCenter] = bp.springs[i];
      springs.push({
        x: slingX + (ox * mirror) * sx,
        y: floorY - oyCenter * sy,
        r: 22 * Math.min(1.05, sx),
        pulse: 0,
      });
    }

    // Proceduralizing Endless Fortresses (Stage 6+): extra swinging TNT barrels, spring pads & moving shields!
    if (tier >= 1) {
      const swingSide = (idx % 2 === 0 ? 1 : -1) * 52;
      const tx = slingX + swingSide * sx;
      const ty = floorY - 190 * sy;
      tnts.push({
        x: tx,
        y: ty,
        baseX: tx,
        baseY: ty,
        sx,
        r: 21 * Math.min(1.05, sx),
        fuseTimer: -1,
        exploded: false,
        moveCfg: { oscAxis: 'x', oscAmp: 40, oscSpeed: 2.05 + Math.min(1.1, tier * 0.16), oscPhase: idx * 0.85 },
      });

      if (idx % 2 === 1) {
        // Extra bouncy Q弹 center-sky spring pad for trick-shot bank combos!
        springs.push({
          x: slingX + (-swingSide * 0.55) * sx,
          y: floorY - 212 * sy,
          r: 21 * Math.min(1.05, sx),
          pulse: 0,
        });
      } else {
        // Extra oscillating玄铁 moving shield high over the fortress!
        pushBlockSpec(
          -swingSide * 0.5,
          172,
          56,
          14,
          'stone',
          { oscAxis: 'x', oscAmp: 38, oscSpeed: 2.15 + Math.min(0.9, tier * 0.14), oscPhase: 1.2 },
          sx,
          sy,
        );
      }
    }

    const guardArmorAdd = Math.min(2, Math.floor(tier * 0.6));
    const promoteCenterBoss = tier >= 1 && ((idx + 1) % 3 === 0);

    for (let i = 0; i < bp.hunters.length; i++) {
      const [rawHid, ox, oyBottom, rawBoss, customHp] = bp.hunters[i];
      const isBoss = !!rawBoss || (promoteCenterBoss && i === bp.hunters.length - 1);
      const hid = isBoss
        ? BOSS_POOL[(idx + i) % BOSS_POOL.length]
        : rawHid;
      const baseHp = customHp != null ? customHp : (isBoss ? 4 : 1);
      const hp = isBoss
        ? Math.min(6, Math.max(3, baseHp + tier))
        : Math.min(3, baseHp + guardArmorAdd);
      hunters.push({
        id: hid,
        x: slingX + (ox * mirror) * sx,
        y: floorY - oyBottom * sy,
        r: (isBoss ? 40 : 25) * Math.min(1.05, sx),
        drawSize: (isBoss ? 114 : 70) * Math.min(1.05, sx),
        hp,
        maxHp: hp,
        vy: 0,
        isBoss,
        flash: 0,
        squash: 0,
        hitStepCd: 0,
      });
    }

    const baseShots = bp.shots || 3;
    if (carryOver) {
      // Carry over unused Eggy ammo + 2 reward shells (guaranteed >= baseShots, capped generously at 7!)
      shotsLeft = clamp(Math.max(baseShots, shotsLeft + 2), baseShots, 7);
      stageMaxShots = Math.max(baseShots, shotsLeft);
    } else {
      stageMaxShots = baseShots + 1; // 4 generous starter shells on Fortress 1!
      shotsLeft = stageMaxShots;
    }
    stageShotIdx = 0;
    hasFiredStage = false;
    state = 'aim';
    stateTimer = 0;
    loadNextEggy();
  }

  function buildRun() {
    stageIdx = 0;
    score = 0;
    bountyMult = 1.0;
    huntersBlasted = 0;
    tntsBlasted = 0;
    stagesCleared = 0;
    voluntaryCashOut = false;
    hasFiredEver = false;
    totalShotsFired = 0;
    ragdolls.length = 0;
    juice.clear();
    endlessGoal.reset();
    buildStage(0, false);
  }

  function spawnBlockShards(b) {
    const colA = b.mat === 'stone' ? '#94A3B8' : (b.mat === 'ice' ? '#7DD3FC' : '#D97706');
    const colB = b.mat === 'stone' ? '#E2E8F0' : (b.mat === 'ice' ? '#E0F2FE' : '#92400E');
    for (let k = 0; k < 6; k++) {
      if (shards.length >= 72) break;
      const ang = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
      const sp = 120 + Math.random() * 200;
      shards.push({
        x: b.x + (Math.random() - 0.5) * b.w * 0.6,
        y: b.y - b.h * 0.5,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 55,
        w: 7 + Math.random() * 8,
        h: 5 + Math.random() * 6,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 14,
        color: k % 2 === 0 ? colA : colB,
        life: 0.55 + Math.random() * 0.25,
      });
    }
  }

  function damageBlock(idx, dmg, canBreakStone = false) {
    const b = blocks[idx];
    if (!b) return false;
    if (b.mat === 'stone' && !canBreakStone) {
      b.flash = 0.14;
      audio.play('click', 0.72, 0.74);
      audio.play('boing', 0.44, 1.48);
      return false;
    }

    if (b.mat === 'stone' && canBreakStone) {
      b.hp = 0;
    } else {
      b.hp -= dmg;
    }
    b.flash = 0.14;
    if (b.hp > 0) {
      audio.play('crack', 0.68, 1.05);
      return false;
    }

    destroyCombo = Math.min(9, destroyCombo + 1);
    addScore(b.mat === 'stone' ? 80 : (b.mat === 'wood' ? 45 : 30));
    audio.playCombo('crack', destroyCombo, 0.78);
    if (b.mat === 'stone') {
      audio.play('slam', 0.84, 0.90);
      juice.slash(b.x, b.y - b.h * 0.5, 0.35, 76, '#E2E8F0', 7);
    }
    spawnBlockShards(b);
    blocks[idx] = blocks[blocks.length - 1];
    blocks.pop();
    return true;
  }

  function damageHunter(idx, dmg, knockVx, knockVy, customCallout = '') {
    const hu = hunters[idx];
    if (!hu) return;
    hu.hp -= dmg;
    hu.flash = 0.18;
    hu.squash = 1.0;
    const hcY = hu.y - hu.drawSize * 0.45;

    if (hu.hp > 0) {
      audio.play('fish_slap', 0.84, 0.96);
      audio.play('slam', 0.76, 1.04);
      juice.hitStop(hu.isBoss ? 0.052 : 0.038);
      juice.punch(hu.isBoss ? 12 : 9, knockVx, knockVy, 0.022);
      juice.slash(hu.x, hcY, 0.4, hu.isBoss ? 88 : 68, '#FEF08A', 7);
      const tag = customCallout || (hu.isBoss ? `💥 破甲! Boss剩${hu.hp}血` : `🛡️ 破甲! -${dmg}`);
      juice.floatText(hu.x, hu.y - hu.drawSize * 0.72, tag, '#FEF08A', 20);
      return;
    }

    huntersBlasted++;
    destroyCombo = Math.min(9, destroyCombo + 2);
    const basePts = hu.isBoss ? 1000 : (hu.maxHp >= 2 ? 380 : 280);
    const pts = addScore(basePts);

    audio.play(hu.isBoss ? 'rocket' : 'fish_slap', 0.90, hu.isBoss ? 1.02 : 1.1);
    audio.play('slam', 0.86, 1.06);
    juice.hitStop(hu.isBoss ? 0.065 : 0.048);
    juice.flash('#FEF08A', hu.isBoss ? 0.28 : 0.18, 0.08);
    juice.punch(hu.isBoss ? 18 : 13, knockVx, knockVy - 80, hu.isBoss ? 0.036 : 0.025);
    juice.slash(hu.x, hcY, 0.38, hu.isBoss ? 116 : 84, '#FFD43B', 8);
    juice.burst(hu.x, hcY, hu.isBoss ? 36 : 20, ['#FFD43B', '#FF7EB6', '#38BDF8', '#FFFFFF'], 330, 7);
    const koText = customCallout
      ? `${customCallout} 轰飞${hunterShort(hu.id)}! +${pts}`
      : `💥 轰飞${hunterShort(hu.id)}! +${pts}`;
    juice.floatText(hu.x, hu.y - hu.drawSize * 0.72, koText, '#FFD43B', hu.isBoss ? 24 : 21);

    const side = knockVx >= 0 ? 1 : -1;
    ragdolls.push({
      id: hu.id,
      x: hu.x,
      y: hcY,
      vx: Math.abs(knockVx) > 60 ? knockVx : side * 270,
      vy: Math.min(-350, knockVy - 220),
      rot: 0,
      vrot: side * 14,
      size: hu.drawSize,
      life: 1.25,
    });

    hunters[idx] = hunters[hunters.length - 1];
    hunters.pop();
  }

  function detonateTnt(tntObj) {
    if (tntObj.exploded) return;
    tntObj.exploded = true;
    tntsBlasted++;
    const tntPts = addScore(160);
    const tier = Math.floor(stageIdx / STAGE_BLUEPRINTS.length);
    const tntHunterDmg = 2 + Math.min(2, tier);

    const bx = tntObj.x;
    const by = tntObj.y;
    const blastR = 138;

    audio.play('firework', 0.92, 0.95);
    audio.play('slam', 0.94, 0.90);
    juice.hitStop(0.055);
    juice.flash('#FEF08A', 0.24, 0.08);
    juice.punch(14, 0, 1, 0.030);
    juice.slash(bx, by, 0.35, 112, '#FEF08A', 9);
    juice.ring(bx, by, blastR, '#FFD43B');
    juice.ring(bx, by, blastR * 0.72, '#FF595E');
    juice.burst(bx, by, 34, ['#FFD43B', '#F97316', '#EF4444', '#FFFFFF'], 360, 8);
    juice.floatText(bx, by - 28, `💣 破甲大爆破! +${tntPts}`, '#FFD43B', 23);

    // TNT blast shatters wood, ice, AND玄铁 stone shields within blastR!
    for (let i = blocks.length - 1; i >= 0; i--) {
      const b = blocks[i];
      const bcY = b.y - b.h * 0.5;
      if (Math.hypot(b.x - bx, bcY - by) <= blastR + Math.max(b.w, b.h) * 0.35) {
        damageBlock(i, 3, true);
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
        damageHunter(i, tntHunterDmg, Math.cos(ang) * 430, Math.sin(ang) * 430 - 240);
      }
    }

    // Chain-detonate nearby TNT barrels with a juicy 0.09s fuse beat!
    for (let i = 0; i < tnts.length; i++) {
      const other = tnts[i];
      if (!other.exploded && other.fuseTimer < 0) {
        if (Math.hypot(other.x - bx, other.y - by) <= blastR + other.r + 12) {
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
      if (d < blastR + 28) {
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
      const tdx = pt.x - slingX;
      const tdy = pt.y - slingY;
      aimAngle = clamp(Math.atan2(tdy, tdx), -Math.PI + 0.26, -0.26);
      aimPower = clamp(Math.hypot(tdx, tdy) / 155, 0.52, 1.0);
    } else if (dy < -14) {
      aimAngle = clamp(Math.atan2(dy, dx), -Math.PI + 0.26, -0.26);
      aimPower = clamp(dist / 115, 0.38, 1.0);
    } else {
      if (dist < 7) {
        aimPower = 0;
        pouchX = slingX;
        pouchY = slingY;
        previewCount = 0;
        return;
      }
      const launchX = -dx;
      const launchY = -Math.max(18, dy);
      aimAngle = clamp(Math.atan2(launchY, launchX), -Math.PI + 0.26, -0.26);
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
    const dtStep = 0.029;

    // 15 fading dots (first ~55% of flight path, just like Angry Birds!)
    for (let step = 0; step < MAX_PREVIEW_DOTS; step++) {
      vy += GRAVITY * dtStep;
      sx += vx * dtStep;
      sy += vy * dtStep;
      let bounced = false;

      if (sx - r < arenaLeft) {
        sx = arenaLeft + r;
        vx = Math.abs(vx) * WALL_RESTITUTION;
        bounced = true;
      } else if (sx + r > arenaRight) {
        sx = arenaRight - r;
        vx = -Math.abs(vx) * WALL_RESTITUTION;
        bounced = true;
      }
      if (sy - r < arenaTop) {
        sy = arenaTop + r;
        vy = Math.abs(vy) * WALL_RESTITUTION;
        bounced = true;
      }

      const slot = previewPts[previewCount++];
      slot.x = sx;
      slot.y = sy;
      slot.bounce = bounced;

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
    stageShotIdx++;
    destroyCombo = 0;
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
      plowLeft: 0,
      ledgeBounces: 0,
      stallTime: 0,
      stoneClankShown: false,
    });

    pouchX = slingX;
    pouchY = slingY;
    aiming = false;
    aimPower = 0;
    previewCount = 0;

    audio.play('rocket', 0.78, 1.15);
    audio.play('boing', 0.8, 1.08);
    juice.punch(7, -Math.cos(aimAngle), -Math.sin(aimAngle), 0.015);
    juice.ring(slingX, slingY, 64, '#FFD43B');
  }

  function triggerMidAirSkill() {
    if (state !== 'flying' || skillUsed || flyingEggies.length === 0) return;
    skillUsed = true;
    const lead = flyingEggies[0];

    if (isFishSkillEggy(lead.id)) {
      // 🐟 咸鱼重锤俯冲! Dives straight downward at 780 px/s through roofs &玄铁 stone shields!
      lead.fishAura = true;
      lead.plowLeft = 2;
      lead.ledgeBounces = 0;
      lead.stallTime = 0;

      if (lead.y <= floorY - 22) {
        // Above castle floor -> meteor hammer dive straight downward at 780 px/s!
        lead.vx *= 0.22;
        lead.vy = 780;
      } else {
        // Tapped very early right out of slingshot -> heavy 780 px/s surge along flight vector!
        const curSp = Math.hypot(lead.vx, lead.vy) || 400;
        lead.vx = (lead.vx / curSp) * 780;
        lead.vy = (lead.vy / curSp) * 780;
      }

      const blastR = 118;
      audio.play('fish_slap', 0.92, 1.02);
      audio.play('slam', 0.90, 0.96);
      audio.play('combo', 0.80, 1.2);
      juice.hitStop(0.055);
      juice.flash('#FEF08A', 0.24, 0.08);
      juice.punch(14, 0, 1, 0.030);
      juice.slash(lead.x, lead.y, Math.PI * 0.5, 98, '#FFD43B', 8);
      juice.ring(lead.x, lead.y, blastR, '#FFD43B');
      juice.burst(lead.x, lead.y, 26, ['#FFD43B', '#FF595E', '#FFFFFF'], 330, 7);
      juice.floatText(lead.x, lead.y - 30, '🐟 咸鱼重锤俯冲!', '#FFD43B', 23);

      for (let i = blocks.length - 1; i >= 0; i--) {
        const b = blocks[i];
        if (Math.hypot(b.x - lead.x, (b.y - b.h * 0.5) - lead.y) <= blastR) {
          damageBlock(i, 3, true);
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
      // ✨ 三连分身蛋! Splits into 3 tactical bouncing Eggies!
      const baseAng = Math.atan2(lead.vy, lead.vx);
      const sp = Math.min(880, Math.max(480, Math.hypot(lead.vx, lead.vy) * 1.15));
      const cloneColors = ['pink', 'blue'];
      const offsets = [-0.38, 0.38];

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
          plowLeft: 0,
          ledgeBounces: lead.ledgeBounces || 0,
          stallTime: 0,
          stoneClankShown: false,
        });
      }

      audio.play('pop', 0.85, 1.2);
      audio.play('combo', 0.85, 1.18);
      juice.hitStop(0.036);
      juice.punch(10, Math.cos(baseAng), Math.sin(baseAng), 0.022);
      juice.slash(lead.x, lead.y, baseAng, 82, '#38BDF8', 7);
      juice.ring(lead.x, lead.y, 82, '#38BDF8');
      juice.burst(lead.x, lead.y, 22, ['#FFD43B', '#FF7EB6', '#4CC9F0', '#FFFFFF'], 280, 6);
      juice.floatText(lead.x, lead.y - 28, '✨ 三连分身蛋!', '#38BDF8', 23);
    }
  }

  function updateMovingMechanisms(simDt) {
    moveTime += simDt;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (!b.moveCfg) {
        b.frameDx = 0;
        b.frameDy = 0;
        continue;
      }
      const mc = b.moveCfg;
      const off = Math.sin(moveTime * mc.oscSpeed + (mc.oscPhase || 0)) * mc.oscAmp;
      const nextX = b.baseX + (mc.oscAxis === 'y' ? 0 : off * b.sx);
      const nextY = b.baseY - (mc.oscAxis === 'y' ? off * b.sy : 0);
      b.frameDx = nextX - b.x;
      b.frameDy = nextY - b.y;
      b.x = nextX;
      b.y = nextY;
    }

    for (let i = 0; i < tnts.length; i++) {
      const tn = tnts[i];
      if (!tn.exploded && tn.moveCfg) {
        const mc = tn.moveCfg;
        const off = Math.sin(moveTime * mc.oscSpeed + (mc.oscPhase || 0)) * mc.oscAmp;
        tn.x = tn.baseX + off * tn.sx;
      }
    }
  }

  function updateStructuralGravity(simDt, rawDt) {
    const ledgeL = slingX - ledgeHalfW;
    const ledgeR = slingX + ledgeHalfW;

    for (let i = blocks.length - 1; i >= 0; i--) {
      const b = blocks[i];
      if (!b) continue;
      if (b.flash > 0) b.flash -= rawDt;
      if (b.crushedCd > 0) b.crushedCd -= simDt;
      if (b.pinned || b.moveCfg) continue;

      let supportY = Infinity;
      let supportBlock = null;
      if (b.x + b.w * 0.35 >= ledgeL && b.x - b.w * 0.35 <= ledgeR) {
        supportY = floorY;
      }
      for (let j = 0; j < blocks.length; j++) {
        if (i === j) continue;
        const other = blocks[j];
        const otherTop = other.y - other.h;
        if (otherTop >= b.y - 6) {
          const overlap = Math.min(b.x + b.w * 0.44, other.x + other.w * 0.44) - Math.max(b.x - b.w * 0.44, other.x - other.w * 0.44);
          if (overlap > 4 && otherTop < supportY) {
            supportY = otherTop;
            supportBlock = other;
          }
        }
      }

      if (b.y < supportY - 1.5) {
        b.vy += 640 * simDt;
        b.y += b.vy * simDt;

        // 1. Falling block crushes TNT barrel below!
        for (let k = 0; k < tnts.length; k++) {
          const tn = tnts[k];
          if (!tn.exploded && Math.abs(b.x - tn.x) < b.w * 0.5 + tn.r * 0.7 && Math.abs(b.y - tn.y) < tn.r + 8 && b.vy > 105) {
            detonateTnt(tn);
          }
        }
        if (i >= blocks.length || blocks[i] !== b) continue;

        // 2. 🪨 巨石压顶! Falling heavy block crushes Hunters below!
        if (b.vy > 125 && b.crushedCd <= 0) {
          for (let hIdx = hunters.length - 1; hIdx >= 0; hIdx--) {
            const hu = hunters[hIdx];
            const huTop = hu.y - hu.drawSize * 0.75;
            if (Math.abs(b.x - hu.x) < b.w * 0.5 + hu.r * 0.65 && b.y >= huTop && (b.y - b.h) <= hu.y) {
              b.crushedCd = 0.35;
              addScore(120);
              const crushDmg = b.mat === 'stone' ? 2 : 1;
              damageHunter(hIdx, crushDmg, (hu.x >= b.x ? 1 : -1) * 210, -240, '🪨 巨石压顶!');
            }
          }
        }
        if (i >= blocks.length || blocks[i] !== b) continue;

        if (b.y >= supportY) {
          const impactVy = b.vy;
          b.y = supportY;
          b.vy = 0;
          if (impactVy > 220 && b.mat !== 'stone') {
            damageBlock(i, 1, false);
            continue;
          }
        }
      } else {
        b.y = supportY;
        b.vy = 0;
        if (supportBlock && supportBlock.frameDx) {
          b.x = clamp(b.x + supportBlock.frameDx, arenaLeft + b.w * 0.5, arenaRight - b.w * 0.5);
        }
      }

      if (i < blocks.length && blocks[i] === b && b.y > H + 80) {
        blocks[i] = blocks[blocks.length - 1];
        blocks.pop();
      }
    }

    // Perched Hunters ride moving platforms & fall when their platform collapses!
    for (let i = hunters.length - 1; i >= 0; i--) {
      const hu = hunters[i];
      if (!hu) continue;
      if (hu.flash > 0) hu.flash -= rawDt;
      if (hu.squash > 0) hu.squash = Math.max(0, hu.squash - rawDt * 7);
      if (hu.hitStepCd > 0) hu.hitStepCd -= simDt;

      let supportY = Infinity;
      let supportBlock = null;
      if (hu.x >= ledgeL && hu.x <= ledgeR) {
        supportY = floorY;
      }
      for (let j = 0; j < blocks.length; j++) {
        const b = blocks[j];
        const bTop = b.y - b.h;
        if (bTop >= hu.y - 10 && Math.abs(hu.x - b.x) <= b.w * 0.5 + hu.r * 0.45) {
          if (bTop < supportY) {
            supportY = bTop;
            supportBlock = b;
          }
        }
      }

      if (hu.y < supportY - 1.5) {
        hu.vy += 640 * simDt;
        hu.y += hu.vy * simDt;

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
          if (impactVy > 185) {
            damageHunter(i, 1, (Math.random() < 0.5 ? -1 : 1) * 180, -240, '💫 摔落重创!');
            continue;
          }
        }
      } else {
        hu.y = supportY;
        hu.vy = 0;
        if (supportBlock && supportBlock.frameDx) {
          hu.x = clamp(hu.x + supportBlock.frameDx, arenaLeft + hu.r, arenaRight - hu.r);
        }
      }

      if (i < hunters.length && hunters[i] === hu && hu.y > H + 40) {
        damageHunter(i, hu.hp, 120, -260);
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

  function stepFlyingEggies(simDt) {
    const SUBSTEPS = 3;
    const sdt = simDt / SUBSTEPS;
    const safe = bridge.getSafeRect();

    for (let s = 0; s < SUBSTEPS; s++) {
      for (let i = flyingEggies.length - 1; i >= 0; i--) {
        const eg = flyingEggies[i];
        eg.vy += GRAVITY * sdt;
        eg.x += eg.vx * sdt;
        eg.y += eg.vy * sdt;
        eg.rot += eg.vx * 0.014 * sdt;

        // Crisp Pinball Arena Wall Ricochets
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

        // Bounce off stone castle foundation ledge top (ONLY when falling from ABOVE floorY!)
        if (
          eg.vy > 0 &&
          eg.y <= floorY + 2 &&
          eg.x >= slingX - ledgeHalfW - 8 &&
          eg.x <= slingX + ledgeHalfW + 8 &&
          eg.y + eg.r >= floorY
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
            const boosted = clamp(curSpeed * 1.35, 580, 920);
            eg.vx = nx * boosted;
            eg.vy = ny * boosted;
            eg.ledgeBounces = 0;
            eg.stallTime = 0;
            sp.pulse = 1.0;
            addScore(35);
            audio.play('boing', 0.85, 1.28);
            juice.punch(7, nx, ny, 0.014);
            juice.ring(sp.x, sp.y, 62, '#4ADE80');
          }
        }

        // 2. Check Wood, Ice & 玄铁 Stone Castle Blocks FIRST so stone shields protect inner TNTs!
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
            const wasIce = b.mat === 'ice';
            const wasStone = b.mat === 'stone';
            const shattered = damageBlock(k, eg.fishAura ? 3 : 1, eg.fishAura);

            if (wasStone && !shattered) {
              // Metallic deflection sparks off玄铁石盾!
              juice.punch(5, dx || 0, dy || 1, 0.01);
              juice.slash(nearX, nearY, Math.atan2(dy, dx) + 1.57, 48, '#E2E8F0', 5);
              juice.burst(nearX, nearY, 6, ['#E2E8F0', '#FEF08A', '#94A3B8'], 170, 4);
              if (!eg.stoneClankShown) {
                eg.stoneClankShown = true;
                juice.floatText(nearX, nearY - 18, '🛡️ 玄铁反弹!', '#CBD5E1', 18);
              }
            } else if (eg.fishAura && shattered) {
              juice.hitStop(0.042);
              juice.punch(11, 0, 1, 0.022);
              juice.slash(nearX, nearY, 0.35, 76, '#FFD43B', 7);
            } else {
              juice.punch(shattered ? 6 : 4, dx || 0, dy || -1, 0.01);
              juice.slash(nearX, nearY, 0.5, 48, wasIce ? '#BAE6FD' : '#FDE047', 5);
            }

            if (shattered && (wasIce || (eg.fishAura && eg.plowLeft > 0))) {
              // Plow cleanly through shattered ice or with Red/Black Eggy's 🐟咸鱼重锤俯冲!
              if (!wasIce && eg.plowLeft > 0) eg.plowLeft--;
              eg.vx *= 0.85;
              eg.vy *= 0.86;
            } else if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) {
              const dL = eg.x - left;
              const dR = right - eg.x;
              const dT = eg.y - top;
              const dB = (eg.y < floorY - 2 && bot + eg.r + 4 >= floorY) ? 1e9 : (bot - eg.y);
              const minFace = Math.min(dL, dR, dT, dB);
              const rest = wasStone ? 0.85 : 0.80;
              if (minFace === dL) {
                eg.x = left - eg.r - 1.5;
                eg.vx = -Math.max(185, Math.abs(eg.vx) * rest);
              } else if (minFace === dR) {
                eg.x = right + eg.r + 1.5;
                eg.vx = Math.max(185, Math.abs(eg.vx) * rest);
              } else if (minFace === dB) {
                eg.y = bot + eg.r + 1.5;
                eg.vy = Math.max(195, Math.abs(eg.vy) * rest);
              } else {
                eg.y = top - eg.r - 1.5;
                eg.vy = -Math.max(210, Math.abs(eg.vy) * rest);
              }
            } else {
              const rest = wasStone ? 0.85 : 0.80;
              const wouldWedgeFloor = eg.y < floorY - 2 && dy >= 0 && (bot + eg.r + 4 >= floorY);
              if (Math.abs(dx) > Math.abs(dy) || (wouldWedgeFloor && Math.abs(dx) > 1.5)) {
                eg.x = dx >= 0 ? right + eg.r + 1.5 : left - eg.r - 1.5;
                eg.vx = (dx >= 0 ? 1 : -1) * Math.max(185, Math.abs(eg.vx) * rest);
              } else if (wouldWedgeFloor) {
                eg.y = top - eg.r - 1.5;
                eg.vy = -Math.max(210, Math.abs(eg.vy) * rest);
              } else {
                eg.y = dy >= 0 ? bot + eg.r + 1.5 : top - eg.r - 1.5;
                eg.vy = (dy >= 0 ? 1 : -1) * Math.max(185, Math.abs(eg.vy) * rest);
              }
            }
            break;
          }
        }

        // 3. Check 💣 爆破炸药桶 TNT Barrels!
        for (let k = 0; k < tnts.length; k++) {
          const tn = tnts[k];
          if (!tn.exploded && Math.hypot(eg.x - tn.x, eg.y - tn.y) <= eg.r + tn.r) {
            detonateTnt(tn);
          }
        }

        // 4. Check Target Hunters!
        for (let k = hunters.length - 1; k >= 0; k--) {
          const hu = hunters[k];
          const hcY = hu.y - hu.drawSize * 0.42;
          const dx = eg.x - hu.x;
          const dy = eg.y - hcY;
          const d = Math.hypot(dx, dy);
          if (d <= eg.r + hu.r && hu.hitStepCd <= 0) {
            hu.hitStepCd = 0.08;
            const nx = d > 0.1 ? dx / d : 0;
            const ny = d > 0.1 ? dy / d : -1;
            damageHunter(k, eg.fishAura ? 2 : 1, eg.vx * 0.9, eg.vy * 0.7 - 160);
            eg.x = hu.x + nx * (eg.r + hu.r + 3);
            eg.y = hcY + ny * (eg.r + hu.r + 3);
            const sp = Math.max(360, Math.hypot(eg.vx, eg.vy) * 0.82);
            eg.vx = nx * sp;
            eg.vy = ny * sp;
            eg.stallTime = 0;
            break;
          }
        }

        if (flightElapsed > 0.55 && Math.hypot(eg.vx, eg.vy) < 125) {
          eg.stallTime = (eg.stallTime || 0) + sdt;
        } else {
          eg.stallTime = 0;
        }

        if (eg.y - eg.r > safe.bottom + 36 || eg.stallTime > 0.24 || flightElapsed > 2.75) {
          retireFlyingEggy(i, eg.y - eg.r <= safe.bottom + 36);
        }
      }
    }
  }

  function triggerCastleConquest() {
    flyingEggies.length = 0;
    const conquered = stageIdx + 1;
    const nextMult = +(1 + conquered * 0.2).toFixed(1);
    const baseClear = 320 + shotsLeft * 180;
    addScore(baseClear);
    stagesCleared = Math.max(stagesCleared, conquered);
    state = 'stageClear';
    stateTimer = 0;
    audio.play('win', 0.88, 1.06);
    audio.play('firework', 0.84, 1.05);
    juice.hitStop(0.05);
    juice.flash('#FEF08A', 0.22, 0.08);
    juice.punch(14, 0, -1, 0.028);
    juice.burst(W * 0.5, floorY - 76, 34, ['#FFD43B', '#38BDF8', '#FF7EB6', '#4ADE80'], 340, 7);
    juice.floatText(
      W * 0.5,
      H * 0.35,
      `🏰 轰塌第 ${conquered} 座王城! 奖励炮弹 +2 · 赏金倍率 ×${nextMult.toFixed(1)}!`,
      '#FFD43B',
      18.5,
    );
  }

  function computeEnding() {
    const snap = endlessGoal.getSnapshot(score);
    const rankLabel = snap.tier > 0 ? snap.currentRank : '🌱弹弓新秀';
    if (!voluntaryCashOut && shotsLeft <= 0 && hunters.length > 0) {
      const survivorBoss = hunters[0].id || 'clown';
      return {
        title: `🏹 ${rankLabel} · 炮弹耗尽`,
        badge: `🏰 连破 ${stagesCleared} 座王城 · 轰飞 ${huntersBlasted} 怪!`,
        subtitle: `最高纪录 ${endlessGoal.best} 分 · 差 ${snap.remain} 分晋升 ${snap.nextTitle}!`,
        img: assets.getHunter(survivorBoss),
        accent: '#FF595E',
      };
    }
    if (stagesCleared >= 5) {
      return {
        title: `👑 ${rankLabel}`,
        badge: `💥 连轰 ${stagesCleared} 座王城 · 赏金 ×${bountyMult.toFixed(1)} · 轰飞 ${huntersBlasted} 怪!`,
        subtitle: `最高纪录 ${endlessGoal.best} 分 · 再拿 ${snap.remain} 分冲击 ${snap.nextTitle}!`,
        img: assets.getEggy('yellow', 'pose'),
        accent: '#FFD43B',
      };
    }
    if (stagesCleared >= 2) {
      return {
        title: `💣 ${rankLabel}`,
        badge: `🔥 已破 ${stagesCleared} 座王城 · 引爆 ${tntsBlasted} 桶火药!`,
        subtitle: `再差 ${snap.remain} 分晋升 ${snap.nextTitle} · 点继续攻城接着轰!`,
        img: assets.getEggy('red', 'cheer'),
        accent: '#38BDF8',
      };
    }
    return {
      title: `🏹 ${rankLabel}`,
      badge: `🏰 无尽攻城第 ${stageIdx + 1} 城 · 已轰飞 ${huntersBlasted} 怪`,
      subtitle: `差 ${snap.remain} 分晋升 ${snap.nextTitle} · 省下的炮弹会带入下一城!`,
      img: assets.getEggy('yellow', 'pose'),
      accent: '#FFD43B',
    };
  }

  function layout(w, h) {
    const prevW = W;
    const prevH = H;
    W = w;
    H = h;
    if (!layoutReady) {
      layoutReady = true;
      buildRun();
      return;
    }
    if (!hasFiredStage && stageIdx === 0 && state === 'aim' && (Math.abs(w - prevW) > 1 || Math.abs(h - prevH) > 1)) {
      buildStage(0, false);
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

    const simDt = juice.consumeDt(dt);

    for (let i = 0; i < springs.length; i++) {
      springs[i].pulse = Math.max(0, springs[i].pulse - dt * 3.5);
    }

    for (let i = 0; i < tnts.length; i++) {
      const tn = tnts[i];
      if (!tn.exploded && tn.fuseTimer >= 0) {
        tn.fuseTimer -= simDt;
        if (tn.fuseTimer <= 0) detonateTnt(tn);
      }
    }

    for (let i = shards.length - 1; i >= 0; i--) {
      const sh = shards[i];
      sh.life -= simDt;
      if (sh.life <= 0) {
        shards[i] = shards[shards.length - 1];
        shards.pop();
        continue;
      }
      sh.x += sh.vx * simDt;
      sh.y += sh.vy * simDt;
      sh.vy += 480 * simDt;
      sh.rot += sh.vrot * simDt;
    }

    for (let i = ragdolls.length - 1; i >= 0; i--) {
      const rg = ragdolls[i];
      rg.life -= simDt;
      if (rg.life <= 0) {
        ragdolls[i] = ragdolls[ragdolls.length - 1];
        ragdolls.pop();
        continue;
      }
      rg.x += rg.vx * simDt;
      rg.y += rg.vy * simDt;
      rg.vy += 460 * simDt;
      rg.rot += rg.vrot * simDt;
    }

    if (state === 'result') return;

    updateMovingMechanisms(simDt);
    updateStructuralGravity(simDt, dt);

    if (state === 'flying') {
      flightElapsed += simDt;
      stepFlyingEggies(simDt);

      if (hunters.length === 0) {
        triggerCastleConquest();
        return;
      }

      if (flyingEggies.length === 0) {
        state = 'settling';
        stateTimer = 0;
      }
    } else if (state === 'settling') {
      stateTimer += simDt;
      if (hunters.length === 0) {
        triggerCastleConquest();
        return;
      }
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
          voluntaryCashOut = false;
          state = 'gameOver';
          stateTimer = 0;
          audio.play('fail', 0.85, 0.94);
          juice.floatText(W * 0.5, H * 0.42, '💥 炮弹用尽 · 战绩结算!', '#FF595E', 23);
        }
      }
    } else if (state === 'stageClear') {
      stateTimer += dt;
      if (stateTimer >= 1.08) {
        // Endless Seamless Castle Conquest: NEVER stops at a Victory modal!
        stageIdx++;
        buildStage(stageIdx, true);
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
      const canCash = state !== 'result' && state !== 'gameOver';
      const hitSound = soundRect && hitRect(pt, soundRect);
      const hitCash = canCash && cashOutRect && hitRect(pt, cashOutRect);
      if (hitSound && (!hitCash || pt.y < (soundRect.y + soundRect.h * 0.5 + cashOutRect.y + cashOutRect.h * 0.5) * 0.5)) {
        audio.toggleMute();
        if (!audio.muted) audio.play('click', 0.6);
        return;
      }
      if (state === 'result') {
        if (resultBtnRect && hitRect(pt, resultBtnRect)) {
          audio.play('click', 0.7, 1.1);
          if (voluntaryCashOut) {
            voluntaryCashOut = false;
            state = resumeState;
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
        resumeState = state;
        aiming = false;
        aimPointerId = null;
        pouchX = slingX;
        pouchY = slingY;
        previewCount = 0;
        state = 'result';
        audio.play('win', 0.72, 1.12);
        return;
      }
      if (state === 'flying') {
        if (!skillUsed) {
          triggerMidAirSkill();
        } else if (flightElapsed >= 0.55 && flyingEggies.length > 0) {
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
    drawCachedBg(ctx, w, h, '#0b1024', '#0e1328', '#19163c');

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

    ctx.strokeStyle = wallFlashL > 0 ? '#FEF08A' : 'rgba(56, 189, 248, 0.40)';
    ctx.lineWidth = 4 + wallFlashL * 4;
    ctx.beginPath();
    ctx.moveTo(arenaLeft, arenaTop + 8);
    ctx.lineTo(arenaLeft, slingY + 20);
    ctx.stroke();

    ctx.strokeStyle = wallFlashR > 0 ? '#FEF08A' : 'rgba(56, 189, 248, 0.40)';
    ctx.lineWidth = 4 + wallFlashR * 4;
    ctx.beginPath();
    ctx.moveTo(arenaRight, arenaTop + 8);
    ctx.lineTo(arenaRight, slingY + 20);
    ctx.stroke();

    ctx.strokeStyle = wallFlashT > 0 ? '#FEF08A' : 'rgba(255, 212, 59, 0.45)';
    ctx.lineWidth = 4 + wallFlashT * 4;
    ctx.beginPath();
    ctx.moveTo(arenaLeft + 8, arenaTop);
    ctx.lineTo(arenaRight - 8, arenaTop);
    ctx.stroke();

    // Stage Name Watermark Pill right under Top Bumper Wall
    const bp = STAGE_BLUEPRINTS[stageIdx % STAGE_BLUEPRINTS.length];
    ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
    ctx.font = '800 12px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`🏰 第${stageIdx + 1}座要塞 · ${bp.name}`, w * 0.5, arenaTop + 8);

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
    // 0. Glowing Mechanism Guide Rails behind Moving Blocks!
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (!b.moveCfg) continue;
      const mc = b.moveCfg;
      const cy = b.baseY - b.h * 0.5;
      ctx.save();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.36)';
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      if (mc.oscAxis === 'y') {
        ctx.moveTo(b.baseX, cy - mc.oscAmp * b.sy);
        ctx.lineTo(b.baseX, cy + mc.oscAmp * b.sy);
      } else {
        ctx.moveTo(b.baseX - mc.oscAmp * b.sx, cy);
        ctx.lineTo(b.baseX + mc.oscAmp * b.sx, cy);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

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

    // 2. Stacked Wood, Ice & 玄铁 Stone Blocks
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      const bx = b.x - b.w * 0.5;
      const by = b.y - b.h;
      const isIce = b.mat === 'ice';
      const isStone = b.mat === 'stone';

      ctx.save();
      ctx.fillStyle = b.flash > 0
        ? (isStone ? '#FFFFFF' : '#FEF08A')
        : (isStone ? '#334155' : (isIce ? 'rgba(56, 189, 248, 0.75)' : '#B45309'));
      roundRectPath(ctx, bx, by, b.w, b.h, isStone ? 5 : 4);
      ctx.fill();

      // Top highlight bevel
      ctx.fillStyle = isStone
        ? 'rgba(203, 213, 225, 0.34)'
        : (isIce ? 'rgba(224, 242, 254, 0.48)' : 'rgba(251, 191, 36, 0.28)');
      roundRectPath(ctx, bx + 2, by + 2, Math.max(2, b.w - 4), Math.max(2, b.h * 0.35), 2);
      ctx.fill();

      ctx.strokeStyle = isStone ? '#CBD5E1' : (isIce ? '#BAE6FD' : '#78350F');
      ctx.lineWidth = isStone ? 2.4 : 2;
      roundRectPath(ctx, bx, by, b.w, b.h, isStone ? 5 : 4);
      ctx.stroke();

      if (isStone) {
        // Metallic corner rivets & 玄铁 chevron mark so armored stone reads instantly!
        ctx.fillStyle = '#E2E8F0';
        if (b.w >= 28 && b.h >= 14) {
          ctx.beginPath();
          ctx.arc(bx + 5, by + 5, 1.8, 0, Math.PI * 2);
          ctx.arc(bx + b.w - 5, by + 5, 1.8, 0, Math.PI * 2);
          ctx.arc(bx + 5, by + b.h - 5, 1.8, 0, Math.PI * 2);
          ctx.arc(bx + b.w - 5, by + b.h - 5, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        if (b.moveCfg) {
          ctx.fillStyle = '#FEF08A';
          ctx.font = '900 10px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('⇄ 玄铁门', b.x, by + b.h * 0.52);
        }
      } else if (!isIce && b.hp < b.maxHp) {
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

    // 3. 💣 爆破炸药桶 TNT Barrels (+ Iron Pendulum Chains on Stage 5!)
    for (let i = 0; i < tnts.length; i++) {
      const tn = tnts[i];
      if (tn.exploded) continue;
      const r = tn.r;

      if (tn.moveCfg) {
        ctx.save();
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 3;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(tn.baseX, arenaTop + 22);
        ctx.lineTo(tn.x, tn.y - r);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(tn.baseX, arenaTop + 22, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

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

      ctx.fillStyle = '#450A0A';
      ctx.fillRect(-r * 0.9, -r * 0.45, r * 1.8, 4);
      ctx.fillRect(-r * 0.9, r * 0.32, r * 1.8, 4);

      ctx.font = '700 19px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💣', 0, 1);

      ctx.fillStyle = Math.floor(t * 16) % 2 === 0 ? '#FEF08A' : '#F97316';
      ctx.beginPath();
      ctx.arc(4, -r - 3, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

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
        ctx.fillText('🎯天窗火药', tn.x, tn.y - retR - 10);
        ctx.restore();
      }
    }

    // 4. Target Hunters, 2-HP Armored Guards & 4-HP Stage 5 Giant Boss!
    for (let i = 0; i < hunters.length; i++) {
      const hu = hunters[i];
      const wobble = Math.sin(t * 6 + i * 1.4) * 0.06;
      const cy = hu.y - hu.drawSize * 0.46;
      const sq = hu.squash || 0;

      drawSprite(ctx, assets.getHunter(hu.id), hu.x, cy, hu.drawSize, hu.drawSize * 1.08, {
        rot: wobble,
        scaleX: 1 + sq * 0.28,
        scaleY: 1 - sq * 0.22,
        shadow: true,
      });

      if (hu.flash > 0) {
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(hu.x, cy, hu.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (hu.isBoss) {
        const bw = 76;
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
        ctx.fillText(`👑 ${hunterShort(hu.id)} (${hu.hp}/${hu.maxHp})`, hu.x, by - 5);
      } else if (hu.maxHp >= 2) {
        // Armored elite hunter HP bar
        const bw = 40;
        const bx = hu.x - bw * 0.5;
        const by = hu.y - hu.drawSize - 4;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
        roundRectPath(ctx, bx - 1, by - 1, bw + 2, 8, 4);
        ctx.fill();
        ctx.fillStyle = hu.hp >= 2 ? '#38BDF8' : '#EF4444';
        roundRectPath(ctx, bx, by, Math.max(5, bw * (hu.hp / hu.maxHp)), 6, 3);
        ctx.fill();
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

    // Waiting Queue of Remaining Eggy Shots at Left of Slingshot Base (capped cleanly inside safe.left!)
    if (shotsLeft > 0) {
      const queueCount = state === 'aim' ? shotsLeft - 1 : shotsLeft;
      const visQueue = Math.min(3, queueCount);
      for (let q = 0; q < visQueue; q++) {
        const qId = getEggyForShot(stageShotIdx + (state === 'aim' ? 1 : 0) + q);
        const qx = slingX - 66 - q * 32;
        const qy = slingY + 38 - Math.abs(Math.sin(t * 6 + q * 1.3)) * 6;
        drawSprite(ctx, assets.getEggy(qId, 'pose'), qx, qy, 40, 40, { shadow: true });
      }
      if (queueCount > 3) {
        drawBadge(ctx, slingX - 66 - 2 * 32, slingY + 8, `+${queueCount - 3}🥚`, {
          bg: 'rgba(15, 23, 42, 0.92)',
          color: '#FFD43B',
          border: '#FFD43B',
          fontSize: 10.5,
          h: 20,
          padX: 6,
        });
      }
    }

    // Skillful 15-Dot Fading Trajectory Preview Line (or Stage 1 Angled Ghost-Pull Tutorial!)
    if (state === 'aim' && aiming && previewCount > 0) {
      ctx.save();
      for (let i = 0; i < previewCount; i++) {
        const pt = previewPts[i];
        const frac = 1 - i / MAX_PREVIEW_DOTS;
        if (pt.bounce) {
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 2.4;
          ctx.globalAlpha = Math.max(0.25, frac);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 9, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = i % 2 === 0 ? '#FEF08A' : '#FFD43B';
        ctx.globalAlpha = 0.14 + frac * 0.82;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2.0 + frac * 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (state === 'aim' && !hasFiredEver && !aiming) {
      // Crystal-clear Stage 1 Ghost-Pull Tutorial: demonstrates angled high-lob pull around the front stone shield!
      const demoSide = Math.sin(t * 1.4) >= 0 ? 1 : -1;
      const demoAngle = -Math.PI * 0.5 + demoSide * (0.34 + Math.sin(t * 3.2) * 0.06);
      const demoPower = 0.84 + Math.sin(t * 3.6) * 0.08;
      updateTrajectoryPreview(demoAngle, demoPower);

      ctx.save();
      for (let i = 0; i < previewCount; i++) {
        const pt = previewPts[i];
        const frac = 1 - i / MAX_PREVIEW_DOTS;
        ctx.fillStyle = i % 2 === 0 ? '#FEF08A' : '#FFD43B';
        ctx.globalAlpha = 0.16 + frac * 0.68;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2.0 + frac * 3.1, 0, Math.PI * 2);
        ctx.fill();
      }
      previewCount = 0;

      const demoPullLen = demoPower * 54;
      const gx = clamp(slingX - Math.cos(demoAngle) * demoPullLen, arenaLeft + 28, arenaRight - 28);
      const gy = clamp(slingY - Math.sin(demoAngle) * demoPullLen, slingY + 18, safe.bottom - 24);

      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(slingX, slingY + 6);
      ctx.lineTo(gx, gy);
      ctx.stroke();
      ctx.setLineDash([]);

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

    // --- Big Golden Slingshot ---
    const forkL = slingX - 32;
    const forkR = slingX + 32;
    const forkTop = slingY - 18;
    const drawPx = state === 'aim' ? pouchX : slingX;
    const drawPy = state === 'aim' ? pouchY : slingY;

    ctx.save();
    ctx.lineCap = 'round';

    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(forkL, forkTop);
    ctx.lineTo(drawPx, drawPy);
    ctx.stroke();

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

    ctx.fillStyle = '#78350F';
    roundRectPath(ctx, slingX - 24, slingY + 48, 48, 12, 6);
    ctx.fill();

    if (state === 'aim' && shotsLeft > 0) {
      const pose = currentEggyId === 'red' ? 'angry' : 'pose';
      drawSprite(ctx, assets.getEggy(currentEggyId, pose), drawPx, drawPy - 4, 62, 62, {
        shadow: false,
      });

      const skillTag = isFishSkillEggy(currentEggyId) ? '🐟重锤俯冲' : '✨三连分身';
      drawBadge(ctx, drawPx, drawPy - 38, skillTag, {
        bg: 'rgba(15, 23, 42, 0.90)',
        color: '#FEF08A',
        border: isFishSkillEggy(currentEggyId) ? '#FFD43B' : '#38BDF8',
        fontSize: 10,
        h: 19,
        padX: 6,
      });
    }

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
        const showDiscovery = totalShotsFired <= 3 && state === 'flying' && flightElapsed > 0.12;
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
        // Golden meteor dive-bomb comet trail + spinning Salted Fish!
        ctx.save();
        ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
        ctx.beginPath();
        ctx.moveTo(eg.x - 18, eg.y);
        ctx.lineTo(eg.x - eg.vx * 0.08, eg.y - eg.vy * 0.08);
        ctx.lineTo(eg.x + 18, eg.y);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        const fa = t * 18;
        drawSprite(
          ctx,
          assets.getProp('prop_fish'),
          eg.x + Math.cos(fa) * 28,
          eg.y + Math.sin(fa) * 28,
          40,
          40,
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

      if (i === 0 && totalShotsFired <= 3 && state === 'flying' && !skillUsed && flightElapsed > 0.12) {
        const skillTag = isFishSkillEggy(eg.id) ? '👆点屏重锤俯冲!' : '👆点屏三连分身!';
        const tagX = clamp(eg.x, arenaLeft + 58, arenaRight - 58);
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

    // Bottom Contextual Tactical Action Cue
    const bp = STAGE_BLUEPRINTS[stageIdx % STAGE_BLUEPRINTS.length];
    if (state === 'aim' && !aiming) {
      drawBadge(ctx, w * 0.5, safe.bottom - 22, bp.hint, {
        bg: 'rgba(15, 23, 42, 0.90)',
        color: '#FEF08A',
        border: 'rgba(255, 212, 59, 0.55)',
        fontSize: 12,
        h: 28,
        padX: 11,
      });
    } else if (state === 'flying' && !skillUsed && flyingEggies.length > 0) {
      const lead = flyingEggies[0];
      const label = isFishSkillEggy(lead.id)
        ? '👆 点屏触发：🐟咸鱼重锤俯冲 (碎玄铁盾!)'
        : '👆 点屏触发：✨三连分身蛋!';
      drawBadge(ctx, w * 0.5, safe.bottom - 22, label, {
        bg: 'rgba(14, 116, 144, 0.92)',
        color: '#FEF08A',
        border: '#38BDF8',
        fontSize: 12.5,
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

  function drawHud(ctx) {
    const safe = bridge.getSafeRect();
    const y1 = safe.top + 20;
    const r1Right = Math.max(safe.left + 210, Math.min(safe.right, bridge.getRightSafeX(y1, 8)));
    const soundCx = r1Right - 22;
    soundRect = drawSoundButton(ctx, soundCx, y1, audio.muted);

    const spanL = safe.left;
    const spanR = soundCx - 27;
    const avail1 = Math.max(170, spanR - spanL);

    const leftW = Math.min(104, Math.round(avail1 * 0.36));
    drawBadge(ctx, spanL + leftW * 0.5, y1, `🏰第${stageIdx + 1}城 ×${bountyMult.toFixed(1)}`, {
      bg: 'rgba(15, 23, 42, 0.88)',
      color: '#FFD43B',
      border: '#FFD43B',
      fontSize: 12.5,
      h: 30,
      padX: 9,
      maxWidth: leftW,
    });

    const midL = spanL + leftW + 5;
    const midW = Math.max(96, spanR - midL);
    drawBadge(ctx, midL + midW * 0.5, y1, `🥚×${shotsLeft} · 剩${hunters.length}怪 · ${score}分`, {
      bg: 'rgba(15, 23, 42, 0.88)',
      color: '#FFFFFF',
      border: 'rgba(255, 255, 255, 0.24)',
      fontSize: 12,
      h: 30,
      padX: 9,
      maxWidth: midW,
    });

    // Row 2: Always-visible Zeigarnik Near-Goal Bar + Voluntary Anytime Cash-Out Chip!
    const y2 = safe.top + 53;
    const r2Right = Math.max(safe.left + 210, Math.min(safe.right, bridge.getRightSafeX(y2, 8)));
    const avail2 = r2Right - safe.left;
    const chipW = 74;
    const chipCx = r2Right - chipW * 0.5;
    const zBarW = Math.max(128, Math.min(278, avail2 - chipW - 8));
    const zBarCx = safe.left + zBarW * 0.5;
    drawZeigarnikBar(ctx, zBarCx, y2, endlessGoal, score, { w: zBarW, h: 21 });
    cashOutRect = (state !== 'result' && state !== 'gameOver')
      ? drawCashOutChip(ctx, chipCx, y2, '🏆结算', { w: chipW, h: 26 })
      : null;
  }

  function draw(ctx, w, h) {
    if (!layoutReady) layout(w, h);

    ctx.save();
    juice.applyShake(ctx, w, h);
    drawPinballArena(ctx, w, h);
    drawCastleAndProps(ctx);
    drawSlingshotAndEggies(ctx, w);
    juice.draw(ctx);
    ctx.restore();

    drawHud(ctx);

    if (state === 'result') {
      const end = computeEnding();
      const res = drawResultCard(ctx, w, h, {
        title: end.title,
        scoreText: `${score} 分`,
        badge: end.badge,
        subtitle: end.subtitle,
        img: end.img,
        accent: end.accent,
        btnLabel: voluntaryCashOut ? '继续攻城' : '再来一局',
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
