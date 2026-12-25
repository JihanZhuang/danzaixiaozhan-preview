import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, EGGY_IDS, EGGY_INFO } from '../../../shared/assets.js';
import {
  createEndlessGoal, createJuice, drawBadge, drawCachedBg, drawCashOutChip,
  drawResultCard, drawSoundButton, drawSprite, drawZeigarnikBar, hitRect, roundRectPath,
} from '../../../shared/canvas-ui.js';

const COS30 = Math.cos(Math.PI / 6); // 0.8660254
const SIN30 = 0.5;

const BLOCK_THEMES = [
  { top: '#FFF3BF', left: '#FFD43B', right: '#F59E0B', rim: '#FFFFFF' },
  { top: '#FFE3F1', left: '#FF85B8', right: '#EC4899', rim: '#FFFFFF' },
  { top: '#E0F7FF', left: '#4CC9F0', right: '#0284C7', rim: '#FFFFFF' },
  { top: '#EBFBEE', left: '#8CE99A', right: '#22C55E', rim: '#FFFFFF' },
  { top: '#F3E8FF', left: '#C084FC', right: '#9333EA', rim: '#FFFFFF' },
  { top: '#FFE4E6', left: '#FB7185', right: '#E11D48', rim: '#FFFFFF' },
];

const SPECIAL_SPECS = [
  {
    kind: 'pillow', label: '绿蛋软枕头', bonus: 20, shape: 'cylinder',
    top: '#D3F9D8', left: '#69DB7C', right: '#2F9E44', rim: '#FFFFFF',
  },
  {
    kind: 'music', label: '蓝蛋耳机盒', bonus: 15, shape: 'cube',
    top: '#BAE6FD', left: '#38BDF8', right: '#0369A1', rim: '#E0F2FE',
  },
  {
    kind: 'fishbox', label: '咸鱼盲盒', bonus: 15, shape: 'cube',
    top: '#FEF08A', left: '#FACC15', right: '#CA8A04', rim: '#FFFFFF',
  },
  {
    kind: 'frame', label: '惊魂夜画框', bonus: 25, shape: 'cube',
    top: '#DDD6FE', left: '#7C3AED', right: '#4C1D95', rim: '#FDE047',
  },
];

const BG_THEMES = [
  ['#E0F2FE', '#FEF3C7'],
  ['#FCE7F3', '#EDE9FE'],
  ['#DCFCE7', '#E0F2FE'],
  ['#FEF9C3', '#FFEDD5'],
  ['#E0E7FF', '#F5D0FE'],
];

const FRAME_HUNTERS = ['stella', 'belinda', 'clown'];

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  assets.preload([
    ...EGGY_IDS.flatMap((id) => [
      ['eggies', EGGY_INFO[id].poses.std],
      ['eggies', EGGY_INFO[id].poses.pose],
      ['eggies', EGGY_INFO[id].poses.sit],
    ]),
    ['eggies', 'green_sleep'],
    ['props', 'prop_fish'],
    ['props', 'prop_headphones'],
    ['hunters', 'stella'],
    ['hunters', 'belinda'],
    ['hunters', 'clown'],
  ]);

  const juice = createJuice();
  const endlessGoal = createEndlessGoal(
    progress,
    't2_jump',
    30,
    ['🌱盲盒新手', '⚡连跳达人', '🔥空翻宗师', '👑云顶跳神']
  );
  let w = 390, h = 844;
  let t = 0;

  let selectedEggy = progress.selectedEggy || 'yellow';
  let blocks = [];
  let curIdx = 0;
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let jumpsMade = 0;
  let totalBullseyes = 0;
  let nextJackpotQueued = false;
  let coinEruptions = [];

  // Player world state
  let state = 'idle'; // 'idle' | 'charging' | 'jumping' | 'wobble' | 'falling' | 'gameover'
  let px = 0, py = 0, pz = 0;
  let sx = 1, sy = 1;
  let rot = 0;
  let facing = 1;
  let poseOverride = '';
  let poseTimer = 0;

  // Charge & jump trajectory
  let charge = 0;
  let chargeParticles = [];
  let jumpStart = { x: 0, y: 0, z: 0 };
  let jumpEnd = { x: 0, y: 0 };
  let jumpTime = 0;
  let jumpDur = 0.44;
  let jumpPeak = 130;
  let jumpDirAxis = 'x';

  // Edge wobble / fall animation
  let wobbleTimer = 0;
  let fallAxisX = 0, fallAxisY = 0;
  let fallVz = 0;

  // Special block Easter-egg state
  let specialHoldTimer = 0;
  let specialChimeStep = 0;
  let specialTriggeredBlock = null;
  let bonusFx = null; // { kind, x, y, timer, hunterId }

  // Bullseye combo golden afterimages (recorded during mid-air jump when combo >= 2)
  let jumpAfterimages = [];
  let afterimageSampleTimer = 0;

  // Camera smooth target in projected screen offset
  let camX = 0, camY = 0;
  let camTargetX = 0, camTargetY = 0;

  // Hitboxes & input buffer state
  let soundRect = { x: 0, y: 0, w: 0, h: 0 };
  let cashOutRect = null;
  let avatarRect = { x: 14, y: 60, w: 48, h: 48 };
  let resultBtns = { btnRect: null, extraRect: null };
  let pointerDownHeld = false;
  let bufferedCharge = false;
  let activePtrId = null;

  // Rechargeable Salted-Fish Spring Shield + First-10-jumps sweet-spot pulse chime tracker
  let fishSaveLeft = 1;
  let fishSaveFx = null; // { wx, wy, wz, timer }
  let sweetSpotChimed = false;

  function worldScale() {
    return Math.min(1.12, Math.max(0.76, Math.min(w / 390, h / 750)));
  }

  function project(wx, wy, wz = 0) {
    const sc = worldScale();
    return {
      x: w * 0.5 + (wx - wy) * COS30 * sc - camX,
      y: h * 0.62 - (wx + wy) * SIN30 * sc - wz * sc - camY,
    };
  }

  function updateCamTarget() {
    const cur = blocks[curIdx];
    const nxt = blocks[curIdx + 1];
    if (!cur || !nxt) return;
    const sc = worldScale();
    const mx = (cur.wx + nxt.wx) * 0.5;
    const my = (cur.wy + nxt.wy) * 0.5;
    camTargetX = (mx - my) * COS30 * sc;
    camTargetY = -(mx + my) * SIN30 * sc - h * 0.03;
  }

  function checkEndlessGoal(lx, ly) {
    const gRes = endlessGoal.updateScore(score);
    if (gRes.leveledUp) {
      audio.play('win', 0.68, 1.15);
      juice.ring(lx, ly, 120, '#FFD43B');
      juice.floatText(lx, Math.max(96, ly - 88), `🎖️ 晋升 ${gRes.unlockedTitle}!`, '#FEF08A', 22);
    } else if (gRes.justBrokeBest) {
      audio.play('coin', 0.78, 1.22);
      juice.floatText(lx, Math.max(96, ly - 88), '🏆 刷新最高分纪录!', '#FFD43B', 21);
    }
  }

  function spawnCoinEruption(lx, ly) {
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI * 0.85 + (i / 9) * Math.PI * 0.70 + (Math.random() - 0.5) * 0.14;
      const spd = 210 + Math.random() * 145;
      coinEruptions.push({
        x: lx + (Math.random() - 0.5) * 18,
        y: ly - 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 95,
        r: 7 + (i % 3) * 1.5,
        phase: Math.random() * Math.PI * 2,
        life: 0.78 + Math.random() * 0.22,
        maxLife: 1.0,
      });
    }
  }

  function spawnNextBlock() {
    const prev = blocks[blocks.length - 1];
    const dir = Math.random() < 0.5 ? 'x' : 'y';
    const isStarterTarget = blocks.length === 1;
    const diff = Math.min(1, jumpsMade / 32);
    const minDist = isStarterTarget ? 128 : 112 + diff * 16;
    const maxDist = isStarterTarget ? 158 : 218 + diff * 26;
    const dist = minDist + Math.random() * (maxDist - minDist);

    let block;
    if (nextJackpotQueued) {
      nextJackpotQueued = false;
      block = {
        wx: prev.wx + (dir === 'x' ? dist : 0),
        wy: prev.wy + (dir === 'y' ? dist : 0),
        hr: Math.max(44, 51 - diff * 5),
        bh: 58,
        shape: 'cube',
        theme: { top: '#FEF9C3', left: '#FACC15', right: '#D97706', rim: '#FFFBEB' },
        jackpot: true,
        special: null,
        bonusClaimed: false,
        depress: 0,
        dropIn: 1,
        dirFromPrev: dir,
      };
    } else {
      const isSpecial = blocks.length >= 2 && (blocks.length % 4 === 0 || (blocks.length > 3 && Math.random() < 0.24));
      if (isSpecial) {
        const sp = SPECIAL_SPECS[Math.floor(Math.random() * SPECIAL_SPECS.length)];
        block = {
          wx: prev.wx + (dir === 'x' ? dist : 0),
          wy: prev.wy + (dir === 'y' ? dist : 0),
          hr: Math.max(40, 49 - diff * 7),
          bh: 54,
          shape: sp.shape,
          theme: sp,
          jackpot: false,
          special: sp.kind,
          specialLabel: sp.label,
          specialBonus: sp.bonus,
          hunterId: FRAME_HUNTERS[Math.floor(Math.random() * FRAME_HUNTERS.length)],
          bonusClaimed: false,
          depress: 0,
          dropIn: 1,
          dirFromPrev: dir,
        };
      } else {
        const theme = BLOCK_THEMES[Math.floor(Math.random() * BLOCK_THEMES.length)];
        const hr = isStarterTarget ? 50 : Math.max(32, (48 - diff * 12) + (Math.random() - 0.5) * 10);
        block = {
          wx: prev.wx + (dir === 'x' ? dist : 0),
          wy: prev.wy + (dir === 'y' ? dist : 0),
          hr,
          bh: isStarterTarget ? 54 : 50 + Math.random() * 14,
          shape: isStarterTarget ? 'cube' : (Math.random() < 0.34 ? 'cylinder' : 'cube'),
          theme,
          jackpot: false,
          special: null,
          bonusClaimed: false,
          depress: 0,
          dropIn: isStarterTarget ? 0 : 1,
          dirFromPrev: dir,
        };
      }
    }
    blocks.push(block);
    // Keep last 10 blocks for crisp performance
    if (blocks.length > 10) {
      blocks.shift();
      curIdx = Math.max(0, curIdx - 1);
    }
  }

  function resetGame() {
    score = 0;
    combo = 0;
    maxCombo = 0;
    jumpsMade = 0;
    totalBullseyes = 0;
    nextJackpotQueued = false;
    coinEruptions = [];
    cashOutRect = null;
    endlessGoal.reset();
    state = 'idle';
    charge = 0;
    bufferedCharge = false;
    chargeParticles = [];
    jumpAfterimages = [];
    afterimageSampleTimer = 0;
    specialHoldTimer = 0;
    specialChimeStep = 0;
    specialTriggeredBlock = null;
    bonusFx = null;
    poseOverride = '';
    poseTimer = 0;
    rot = 0;
    sx = 1;
    sy = 1;
    fishSaveLeft = 1;
    fishSaveFx = null;
    sweetSpotChimed = false;
    juice.clear();

    blocks = [{
      wx: 0, wy: 0, hr: 52, bh: 54, shape: 'cube',
      theme: BLOCK_THEMES[0], jackpot: false, special: null, bonusClaimed: false,
      depress: 0, dropIn: 0, dirFromPrev: 'x',
    }];
    curIdx = 0;
    spawnNextBlock();
    px = 0;
    py = 0;
    pz = blocks[0].bh;
    facing = blocks[1].dirFromPrev === 'x' ? 1 : -1;
    updateCamTarget();
    camX = camTargetX;
    camY = camTargetY;
  }

  function beginCharge() {
    if (state !== 'idle') return;
    state = 'charging';
    charge = 0;
    sweetSpotChimed = false;
    specialHoldTimer = 0;
    specialChimeStep = 0;
    audio.play('squish', 0.45, 0.9);
  }

  function releaseJump() {
    if (state !== 'charging') return;
    const nxt = blocks[curIdx + 1];
    if (!nxt) { state = 'idle'; return; }

    // Direction vector strictly along axis toward next block
    const dx = nxt.wx - blocks[curIdx].wx;
    const dy = nxt.wy - blocks[curIdx].wy;
    const len = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / len;
    const uy = dy / len;
    jumpDirAxis = nxt.dirFromPrev;
    facing = jumpDirAxis === 'x' ? 1 : -1;

    const heldCharge = charge;
    const dist = 38 + heldCharge * 255;
    jumpStart = { x: px, y: py, z: pz };
    jumpEnd = { x: px + ux * dist, y: py + uy * dist };
    jumpTime = 0;
    jumpDur = Math.min(0.52, 0.36 + dist * 0.00055);
    jumpPeak = 110 + dist * 0.28;

    const launchPos = project(px, py, pz);
    juice.punch(4 + Math.min(5, heldCharge * 4), 0, -1, 0.012);
    juice.ring(launchPos.x, launchPos.y, 44, '#FEF08A');

    state = 'jumping';
    charge = 0;
    chargeParticles = [];
    jumpAfterimages = [];
    afterimageSampleTimer = 0;
    sx = 0.78;
    sy = 1.28;
    audio.play('jump', 0.78, 0.95 + Math.min(0.3, dist / 900));
  }

  function evaluateLanding() {
    jumpAfterimages = [];
    const cur = blocks[curIdx];
    const nxt = blocks[curIdx + 1];

    function distToBlock(b) {
      if (b.shape === 'cylinder') {
        return Math.hypot(px - b.wx, py - b.wy);
      }
      // Square diamond box check (Chebyshev + small Euclidean blend for natural corners)
      return Math.max(Math.abs(px - b.wx), Math.abs(py - b.wy));
    }

    const dCur = distToBlock(cur);
    const dNxt = distToBlock(nxt);

    // 1. Landed safely on NEXT block!
    if (dNxt <= nxt.hr + 5) {
      curIdx++;
      jumpsMade++;
      pz = nxt.bh;
      nxt.depress = 10;
      sx = 1.28;
      sy = 0.72;
      rot = 0;
      const landScreen = project(px, py, pz);
      const lx = landScreen.x;
      const ly = landScreen.y;
      const isJackpot = !!nxt.jackpot;
      const scoreMult = isJackpot ? 2 : 1;

      const centerDist = Math.hypot(px - nxt.wx, py - nxt.wy);
      let rechargedThisJump = false;
      if (centerDist <= 18) {
        // CENTER BULLSEYE!!
        combo++;
        totalBullseyes++;
        if (combo > maxCombo) maxCombo = combo;
        const centerStreak = combo - 1;
        const pts = (combo * 2 + (isJackpot ? 8 : 0)) * scoreMult;
        score += pts;
        poseOverride = 'pose';
        poseTimer = 0.75;
        juice.hitStop(0.042);
        juice.punch(10, 0, 1, 0.024);
        juice.slash(lx, ly, Math.PI * 0.25, 86, '#FDE047', 7);
        if (combo >= 2 || isJackpot) juice.flash('#FEF08A', 0.16, 0.07);
        audio.playCombo('combo', centerStreak, 0.88);
        juice.ring(lx, ly, 85 + combo * 6, '#FFD43B');
        juice.burst(lx, ly, 18 + Math.min(12, combo * 2), ['#FFD43B', '#FFFFFF', '#FF7EB6', '#4CC9F0'], 260, 6);

        if (isJackpot) {
          spawnCoinEruption(lx, ly);
          audio.play('coin', 0.92, 1.16);
          audio.play('firework', 0.85, 1.06);
          juice.floatText(lx, ly - 56, `🪙 黄金靶心×2暴击! +${pts}`, '#FDE047', 26);
        } else {
          juice.floatText(lx, ly - 54, combo > 1 ? `🎯 靶心连击 x${combo}! +${pts}` : `🎯 正中心! +${pts}`, '#FFD43B', 26);
        }

        // Every 5 bullseye center landings: recharge Salted-Fish shield & queue 2x Golden Jackpot Blind-Box!
        if (totalBullseyes > 0 && totalBullseyes % 5 === 0) {
          fishSaveLeft = 1;
          nextJackpotQueued = true;
          rechargedThisJump = true;
          audio.play('coin', 0.90, 1.24);
          audio.play('giggle', 0.80, 1.08);
          juice.ring(lx, ly, 126, '#FDE047');
          juice.floatText(lx, Math.max(92, ly - 86), '🐟免死护盾充能完毕! 下座2倍黄金盒!', '#FDE047', 22);
        }
      } else {
        combo = 0;
        const pts = isJackpot ? 12 : 1;
        score += pts;
        if (isJackpot) {
          spawnCoinEruption(lx, ly);
          audio.play('coin', 0.92, 1.12);
          audio.play('firework', 0.82, 1.05);
          juice.punch(7, 0, 1, 0.016);
          juice.ring(lx, ly, 92, '#FFD43B');
          juice.burst(lx, ly, 22, ['#FFD43B', '#FEF08A', '#F59E0B', '#FFFFFF'], 275, 6.8);
          juice.floatText(lx, ly - 54, `🪙 黄金盲盒 ×2大爆! +${pts}`, '#FDE047', 25);
        } else {
          audio.play('pop', 0.78, 1.0);
          juice.punch(4, 0, 1, 0.009);
          juice.ring(lx, ly, 54, '#FFFFFF');
          juice.burst(lx, ly, 9, ['#FFFFFF', nxt.theme.left], 160, 5);
          juice.floatText(lx, ly - 46, '+1', '#FFFFFF', 24);
        }
      }

      if (!rechargedThisJump) {
        checkEndlessGoal(lx, ly);
      } else {
        endlessGoal.updateScore(score);
      }

      if (nxt.special && !nxt.bonusClaimed) {
        audio.play('click', 0.5, 1.08);
        juice.ring(lx, ly, 70, '#FFD43B');
      }

      spawnNextBlock();
      facing = blocks[curIdx + 1].dirFromPrev === 'x' ? 1 : -1;
      updateCamTarget();
      state = 'idle';
      specialHoldTimer = 0;
      specialChimeStep = 0;
      specialTriggeredBlock = null;
      return;
    }

    // 2. Too short -> still safely on CURRENT block!
    if (dCur <= cur.hr + 4) {
      pz = cur.bh;
      cur.depress = 7;
      sx = 1.2;
      sy = 0.82;
      rot = 0;
      audio.play('pop', 0.55, 0.85);
      state = 'idle';
      specialHoldTimer = 0;
      specialChimeStep = 0;
      return;
    }

    // 2b. Salted-Fish Spring Shield (🐟 咸鱼弹簧神救场!) rescues missed jump!
    if (fishSaveLeft > 0) {
      fishSaveLeft = 0;
      fishSaveFx = { wx: px, wy: py, wz: nxt.bh, timer: 0.95 };
      const missScreen = project(px, py, nxt.bh);
      audio.play('boing', 0.92, 1.12);
      audio.play('fish_slap', 0.88, 1.06);
      juice.hitStop(0.04);
      juice.punch(11, 0, -1, 0.024);
      juice.flash('#FEF08A', 0.20, 0.08);
      juice.ring(missScreen.x, missScreen.y, 112, '#FFD43B');
      juice.burst(missScreen.x, missScreen.y, 26, ['#FFD43B', '#FEF08A', '#FFFFFF', '#FB923C', '#38BDF8'], 300, 7);
      juice.floatText(missScreen.x, Math.max(82, missScreen.y - 58), '🐟 咸鱼弹簧神救场!', '#FFD43B', 25);

      jumpStart = { x: px, y: py, z: nxt.bh };
      jumpEnd = { x: nxt.wx, y: nxt.wy };
      jumpTime = 0;
      jumpDur = 0.34;
      jumpPeak = 118;
      jumpDirAxis = nxt.dirFromPrev;
      state = 'jumping';
      poseOverride = 'pose';
      poseTimer = 0.7;
      sx = 0.76;
      sy = 1.30;
      return;
    }

    // 3. Edge wobble tip-off (barely missed edge of current or next block!)
    const nearCur = dCur <= cur.hr + 24;
    const nearNxt = dNxt <= nxt.hr + 24;
    if (nearCur || nearNxt) {
      const ref = nearNxt ? nxt : cur;
      pz = ref.bh;
      const vx = px - ref.wx;
      const vy = py - ref.wy;
      const vl = Math.max(1, Math.hypot(vx, vy));
      fallAxisX = vx / vl;
      fallAxisY = vy / vl;
      state = 'wobble';
      wobbleTimer = 0.28;
      poseOverride = 'sit';
      poseTimer = 1.2;
      audio.play('boing', 0.6, 0.72);
      const sp = project(px, py, pz);
      juice.floatText(sp.x, sp.y - 52, '哎呀要歪了!', '#FF595E', 22);
      return;
    }

    // 4. Clean miss -> fall straight down!
    state = 'falling';
    fallAxisX = 0;
    fallAxisY = 0;
    fallVz = -60;
    poseOverride = 'sit';
    poseTimer = 2;
    audio.play('fail', 0.82);
  }

  function triggerSpecialBlock(b) {
    b.bonusClaimed = true;
    specialTriggeredBlock = b;
    score += b.specialBonus;
    const sp = project(b.wx, b.wy, b.bh);
    checkEndlessGoal(sp.x, sp.y);
    bonusFx = { kind: b.special, wx: b.wx, wy: b.wy, wz: b.bh, timer: 1.5, hunterId: b.hunterId };

    // Burst into festive celebration!
    audio.play('win', 0.62, 1.18);
    juice.punch(8, 0, -1, 0.020);
    juice.slash(sp.x, sp.y - 20, 0, 82, '#FFD43B', 6.5);
    juice.flash('#FEF08A', 0.18, 0.08);
    juice.ring(sp.x, sp.y - 16, 130, '#FFD43B');
    juice.burst(sp.x, sp.y - 28, 26, ['#FFD43B', '#FF85B8', '#4CC9F0', '#8CE99A', '#FFFFFF'], 310, 7);

    if (b.special === 'pillow') {
      poseOverride = 'sleep';
      poseTimer = 1.3;
      audio.play('coin', 0.85);
      juice.burst(sp.x, sp.y - 30, 16, ['#8CE99A', '#FFFFFF', '#FFD43B'], 200, 6);
      juice.floatText(sp.x, sp.y - 84, `💤 软枕头美梦 +${b.specialBonus}!`, '#8CE99A', 24);
    } else if (b.special === 'music') {
      poseOverride = 'pose';
      poseTimer = 1.1;
      audio.play('combo', 0.9, 1.2);
      juice.ring(sp.x, sp.y, 110, '#38BDF8');
      juice.floatText(sp.x, sp.y - 84, `🎧 电音彩蛋 +${b.specialBonus}!`, '#38BDF8', 24);
    } else if (b.special === 'fishbox') {
      poseOverride = 'pose';
      poseTimer = 1.0;
      audio.play('fish_slap', 0.78);
      audio.play('coin', 0.72, 1.1);
      juice.burst(sp.x, sp.y - 20, 20, ['#FFD43B', '#94A3B8', '#FFFFFF'], 250, 6);
      juice.floatText(sp.x, sp.y - 84, `🐟 咸鱼盲盒 +${b.specialBonus}!`, '#FFD43B', 24);
    } else if (b.special === 'frame') {
      audio.play('alarm', 0.55, 1.2);
      audio.play('combo', 0.82, 1.28);
      juice.addShake(8);
      juice.ring(sp.x, sp.y - 30, 115, '#A855F7');
      juice.floatText(sp.x, sp.y - 88, `👻 惊魂夜彩蛋 +${b.specialBonus}!`, '#E879F9', 24);
    }
  }

  function drawIsoBlock(ctx, b) {
    const sc = worldScale();
    const dropOffset = b.dropIn * b.dropIn * 140;
    const hEff = Math.max(18, b.bh - b.depress);
    const base = project(b.wx, b.wy, dropOffset);
    const cx = base.x;
    const cy = base.y;
    const hr = b.hr * sc;
    const bhPx = hEff * sc;
    const th = b.theme;

    ctx.save();
    // Soft floor drop shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    if (b.shape === 'cylinder') {
      ctx.beginPath();
      ctx.ellipse(cx - 10 * sc, cy + 8 * sc, hr * 1.26, hr * 0.73, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const dx = 2 * hr * COS30;
      const dy = 2 * hr * SIN30;
      ctx.beginPath();
      ctx.moveTo(cx - 10 * sc, cy - dy + 8 * sc);
      ctx.lineTo(cx + dx - 10 * sc, cy + 8 * sc);
      ctx.lineTo(cx - 10 * sc, cy + dy + 8 * sc);
      ctx.lineTo(cx - dx - 10 * sc, cy + 8 * sc);
      ctx.closePath();
      ctx.fill();
    }

    if (b.shape === 'cylinder') {
      const rx = hr * 1.25;
      const ry = hr * 0.72;
      // Opaque 3D two-tone cylinder wrap (zero CanvasGradient — 100% immune to C2D-06 alpha bleed!)
      ctx.fillStyle = th.left;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI);
      ctx.lineTo(cx - rx, cy - bhPx);
      ctx.ellipse(cx, cy - bhPx, rx, ry, 0, Math.PI, 0, true);
      ctx.closePath();
      ctx.fill();

      const splitA = Math.PI * 0.42;
      const splitX = cx + Math.cos(splitA) * rx;
      ctx.fillStyle = th.right;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, splitA);
      ctx.lineTo(splitX, cy - bhPx + Math.sin(splitA) * ry);
      ctx.ellipse(cx, cy - bhPx, rx, ry, 0, splitA, 0, true);
      ctx.closePath();
      ctx.fill();

      // Top glossy cap
      ctx.fillStyle = th.top;
      ctx.beginPath();
      ctx.ellipse(cx, cy - bhPx, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = th.rim;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Subtle center bullseye dot on cylinder top face
      ctx.fillStyle = b.special ? '#F59E0B' : 'rgba(255,255,255,0.72)';
      ctx.beginPath();
      ctx.ellipse(cx, cy - bhPx, 6 * sc, 3.6 * sc, 0, 0, Math.PI * 2);
      ctx.fill();

      // Plush pillow quilting lines if green pillow!
      if (b.special === 'pillow') {
        ctx.strokeStyle = 'rgba(47, 158, 68, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy - bhPx, rx * 0.65, ry * 0.65, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      // Crisp 3-face isometric blind-box cube
      const dx = hr * 1.732 * 0.68; // hr * 2 * COS30 * 0.68 keeps footprint visual match!
      const dy = hr * 0.68;
      // Wait: match exact world footprint! A square of half-size hr has:
      const hx = 2 * hr * COS30 * 0.5; // hr * COS30
      const hy = 2 * hr * SIN30 * 0.5; // hr * SIN30
      const topY = cy - bhPx;

      // Left front face
      ctx.fillStyle = th.left;
      ctx.beginPath();
      ctx.moveTo(cx - hx * 2, topY);
      ctx.lineTo(cx, topY + hy * 2);
      ctx.lineTo(cx, cy + hy * 2);
      ctx.lineTo(cx - hx * 2, cy);
      ctx.closePath();
      ctx.fill();

      // Right front face
      ctx.fillStyle = th.right;
      ctx.beginPath();
      ctx.moveTo(cx, topY + hy * 2);
      ctx.lineTo(cx + hx * 2, topY);
      ctx.lineTo(cx + hx * 2, cy);
      ctx.lineTo(cx, cy + hy * 2);
      ctx.closePath();
      ctx.fill();

      // Top bright diamond face
      ctx.fillStyle = th.top;
      ctx.beginPath();
      ctx.moveTo(cx, topY - hy * 2);
      ctx.lineTo(cx + hx * 2, topY);
      ctx.lineTo(cx, topY + hy * 2);
      ctx.lineTo(cx - hx * 2, topY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = th.rim;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Subtle center bullseye dot on top face
      ctx.fillStyle = (b.special || b.jackpot) ? '#D97706' : 'rgba(255,255,255,0.72)';
      ctx.beginPath();
      ctx.ellipse(cx, topY, (b.jackpot ? 8 : 6) * sc, (b.jackpot ? 4.8 : 3.6) * sc, 0, 0, Math.PI * 2);
      ctx.fill();

      // Golden Jackpot Blind-Box luxury red-gold cross ribbons!
      if (b.jackpot) {
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 4.2 * sc;
        ctx.beginPath();
        ctx.moveTo(cx - hx, topY - hy);
        ctx.lineTo(cx + hx, topY + hy);
        ctx.moveTo(cx + hx, topY - hy);
        ctx.lineTo(cx - hx, topY + hy);
        ctx.stroke();

        ctx.fillStyle = '#FEF08A';
        ctx.strokeStyle = '#B45309';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(cx, topY, 8.5 * sc, 5.2 * sc, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Cute decorative badge on special blocks!
      if (b.special === 'music') {
        drawSprite(ctx, assets.getProp('prop_headphones'), cx, topY + hy * 1.1 + bhPx * 0.2, 34 * sc, 34 * sc);
      } else if (b.special === 'fishbox') {
        drawSprite(ctx, assets.getProp('prop_fish'), cx, topY + hy * 1.1 + bhPx * 0.2, 36 * sc, 36 * sc);
      } else if (b.special === 'frame') {
        ctx.fillStyle = '#1E1B4B';
        ctx.beginPath();
        ctx.ellipse(cx, topY, hx * 0.9, hy * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      void dx; void dy;
    }

    // Golden Jackpot 2x Score Blind-Box radiant ring & floating tag!
    if (b.jackpot) {
      const topPos = project(b.wx, b.wy, hEff + dropOffset);
      const pulseA = 0.68 + 0.30 * Math.sin(t * 9);
      ctx.strokeStyle = `rgba(250, 204, 21, ${pulseA.toFixed(3)})`;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.ellipse(topPos.x, topPos.y, hr * 0.98, hr * 0.56, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (b !== blocks[curIdx] && b.dropIn <= 0.15) {
        const bob = Math.sin(t * 6.5) * 4.5;
        drawBadge(ctx, topPos.x, topPos.y - 28 * sc + bob, '🪙 2倍黄金盲盒!', {
          bg: 'rgba(180, 83, 9, 0.94)',
          color: '#FEF08A',
          border: '#FDE047',
          fontSize: Math.max(11.5, Math.round(12.5 * sc)),
          h: 24,
          padX: 10,
        });
      }
    }

    // Special block glowing ring on block surface
    if (b.special && !b.bonusClaimed) {
      const topPos = project(b.wx, b.wy, hEff + dropOffset);
      const pulseA = 0.58 + 0.32 * Math.sin(t * 7);
      ctx.strokeStyle = `rgba(255, 212, 59, ${pulseA})`;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(topPos.x, topPos.y, hr * 0.9, hr * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle gift tag above upcoming unclaimed special block so player spots it ahead!
      if (b !== blocks[curIdx] && b.dropIn <= 0.15) {
        const bob = Math.sin(t * 5.5) * 4;
        ctx.font = `800 ${Math.round(14 * sc)}px "PingFang SC", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FEF08A';
        ctx.strokeStyle = 'rgba(15,23,42,0.78)';
        ctx.lineWidth = 3.5;
        ctx.strokeText('🎁 彩蛋盒', topPos.x, topPos.y - 26 * sc + bob);
        ctx.fillText('🎁 彩蛋盒', topPos.x, topPos.y - 26 * sc + bob);
      }
    }
    ctx.restore();
  }

  function getRank(s) {
    if (s >= 150) return { badge: '👑 云顶跳神', sub: '蓄力如尺 · 靶心充能黄金盒停不下来!' };
    if (s >= 80) return { badge: '🔥 空翻宗师', sub: '节奏稳准 · 黄金盲盒全被踩爆!' };
    if (s >= 35) return { badge: '⚡ 连跳达人', sub: '满5次靶心自动充能免死护盾+2倍黄金盒!' };
    return { badge: '🌱 盲盒新手', sub: '按住蓄力 · 瞄准靶心连击翻倍!' };
  }

  return {
    playable() { return true; },
    layout(width, height) {
      const first = blocks.length === 0;
      w = width;
      h = height;
      const safe = bridge.getSafeRect();
      avatarRect = { x: Math.max(12, safe.left), y: safe.top + 2, w: 44, h: 44 };
      if (first) {
        resetGame();
      } else {
        updateCamTarget();
        camX = camTargetX;
        camY = camTargetY;
      }
    },
    restart() {
      audio.play('click', 0.6);
      resetGame();
    },
    cancel() {
      pointerDownHeld = false;
      bufferedCharge = false;
      activePtrId = null;
      if (state === 'charging') {
        state = 'idle';
        charge = 0;
        chargeParticles = [];
      }
    },
    pointer(type, pt) {
      if (type === 'pointerdown') {
        audio.unlock();
        if (hitRect(pt, soundRect)) {
          audio.toggleMute();
          audio.play('click', 0.5);
          return;
        }
        if (state === 'gameover') {
          if (hitRect(pt, resultBtns.btnRect)) {
            audio.play('click', 0.7);
            resetGame();
          }
          return;
        }
        if (jumpsMade > 0 && cashOutRect && hitRect(pt, cashOutRect)) {
          pointerDownHeld = false;
          bufferedCharge = false;
          activePtrId = null;
          if (state === 'charging') {
            charge = 0;
            chargeParticles = [];
          }
          state = 'gameover';
          progress.score = Math.max(progress.score || 0, score);
          audio.play('win', 0.85);
          audio.play('firework', 0.80);
          return;
        }
        // Avatar switcher button at top-left
        if (state === 'idle' && hitRect(pt, avatarRect)) {
          const idx = (EGGY_IDS.indexOf(selectedEggy) + 1) % EGGY_IDS.length;
          selectedEggy = EGGY_IDS[idx];
          progress.selectedEggy = selectedEggy;
          sx = 1.24;
          sy = 0.78;
          audio.play('pop', 0.7, 1.08);
          juice.floatText(avatarRect.x + 76, avatarRect.y + 24, EGGY_INFO[selectedEggy].name, '#FFFFFF', 18);
          return;
        }
        pointerDownHeld = true;
        activePtrId = pt.id;
        if (state === 'idle') {
          beginCharge();
        } else if (state === 'jumping' && (jumpTime / Math.max(0.01, jumpDur)) >= 0.70) {
          // Landing Input Buffer: pressing slightly early before touchdown auto-starts next charge on exact landing frame!
          bufferedCharge = true;
        }
      } else if ((type === 'pointerup' || type === 'pointercancel') && pointerDownHeld && pt.id === activePtrId) {
        pointerDownHeld = false;
        activePtrId = null;
        bufferedCharge = false;
        releaseJump();
      }
    },
    update(dt) {
      t += dt;
      juice.update(dt);
      const simDt = juice.consumeDt(dt);

      // Update erupting golden coins from 2x Jackpot Blind-Box landings
      for (let i = coinEruptions.length - 1; i >= 0; i--) {
        const c = coinEruptions[i];
        c.life -= simDt;
        if (c.life <= 0) {
          coinEruptions.splice(i, 1);
          continue;
        }
        c.vy += 860 * simDt;
        c.x += c.vx * simDt;
        c.y += c.vy * simDt;
        c.phase += simDt * 15;
      }

      // Camera smooth spring follow
      camX += (camTargetX - camX) * Math.min(1, simDt * 6.5);
      camY += (camTargetY - camY) * Math.min(1, simDt * 6.5);

      // Block drop-in and depression recovery
      for (const b of blocks) {
        if (b.dropIn > 0) b.dropIn = Math.max(0, b.dropIn - simDt * 4.5);
        if (state !== 'charging' || b !== blocks[curIdx]) {
          b.depress += (0 - b.depress) * Math.min(1, simDt * 12);
        }
      }

      if (poseTimer > 0) {
        poseTimer -= simDt;
        if (poseTimer <= 0) poseOverride = '';
      }

      if (bonusFx) {
        bonusFx.timer -= simDt;
        if (bonusFx.timer <= 0) bonusFx = null;
      }

      if (fishSaveFx) {
        fishSaveFx.timer -= simDt;
        if (fishSaveFx.timer <= 0) fishSaveFx = null;
      }

      if (state === 'idle') {
        sx += (1 - sx) * Math.min(1, simDt * 12);
        sy += (1 - sy) * Math.min(1, simDt * 12);
        const cur = blocks[curIdx];
        if (cur) {
          pz = cur.bh - cur.depress;
          // Special block 0.6s hold-still Easter egg bonus with ascending click chime!
          if (cur.special && !cur.bonusClaimed) {
            specialHoldTimer += simDt;
            const step = Math.floor(specialHoldTimer / 0.14);
            if (step > specialChimeStep && specialHoldTimer < 0.58) {
              specialChimeStep = step;
              audio.play('click', 0.44, 1.10 + step * 0.18);
            }
            if (specialHoldTimer >= 0.6) {
              triggerSpecialBlock(cur);
            }
          }
        }
      } else if (state === 'charging') {
        const prevStep = Math.floor(charge / 0.15);
        charge = Math.min(1.42, charge + simDt);
        const curStep = Math.floor(charge / 0.15);
        const p = Math.min(1, charge / 1.15);
        if (curStep > prevStep && charge < 1.40) {
          audio.play('click', 0.28 + p * 0.16, 0.85 + p * 0.72);
        }
        // Subtle sweet-spot chime on first 10 jumps when charge enters ±10% of optimal jump distance!
        if (jumpsMade < 10 && !sweetSpotChimed) {
          const curB = blocks[curIdx];
          const nxtB = blocks[curIdx + 1];
          if (curB && nxtB) {
            const dx = nxtB.wx - curB.wx;
            const dy = nxtB.wy - curB.wy;
            const len = Math.max(1, Math.hypot(dx, dy));
            const optDist = Math.max(40, (nxtB.wx - px) * (dx / len) + (nxtB.wy - py) * (dy / len));
            const predDist = 38 + charge * 255;
            if (Math.abs(predDist - optDist) <= optDist * 0.10) {
              sweetSpotChimed = true;
              audio.play('coin', 0.28, 1.35);
            }
          }
        }
        sy = 1 - p * 0.45; // down to 0.55!
        sx = 1 + p * 0.32; // up to 1.32!
        const cur = blocks[curIdx];
        if (cur) {
          cur.depress = p * 14;
          pz = cur.bh - cur.depress;
        }
        // Converging golden charge particles around Eggy's feet scaling with stored spring energy!
        const spawnProb = 0.62 + p * 0.36;
        const spawnCount = p > 0.52 ? 2 : 1;
        if (simDt > 0.002 && Math.random() < spawnProb && chargeParticles.length < 30) {
          const goldCols = ['#FDE047', '#FFD43B', '#FFFBEB', EGGY_INFO[selectedEggy].color];
          for (let k = 0; k < spawnCount; k++) {
            const ang = Math.random() * Math.PI * 2;
            const maxRad = 44 + Math.random() * 24 + p * 10;
            chargeParticles.push({
              ang,
              rad: maxRad,
              maxRad,
              speed: 135 + p * 135,
              color: goldCols[(chargeParticles.length + k) % goldCols.length],
              size: 2.6 + Math.random() * 2.6 + p * 1.4,
            });
          }
        }
        for (let i = chargeParticles.length - 1; i >= 0; i--) {
          const cp = chargeParticles[i];
          cp.rad -= simDt * (cp.speed || 140);
          cp.ang += simDt * (1.5 + p * 2.4);
          if (cp.rad <= 5) chargeParticles.splice(i, 1);
        }
      } else if (state === 'jumping') {
        jumpTime += simDt;
        const p = Math.min(1, jumpTime / jumpDur);
        px = jumpStart.x + (jumpEnd.x - jumpStart.x) * p;
        py = jumpStart.y + (jumpEnd.y - jumpStart.y) * p;
        const baseZ = jumpStart.z + (blocks[curIdx + 1].bh - jumpStart.z) * p;
        pz = baseZ + 4 * jumpPeak * p * (1 - p);

        // Joyful 360-degree mid-air flip!
        rot = p * Math.PI * 2 * (jumpDirAxis === 'x' ? 1 : -1);
        sx += (1 - sx) * Math.min(1, simDt * 10);
        sy += (1 - sy) * Math.min(1, simDt * 10);

        // Record last 5 mid-air positions for Bullseye Combo Golden Afterimages!
        if (combo >= 2) {
          afterimageSampleTimer += simDt;
          if (afterimageSampleTimer >= 0.028) {
            afterimageSampleTimer = 0;
            jumpAfterimages.push({ px, py, pz, rot, sx, sy, facing });
            if (jumpAfterimages.length > 5) jumpAfterimages.shift();
          }
        }

        if (p >= 1) {
          evaluateLanding();
          if (state === 'idle' && bufferedCharge && pointerDownHeld) {
            bufferedCharge = false;
            beginCharge();
          } else {
            bufferedCharge = false;
          }
        }
      } else if (state === 'wobble') {
        wobbleTimer -= simDt;
        const tiltDir = (fallAxisX - fallAxisY) >= 0 ? 1 : -1;
        rot = Math.sin(wobbleTimer * 28) * 0.2 + (1 - wobbleTimer / 0.28) * 0.75 * tiltDir;
        if (wobbleTimer <= 0) {
          state = 'falling';
          fallVz = -40;
          audio.play('fail', 0.85);
        }
      } else if (state === 'falling') {
        fallVz -= 980 * simDt;
        pz += fallVz * simDt;
        px += fallAxisX * 55 * simDt;
        py += fallAxisY * 55 * simDt;
        rot += simDt * 7 * (facing || 1);
        if (pz < -240) {
          state = 'gameover';
          progress.score = score;
        }
      }
    },
    draw(ctx, width, height) {
      const safe = bridge.getSafeRect();
      ctx.save();
      juice.applyShake(ctx, width, height);

      // 1. Pastel studio background shifting gently every 8 jumps (offscreen-baked — C2D-06 safe!)
      const tierIdx = Math.floor(jumpsMade / 8) % BG_THEMES.length;
      const pal = BG_THEMES[tierIdx];
      drawCachedBg(ctx, width, height, pal[0], pal[1]);

      // Subtle floating pastel geometric accents in studio background
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      for (let i = 0; i < 6; i++) {
        const gx = ((i * 109 + 40 - camX * 0.08) % (width + 80) + (width + 80)) % (width + 80) - 40;
        const gy = ((i * 157 + 60 - camY * 0.08) % (height + 80) + (height + 80)) % (height + 80) - 40;
        ctx.beginPath();
        ctx.arc(gx, gy, 18 + (i % 3) * 14, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Render blocks back-to-front without array allocation (wx + wy strictly increases with block index!)
      const eggyDepth = px + py;
      let eggyDrawn = false;

      function drawEggy() {
        const sc = worldScale();
        const foot = project(px, py, Math.max(-280, pz));
        const chargeP = state === 'charging' ? Math.min(1, charge / 1.15) : 0;
        const tremorAmp = chargeP * chargeP * 3.1 * sc;
        const tremorX = state === 'charging' ? Math.sin(t * 78) * tremorAmp : 0;
        const tremorY = state === 'charging' ? Math.cos(t * 94) * tremorAmp * 0.55 : 0;

        // Shadow on block surface when jumping
        if (state === 'jumping') {
          const curH = blocks[curIdx]?.bh || 50;
          const shPos = project(px, py, curH);
          const lift = Math.max(0, pz - curH);
          const shScale = Math.max(0.35, 1 - lift / 260);
          ctx.fillStyle = `rgba(15,23,42,${0.22 * shScale})`;
          ctx.beginPath();
          ctx.ellipse(shPos.x, shPos.y, 22 * sc * shScale, 12 * sc * shScale, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (state !== 'falling') {
          ctx.fillStyle = 'rgba(15,23,42,0.22)';
          ctx.beginPath();
          ctx.ellipse(foot.x, foot.y + 2, 22 * sc * sx, 12 * sc, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Stored spring tension ring & converging golden charge particles around Eggy's feet
        if (state === 'charging') {
          ctx.save();
          const ringRx = (28 - chargeP * 7) * sc;
          const ringRy = (15.5 - chargeP * 3.8) * sc;
          ctx.strokeStyle = `rgba(253, 224, 71, ${0.28 + chargeP * 0.62})`;
          ctx.lineWidth = 2.2 + chargeP * 2.2;
          ctx.beginPath();
          ctx.ellipse(foot.x, foot.y + 1, ringRx, ringRy, 0, 0, Math.PI * 2);
          ctx.stroke();

          for (const cp of chargeParticles) {
            const cxP = foot.x + Math.cos(cp.ang) * cp.rad * sc;
            const cyP = foot.y - 8 * sc + Math.sin(cp.ang) * cp.rad * 0.55 * sc;
            const tailR = Math.min(cp.maxRad || 64, cp.rad + 10 + chargeP * 10);
            const txP = foot.x + Math.cos(cp.ang - 0.12) * tailR * sc;
            const tyP = foot.y - 8 * sc + Math.sin(cp.ang - 0.12) * tailR * 0.55 * sc;

            ctx.strokeStyle = cp.color;
            ctx.globalAlpha = 0.55 + chargeP * 0.35;
            ctx.lineWidth = Math.max(1.5, cp.size * 0.52);
            ctx.beginPath();
            ctx.moveTo(txP, tyP);
            ctx.lineTo(cxP, cyP);
            ctx.stroke();

            ctx.globalAlpha = 0.92;
            ctx.fillStyle = cp.color;
            ctx.beginPath();
            ctx.arc(cxP, cyP, cp.size * sc * 0.85, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        const spriteImg = poseOverride === 'sleep'
          ? assets.get('eggies', 'green_sleep')
          : assets.getEggy(selectedEggy, poseOverride || (state === 'charging' ? 'sit' : 'std'));

        // Bullseye Combo Golden/Pastel Mid-Air Ghost Afterimages (combo >= 2)!
        if (state === 'jumping' && combo >= 2 && jumpAfterimages.length > 0) {
          const auraPalette = ['#FFD43B', '#FDE047', '#FF85B8', '#4CC9F0', '#FFF3BF'];
          for (let i = 0; i < jumpAfterimages.length; i++) {
            const g = jumpAfterimages[i];
            const frac = (i + 1) / (jumpAfterimages.length + 1);
            const gFoot = project(g.px, g.py, Math.max(-280, g.pz));
            const ghostScale = 0.82 + frac * 0.16;
            const auraCol = auraPalette[i % auraPalette.length];

            ctx.save();
            ctx.globalAlpha = frac * 0.32;
            ctx.fillStyle = auraCol;
            ctx.beginPath();
            ctx.arc(gFoot.x, gFoot.y - 28 * sc, 24 * sc * ghostScale, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            drawSprite(ctx, spriteImg, gFoot.x, gFoot.y + 4 * sc, 72 * sc, 72 * sc, {
              scaleX: g.sx * ghostScale,
              scaleY: g.sy * ghostScale,
              rot: g.rot,
              flipX: g.facing < 0,
              anchorY: 0.92,
              alpha: frac * 0.44,
            });

            // Sparkling golden trail glint on each afterimage
            ctx.save();
            ctx.globalAlpha = frac * 0.78;
            ctx.fillStyle = '#FFFBEB';
            ctx.beginPath();
            ctx.arc(gFoot.x + (i % 2 === 0 ? -12 : 12) * sc, gFoot.y - 30 * sc, (2.2 + frac * 2.2) * sc, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        drawSprite(ctx, spriteImg, foot.x + tremorX, foot.y + 4 * sc + tremorY, 72 * sc, 72 * sc, {
          scaleX: sx,
          scaleY: sy,
          rot,
          flipX: facing < 0,
          anchorY: 0.92,
        });
      }

      for (let i = blocks.length - 1; i >= 0; i--) {
        const b = blocks[i];
        // If falling behind a closer block, draw Eggy before that closer block for crisp 3D depth!
        if (!eggyDrawn && state === 'falling' && (b.wx + b.wy) < eggyDepth - 12) {
          drawEggy();
          eggyDrawn = true;
        }
        drawIsoBlock(ctx, b);
      }
      if (!eggyDrawn) drawEggy();

      // 2a. Aim Sweet-Spot Golden Bullseye Pulse on first 10 jumps (±10% of optimal jump distance)!
      if (jumpsMade < 10 && state === 'charging') {
        const curB = blocks[curIdx];
        const nxtB = blocks[curIdx + 1];
        if (curB && nxtB) {
          const sc = worldScale();
          const dx = nxtB.wx - curB.wx;
          const dy = nxtB.wy - curB.wy;
          const len = Math.max(1, Math.hypot(dx, dy));
          const optDist = Math.max(40, (nxtB.wx - px) * (dx / len) + (nxtB.wy - py) * (dy / len));
          const predDist = 38 + charge * 255;
          const errFrac = Math.abs(predDist - optDist) / Math.max(1, optDist);
          if (errFrac <= 0.10) {
            const sweetness = 1 - errFrac / 0.10;
            const nxtTopZ = Math.max(18, nxtB.bh - nxtB.depress) + nxtB.dropIn * nxtB.dropIn * 140;
            const bullPos = project(nxtB.wx, nxtB.wy, nxtTopZ);
            const pulse = 1 + Math.sin(t * 26) * 0.14;
            ctx.save();
            ctx.fillStyle = `rgba(253, 224, 71, ${(0.28 + sweetness * 0.28).toFixed(3)})`;
            ctx.beginPath();
            ctx.ellipse(bullPos.x, bullPos.y, 20 * sc * pulse, 11.8 * sc * pulse, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#FFD43B';
            ctx.lineWidth = 3.4;
            ctx.beginPath();
            ctx.ellipse(bullPos.x, bullPos.y, 24 * sc * pulse, 14 * sc * pulse, 0, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = '#FFFBEB';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.ellipse(bullPos.x, bullPos.y, 12 * sc, 7 * sc, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // 2a-2. Salted-Fish Spring Shield Rescue FX (spinning golden fish bouncing Eggy up!)
      if (fishSaveFx) {
        const sc = worldScale();
        const pFx = 1 - fishSaveFx.timer / 0.95;
        const fxPos = project(fishSaveFx.wx, fishSaveFx.wy, fishSaveFx.wz);
        ctx.save();
        ctx.globalAlpha = Math.min(1, fishSaveFx.timer * 2.2);
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(fxPos.x, fxPos.y + 6 * sc, (22 + pFx * 20) * sc, (12 + pFx * 11) * sc, 0, 0, Math.PI * 2);
        ctx.stroke();
        drawSprite(
          ctx,
          assets.getProp('prop_fish'),
          fxPos.x,
          fxPos.y - Math.sin(Math.min(1, pFx * 1.4) * Math.PI) * 52 * sc,
          68 * sc,
          68 * sc,
          { rot: pFx * 9.5 - 0.6 },
        );
        ctx.restore();
      }

      // 2b. First-2-Jumps Guided Aiming Arc (jumpsMade < 2 ONLY) + Frame-1 Press-and-Hold Ring!
      if (jumpsMade < 2 && (state === 'idle' || state === 'charging')) {
        const curB = blocks[curIdx];
        const nxtB = blocks[curIdx + 1];
        if (curB && nxtB) {
          const sc = worldScale();
          const dx = nxtB.wx - curB.wx;
          const dy = nxtB.wy - curB.wy;
          const len = Math.max(1, Math.hypot(dx, dy));
          const ux = dx / len;
          const uy = dy / len;
          const idealDist = Math.max(40, (nxtB.wx - px) * ux + (nxtB.wy - py) * uy);
          const idealWx = px + ux * idealDist;
          const idealWy = py + uy * idealDist;
          const curTopZ = Math.max(18, curB.bh - curB.depress);
          const nxtTopZ = Math.max(18, nxtB.bh - nxtB.depress) + nxtB.dropIn * nxtB.dropIn * 140;
          const guidePeak = 110 + idealDist * 0.28;

          ctx.save();
          // Soft dotted parabolic guide arc from Eggy to nextBlock's white bullseye center
          ctx.beginPath();
          const STEPS = 18;
          for (let s = 0; s <= STEPS; s++) {
            const u = s / STEPS;
            const awx = px + (idealWx - px) * u;
            const awy = py + (idealWy - py) * u;
            const awz = curTopZ + (nxtTopZ - curTopZ) * u + 4 * guidePeak * u * (1 - u);
            const ptS = project(awx, awy, awz);
            if (s === 0) ctx.moveTo(ptS.x, ptS.y);
            else ctx.lineTo(ptS.x, ptS.y);
          }
          ctx.setLineDash([5, 6]);
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.34)';
          ctx.lineWidth = 4.5;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
          ctx.lineWidth = 2.6;
          ctx.stroke();
          ctx.setLineDash([]);

          // Pulsing target bullseye ring on nextBlock center
          const bullPos = project(nxtB.wx, nxtB.wy, nxtTopZ);
          const bullPulse = 1 + Math.sin(t * 7) * 0.12;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.86)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(bullPos.x, bullPos.y, 16 * sc * bullPulse, 9.5 * sc * bullPulse, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Live glowing landing target ring moving along the arc while charging on jumpsMade < 2!
          if (state === 'charging') {
            const predDist = 38 + charge * 255;
            const predWx = px + ux * predDist;
            const predWy = py + uy * predDist;
            const dBlock = nxtB.shape === 'cylinder'
              ? Math.hypot(predWx - nxtB.wx, predWy - nxtB.wy)
              : Math.max(Math.abs(predWx - nxtB.wx), Math.abs(predWy - nxtB.wy));
            const isAligned = dBlock <= nxtB.hr;
            const isBullseye = Math.hypot(predWx - nxtB.wx, predWy - nxtB.wy) <= 18;
            const ringCol = isAligned ? '#4ADE80' : (predDist > idealDist ? '#FB7185' : '#FFD43B');

            // Active predicted jump arc
            const predPeak = 110 + predDist * 0.28;
            ctx.beginPath();
            for (let s = 0; s <= 14; s++) {
              const u = s / 14;
              const pwx = px + (predWx - px) * u;
              const pwy = py + (predWy - py) * u;
              const pwz = curTopZ + (nxtTopZ - curTopZ) * u + 4 * predPeak * u * (1 - u);
              const ptP = project(pwx, pwy, pwz);
              if (s === 0) ctx.moveTo(ptP.x, ptP.y);
              else ctx.lineTo(ptP.x, ptP.y);
            }
            ctx.strokeStyle = ringCol;
            ctx.lineWidth = 3.2;
            ctx.stroke();

            // Live glowing landing target ring
            const predPos = project(predWx, predWy, nxtTopZ);
            const ringRx = (isAligned ? 22 : 16) * sc;
            const ringRy = (isAligned ? 13 : 9.5) * sc;
            ctx.fillStyle = isAligned ? 'rgba(74, 222, 128, 0.28)' : 'rgba(255, 212, 59, 0.22)';
            ctx.beginPath();
            ctx.ellipse(predPos.x, predPos.y, ringRx, ringRy, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = ringCol;
            ctx.lineWidth = isAligned ? 3.8 : 3;
            ctx.stroke();

            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(predPos.x, predPos.y, isAligned ? 4.2 : 3.2, 0, Math.PI * 2);
            ctx.fill();

            if (isAligned) {
              const popSc = 1 + Math.sin(t * 22) * 0.06;
              const tagX = Math.max(64, Math.min(width - 64, predPos.x));
              const tagY = Math.max(safe.top + 62, predPos.y - 34 * sc);
              ctx.save();
              ctx.translate(tagX, tagY);
              ctx.scale(popSc, popSc);
              drawBadge(ctx, 0, 0, isBullseye ? '🎯 正中心·松手!' : '✨ 松手!', {
                bg: 'rgba(22, 163, 74, 0.95)',
                color: '#FFFFFF',
                border: '#86EFAC',
                fontSize: 14,
                h: 28,
                padX: 12,
              });
              ctx.restore();
            }
          }

          // Frame-1 Press-and-Hold Golden Ripple + 👆 按住蓄力 right beside Eggy!
          if (jumpsMade === 0 && state === 'idle') {
            const egPos = project(px, py, curTopZ);
            const holdCycle = (t * 1.15) % 1;
            const pressing = holdCycle < 0.65;
            const pressAmt = pressing ? Math.min(1, holdCycle / 0.38) : Math.max(0, 1 - (holdCycle - 0.65) / 0.35);

            // Pulsing golden press-and-hold concentric ring around Eggy's feet
            for (let k = 0; k < 2; k++) {
              const rp = (t * 1.4 + k * 0.5) % 1;
              ctx.strokeStyle = `rgba(255, 212, 59, ${(1 - rp) * 0.85})`;
              ctx.lineWidth = 3.2 - rp * 1.5;
              ctx.beginPath();
              ctx.ellipse(egPos.x, egPos.y, (22 + rp * 26) * sc, (13 + rp * 15) * sc, 0, 0, Math.PI * 2);
              ctx.stroke();
            }

            // Animated pressing hand & crisp "👆 按住蓄力" pill right beside Eggy
            const sideDir = facing >= 0 ? -1 : 1;
            const cueX = Math.max(76, Math.min(width - 76, egPos.x + sideDir * 58 * sc));
            const cueY = Math.min(height - 92, egPos.y + 34 * sc);
            drawBadge(ctx, cueX, cueY, '👆 按住蓄力', {
              bg: pressing ? 'rgba(245, 158, 11, 0.94)' : 'rgba(15, 23, 42, 0.84)',
              color: pressing ? '#111827' : '#FEF08A',
              border: '#FFD43B',
              fontSize: 13.5,
              h: 28,
              padX: 11,
            });
            ctx.font = '900 26px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('👆', egPos.x + sideDir * 24 * sc, egPos.y + (6 + pressAmt * 7) * sc);
          }
          ctx.restore();
        }
      }

      // Immediate Special-Block 0.6s Easter Egg Progress Ring & Floating Prompt Pill!
      const curBlock = blocks[curIdx];
      if (curBlock && curBlock.special && !curBlock.bonusClaimed && state === 'idle') {
        const sc = worldScale();
        const hEff = Math.max(18, curBlock.bh - curBlock.depress);
        const topPos = project(curBlock.wx, curBlock.wy, hEff);
        const frac = Math.min(1, specialHoldTimer / 0.6);
        const ringCx = topPos.x;
        const ringCy = topPos.y - 78 * sc;
        const ringR = 17;

        ctx.save();
        // Dark contrast ring backing
        ctx.fillStyle = 'rgba(15, 23, 42, 0.74)';
        ctx.beginPath();
        ctx.arc(ringCx, ringCy, ringR + 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(ringCx, ringCy, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Filling golden 0.6s progress ring
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ringCx, ringCy, ringR, -Math.PI / 2, -Math.PI / 2 + Math.max(0.08, frac) * Math.PI * 2);
        ctx.stroke();

        ctx.font = '700 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🎁', ringCx, ringCy + 1);

        // Crisp floating/pulsing prompt pill above the filling ring (clamped below Top HUD)
        const pillY = Math.max(safe.top + 98, ringCy - 35 + Math.sin(t * 10) * 3);
        const pillPulse = 1 + Math.sin(t * 11) * 0.045;
        const clampedPillX = Math.max(96, Math.min(width - 96, ringCx));
        ctx.translate(clampedPillX, pillY);
        ctx.scale(pillPulse, pillPulse);
        drawBadge(ctx, 0, 0, '🎁 稳住别动领彩蛋!', {
          bg: 'rgba(15, 23, 42, 0.88)',
          color: '#FEF08A',
          border: '#FFD43B',
          fontSize: 13.5,
          h: 28,
          padX: 12,
        });
        ctx.restore();
      }

      // Special Easter-egg visual popups (hunter portrait flash, fish leap, music notes, Zzz!)
      if (bonusFx) {
        const sp = project(bonusFx.wx, bonusFx.wy, bonusFx.wz + 72);
        const p = 1 - bonusFx.timer / 1.5;
        ctx.save();
        ctx.globalAlpha = Math.min(1, bonusFx.timer * 2);
        if (bonusFx.kind === 'frame') {
          drawSprite(ctx, assets.getHunter(bonusFx.hunterId), sp.x, sp.y - 26 - p * 22, 92, 92, { alpha: 0.9 });
        } else if (bonusFx.kind === 'fishbox') {
          drawSprite(ctx, assets.getProp('prop_fish'), sp.x, sp.y - 10 - Math.sin(p * Math.PI) * 55, 68, 68, { rot: p * 6 });
        } else if (bonusFx.kind === 'music') {
          ctx.font = '900 26px system-ui, sans-serif';
          ctx.fillStyle = '#0284C7';
          ctx.fillText('♪ ♫ ♬', sp.x - 28, sp.y - 20 - p * 45);
        } else if (bonusFx.kind === 'pillow') {
          ctx.font = '900 24px system-ui, sans-serif';
          ctx.fillStyle = '#15803D';
          ctx.fillText('Zzz...', sp.x + 12, sp.y - 25 - p * 40);
        }
        ctx.restore();
      }

      // Erupting spinning golden coins from 2x Golden Jackpot Blind-Box landings!
      for (let i = 0; i < coinEruptions.length; i++) {
        const c = coinEruptions[i];
        const a = Math.max(0, Math.min(1, c.life * 2.2));
        const spinX = Math.max(0.28, Math.abs(Math.cos(c.phase)));
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(c.x, c.y);
        ctx.scale(spinX, 1);
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(0, 1.5, c.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FDE047';
        ctx.strokeStyle = '#FFFBEB';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, c.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      juice.draw(ctx);
      ctx.restore();

      // 3. Clean Safe-Area Top HUD: Avatar + Score/Combo + CashOut + Sound, Zeigarnik Bar & Shield/Jackpot Strip!
      const topHudY = safe.top + 22;
      const soundX = Math.min(width - 32, safe.right - 22);
      avatarRect = { x: Math.max(12, safe.left), y: topHudY - 22, w: 44, h: 44 };

      // Top-left Eggy avatar switch button
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      ctx.arc(avatarRect.x + 22, topHudY, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = EGGY_INFO[selectedEggy].color;
      ctx.lineWidth = 3;
      ctx.stroke();
      drawSprite(ctx, assets.getEggy(selectedEggy, 'std'), avatarRect.x + 22, topHudY, 35, 35);
      ctx.restore();

      if (state !== 'gameover' && jumpsMade > 0) {
        cashOutRect = drawCashOutChip(ctx, soundX - 72, topHudY, '🏆结算', { w: 70, h: 28 });
      } else {
        cashOutRect = null;
      }

      // Crisp score (+ same-row compact combo pill when combo > 0) fitted cleanly between Avatar and CashOut/Sound!
      const scoreLeftBound = avatarRect.x + 52;
      const scoreRightBound = cashOutRect ? (soundX - 72 - 42) : (soundX - 34);
      const scoreCenter = (scoreLeftBound + scoreRightBound) * 0.5;

      ctx.save();
      ctx.textBaseline = 'middle';
      const scoreStr = String(score);
      ctx.font = '900 36px "PingFang SC", system-ui, sans-serif';
      const scoreW = ctx.measureText(scoreStr).width;

      if (combo > 0) {
        const comboStr = `🔥x${combo}`;
        ctx.font = '800 13px "PingFang SC", system-ui, sans-serif';
        const pillW = ctx.measureText(comboStr).width + 18;
        const gap = 8;
        const groupW = scoreW + gap + pillW;
        const startGroupX = Math.max(scoreLeftBound, Math.round(scoreCenter - groupW * 0.5));

        ctx.font = '900 36px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.lineWidth = 6;
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.strokeText(scoreStr, startGroupX, topHudY + 2);
        ctx.fillStyle = '#1E293B';
        ctx.fillText(scoreStr, startGroupX, topHudY + 2);

        drawBadge(ctx, Math.min(scoreRightBound - pillW * 0.5, startGroupX + scoreW + gap + pillW * 0.5), topHudY, comboStr, {
          bg: 'rgba(245, 158, 11, 0.92)', color: '#111827', border: '#FEF08A', fontSize: 13, h: 26, padX: 9,
        });
      } else {
        ctx.textAlign = 'center';
        ctx.lineWidth = 6;
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.strokeText(scoreStr, cashOutRect ? scoreCenter : width * 0.5, topHudY + 2);
        ctx.fillStyle = '#1E293B';
        ctx.fillText(scoreStr, cashOutRect ? scoreCenter : width * 0.5, topHudY + 2);
      }
      ctx.restore();

      const zeigY = safe.top + 53;
      const symW = Math.min(width - 24, bridge.getSymSafeWidth(zeigY, 12));
      drawZeigarnikBar(ctx, width * 0.5, zeigY, endlessGoal, score, {
        w: Math.min(272, symW),
        h: 21,
      });

      const bullStep = totalBullseyes % 5;
      const shieldStatus = fishSaveLeft > 0
        ? `🐟免死护盾×1 · 🎯靶心 ${bullStep}/5 召唤2倍黄金盒`
        : `🎯再中 ${5 - bullStep} 次靶心 → 充能🐟护盾+2倍黄金盒`;
      drawBadge(ctx, width * 0.5, safe.top + 79, shieldStatus, {
        bg: fishSaveLeft > 0 ? 'rgba(15, 23, 42, 0.80)' : 'rgba(30, 41, 59, 0.78)',
        color: fishSaveLeft > 0 ? '#FEF08A' : '#F8FAFC',
        border: fishSaveLeft > 0 ? '#FFD43B' : 'rgba(253, 224, 71, 0.55)',
        fontSize: 11.5,
        h: 22,
        padX: 10,
        maxWidth: Math.min(296, symW),
      });

      if (jumpsMade === 0 && (state === 'idle' || state === 'charging')) {
        const botMsg = state === 'charging' ? '🟢 光圈变绿对准盲盒 · 立刻松手!' : '👆 按住屏幕蓄力 · 光圈变绿松手!';
        drawBadge(ctx, width * 0.5, Math.min(height - 46, safe.bottom - 22), botMsg, {
          bg: 'rgba(15,23,42,0.74)', color: '#FFFFFF', fontSize: 14, h: 34, padX: 16,
        });
      }

      soundRect = drawSoundButton(ctx, soundX, topHudY, audio.muted);

      // 4. Result Card
      if (state === 'gameover') {
        const rk = getRank(score);
        resultBtns = drawResultCard(ctx, width, height, {
          title: '🎯 盲盒跳跳战报',
          scoreText: `${score} 分`,
          badge: maxCombo > 0 ? `${rk.badge} · 靶心x${maxCombo}` : rk.badge,
          subtitle: rk.sub,
          img: assets.getEggy(selectedEggy, 'pose'),
          accent: '#FFD43B',
          btnLabel: '再来一局',
        });
      }
    },
  };
}
