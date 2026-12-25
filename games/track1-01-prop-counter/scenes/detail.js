import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, HUNTERS, SURVIVORS } from '../../../shared/assets.js';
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
const MEDIUM_HUNTERS = ['clown', 'catgirl', 'stella', 'heather', 'eileen'];
const WAVE_BOSSES = [
  { id: 'clown', title: '惊魂小丑王' },
  { id: 'elephant', title: '疯象·莫比王' },
  { id: 'shenzhao', title: '赤焰·沈昭王' },
  { id: 'belinda', title: '魅影·画中女皇' },
  { id: 'liwen', title: '血月·礼温伯爵' },
  { id: 'raymond', title: '雷霆·雷蒙德王' },
];

// Vast Seamless Open Haunted Manor Estate (no cramped box cage!)
const WORLD_W = 3200;
const WORLD_H = 3200;
const HERO_START_X = 1600;
const HERO_START_Y = 1600;

// 5 Automatic Weapon Evolutions (tightened Lv.1-3 magnet so active roaming is required to collect & evolve!)
const WEAPON_LEVELS = [
  null,
  { lv: 1, xpReq: 0, count: 1, radius: 72, spin: 5.6, fishSize: 56, magnet: 60, flame: false, chainsaw: false, novaPeriod: 0, novaRadius: 0, banner: '' },
  { lv: 2, xpReq: 6, count: 2, radius: 80, spin: 7.1, fishSize: 58, magnet: 82, flame: false, chainsaw: false, novaPeriod: 0, novaRadius: 0, banner: '🐟×2 双持咸鱼!' },
  { lv: 3, xpReq: 16, count: 3, radius: 92, spin: 8.4, fishSize: 62, magnet: 108, flame: true, chainsaw: false, novaPeriod: 0, novaRadius: 0, banner: '🔥×3 烈焰风车!' },
  { lv: 4, xpReq: 30, count: 4, radius: 100, spin: 9.5, fishSize: 62, magnet: 145, flame: true, chainsaw: false, novaPeriod: 1.7, novaRadius: 176, banner: '🎧×4 电音雷环!' },
  { lv: 5, xpReq: 48, count: 6, radius: 112, spin: 11.8, fishSize: 64, magnet: 260, flame: true, chainsaw: true, novaPeriod: 1.05, novaRadius: 216, banner: '🌪️Lv.5 黄金咸鱼龙卷!' },
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function normAngle(a) {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function lerpAngle(a, b, k) {
  return a + normAngle(b - a) * k;
}

function tileHash(gx, gy) {
  const n = (Math.imul(gx, 73856093) ^ Math.imul(gy, 19349663)) >>> 0;
  return n;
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
    't1_mow',
    300,
    ['🌱割草学徒', '⚡旋风猎手', '🔥咸鱼剑圣', '💎暗夜无双', '👑惊魂收割神'],
  );

  const preloadSpecs = [
    ['props', 'prop_fish'],
    ['props', 'prop_headphones'],
    ['hunters', 'clown'],
    ['hunters', 'catgirl'],
    ['hunters', 'stella'],
    ['hunters', 'heather'],
    ['hunters', 'eileen'],
    ['hunters', 'elephant'],
    ['hunters', 'shenzhao'],
    ['hunters', 'belinda'],
    ['hunters', 'liwen'],
    ['hunters', 'raymond'],
    ['eggies', 'yellow_walk'], ['eggies', 'yellow_pose'], ['eggies', 'yellow_sit'], ['eggies', 'yellow_std'],
    ['eggies', 'red_run1'], ['eggies', 'red_cheer'], ['eggies', 'red_sit'], ['eggies', 'red_std'],
    ['eggies', 'pink_walk'], ['eggies', 'pink_pose'], ['eggies', 'pink_sit'], ['eggies', 'pink_std'],
    ['eggies', 'blue_walk'], ['eggies', 'blue_pose'], ['eggies', 'blue_sit'], ['eggies', 'blue_std'],
  ];
  for (let i = 0; i < SURVIVORS.length; i++) {
    preloadSpecs.push(['survivors', SURVIVORS[i].id]);
  }
  assets.preload(preloadSpecs);

  let W = 390;
  let H = 844;
  let layoutReady = false;
  let t = 0;

  const worldW = WORLD_W;
  const worldH = WORLD_H;
  let camX = HERO_START_X - 195;
  let camY = HERO_START_Y - 422;

  const WAVE_DURATION = 22.0;
  const MAX_HEARTS = 5;

  let phase = 'play'; // 'play' | 'ko' | 'result'
  let phaseTimer = 0;
  let started = false;
  let hasMoved = false;
  let elapsed = 0;
  let wave = 1;
  let waveTimer = 0;
  let waveBossSpawned = false;
  let awakeningTier = 0;
  let overdriveLv = 0;
  let voluntaryCashOut = false;

  // Hero & Weapon State
  let heroId = HERO_POOL.includes(progress.selectedEggy) ? progress.selectedEggy : 'yellow';
  let hero = { x: HERO_START_X, y: HERO_START_Y, angle: 0, speed: 0, flipX: false };
  let fishAngle = 0;
  let level = 1;
  let xp = 0;
  let hearts = MAX_HEARTS;
  let score = 0;
  let kills = 0;
  let bossesDefeated = 0;
  let chestsOpened = 0;
  let invulnTimer = 0;
  let chestFeverTimer = 0; // 3.5s Golden Whirlwind Fever from Airdrop Blind-Box Chest!
  let novaTimer = 1.7;
  let slapPitchStep = 0;
  let slapPitchDecay = 0;
  let gemPitchStep = 0;
  let gemPitchDecay = 0;
  let redFlash = 0;
  let levelFlash = 0;
  let lastKillerId = 'clown';

  // Spawners
  let minionSpawnAcc = 0;
  let hunterSpawnAcc = 0;
  let chestSpawnTimer = 8.5;

  // Flat entity arrays (zero per-frame closures / sorts / filters)
  const enemies = [];
  const gems = []; // { kind: 'gold'|'cyan'|'heart', x, y, vx, vy, val, magnetized, vacuum, bob }
  const chests = []; // { x, y, bob, age }
  const ragdolls = []; // { isHunter, id, x, y, vx, vy, rot, vrot, size, life, maxLife }
  const novas = []; // { x, y, r, maxR, life, maxLife, color }
  const hitTexts = []; // { x, y, spawnX, spawnY, born, vy, text, color, size, life }
  const bladePositions = Array.from({ length: 6 }, () => ({ x: 0, y: 0, ang: 0 }));

  // Touch / Pointer controls
  let pointerActive = false;
  let pointerId = null;
  let dragOrigin = { x: 0, y: 0 };
  let dragCurr = { x: 0, y: 0 };

  let soundRect = null;
  let cashOutRect = null;
  let resultBtnRect = null;
  let resultExtraBtnRect = null;

  function getEffOrbitRadius(cfg) {
    return cfg.radius + Math.min(24, awakeningTier * 3) + (chestFeverTimer > 0 ? 12 : 0);
  }

  function addScore(pts) {
    if (pts <= 0) return;
    score += pts;
    progress.score = Math.max(progress.score || 0, score);
    const gRes = endlessGoal.updateScore(score);
    const safe = bridge.getSafeRect();
    if (gRes.justBrokeBest) {
      audio.play('firework', 0.82, 1.15);
      juice.floatText(W * 0.5, safe.top + 92, `🏆 破最高纪录! ${score}分!`, '#FDE047', 21);
    } else if (gRes.leveledUp) {
      audio.play('win', 0.76, 1.18);
      juice.floatText(W * 0.5, safe.top + 92, `🎯 晋升 ${gRes.unlockedTitle}!`, '#38BDF8', 20);
    }
  }

  function syncCamera(immediate = false, dt = 0.016) {
    const safe = bridge.getSafeRect();
    const viewCenterY = (safe.top + 74 + safe.bottom) * 0.5;
    const targetX = clamp(hero.x - W * 0.5, 0, Math.max(0, worldW - W));
    const targetY = clamp(hero.y - viewCenterY, 0, Math.max(0, worldH - H));
    if (immediate) {
      camX = targetX;
      camY = targetY;
    } else {
      const k = 1 - Math.exp(-16 * dt);
      camX += (targetX - camX) * k;
      camY += (targetY - camY) * k;
    }
  }

  function spawnWorldText(wx, wy, text, color = '#FEF08A', size = 18) {
    for (let i = hitTexts.length - 1; i >= 0; i--) {
      const ht = hitTexts[i];
      if (t - ht.born < 0.09 && Math.hypot(ht.spawnX - wx, ht.spawnY - wy) < 26) {
        return;
      }
    }
    if (hitTexts.length >= 22) hitTexts.shift();
    hitTexts.push({ x: wx, y: wy, spawnX: wx, spawnY: wy, born: t, vy: -82, text, color, size, life: 0.60 });
  }

  function spawnGem(wx, wy, kind, val, scatter = true, outAng = null) {
    if (gems.length >= 130) {
      for (let i = 0; i < gems.length; i++) {
        if (gems[i].kind !== 'heart') {
          gems[i].val += val;
          gems[i].kind = 'cyan';
          return;
        }
      }
      return;
    }
    let sx = wx;
    let sy = wy;
    let ang = Math.random() * Math.PI * 2;
    let sp = scatter ? (52 + Math.random() * 68) : 0;
    if (scatter && outAng != null) {
      // Slap pops gems outward past the 72px fish orbit so players MUST move to vacuum them!
      ang = outAng + (Math.random() - 0.5) * 0.85;
      const dHero = Math.hypot(wx - hero.x, wy - hero.y);
      if (dHero < 82) {
        sx = hero.x + Math.cos(ang) * 82;
        sy = hero.y + Math.sin(ang) * 82;
      }
      sp = 150 + Math.random() * 85;
    }
    gems.push({
      kind,
      x: clamp(sx, 68, worldW - 68),
      y: clamp(sy, 68, worldH - 68),
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp,
      val,
      magnetized: false,
      vacuum: false,
      bob: Math.random() * Math.PI * 2,
    });
  }

  function pickPerimeterPoint(minDist = 195, maxDist = 330) {
    for (let tries = 0; tries < 14; tries++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = minDist + Math.random() * (maxDist - minDist);
      const px = hero.x + Math.cos(ang) * dist;
      const py = hero.y + Math.sin(ang) * dist;
      if (px >= 85 && px <= worldW - 85 && py >= 85 && py <= worldH - 85) {
        return { x: px, y: py };
      }
    }
    const fallbackAng = Math.random() * Math.PI * 2;
    return {
      x: clamp(hero.x + Math.cos(fallbackAng) * 240, 90, worldW - 90),
      y: clamp(hero.y + Math.sin(fallbackAng) * 240, 90, worldH - 90),
    };
  }

  function spawnAirdropChest() {
    if (chests.length >= 2) return;
    // Prefer spawning slightly ahead of movement direction (or random 240-340px ring) to reward active roaming!
    const baseAng = hero.speed > 10
      ? hero.angle + (Math.random() - 0.5) * 1.6
      : Math.random() * Math.PI * 2;
    const dist = 240 + Math.random() * 100;
    const cx = clamp(hero.x + Math.cos(baseAng) * dist, 150, worldW - 150);
    const cy = clamp(hero.y + Math.sin(baseAng) * dist, 150, worldH - 150);
    chests.push({
      x: cx,
      y: cy,
      bob: Math.random() * Math.PI * 2,
      age: 0,
    });
    audio.play('coin', 0.65, 1.32);
    const safe = bridge.getSafeRect();
    juice.floatText(W * 0.5, safe.top + 88, '🎁 空投狂暴盲盒已刷新!', '#FFD43B', 18);
  }

  function spawnMinion(customX, customY, forceHp1 = false) {
    if (enemies.length >= 64) return;
    const sInfo = SURVIVORS[Math.floor(Math.random() * SURVIVORS.length)];
    const pt = customX != null ? { x: customX, y: customY } : pickPerimeterPoint(185, 320);

    // From 8s onward, mix tough minions & scale HP gently with endless blood-moon waves!
    const toughChance = (!forceHp1 && elapsed >= 8.0)
      ? Math.min(0.88, 0.42 + wave * 0.10)
      : 0;
    const isTough = Math.random() < toughChance;
    const extraWaveHp = (!forceHp1 && isTough && wave >= 4) ? Math.min(4, Math.floor((wave - 2) * 0.5)) : 0;
    const hp = (isTough ? 2 : 1) + extraWaveHp;

    enemies.push({
      kind: 'minion',
      id: sInfo.id,
      title: sInfo.name,
      tough: isTough,
      x: pt.x,
      y: pt.y,
      hp,
      maxHp: hp,
      speed: (isTough ? 92 : 84) + Math.min(54, elapsed * 0.55 + wave * 3) + Math.random() * 16,
      hitR: isTough ? 23 : 20,
      drawSize: isTough ? 56 : 48,
      kbVx: 0,
      kbVy: 0,
      hitCd: 0,
      flash: 0,
      squash: 0,
      phase: Math.random() * Math.PI * 2,
      bonus: (isTough ? 45 : 25) + Math.min(40, (wave - 1) * 5),
      bossWave: 0,
      dashCd: 999,
      dashState: 'none',
      dashTimer: 0,
      dashMax: 0.75,
      dashLockX: 0,
      dashLockY: 0,
      dashTargetX: 0,
      dashTargetY: 0,
      dashDirX: 0,
      dashDirY: 0,
    });
  }

  function spawnMediumHunter() {
    if (enemies.length >= 64) return;
    const hid = MEDIUM_HUNTERS[Math.floor(Math.random() * MEDIUM_HUNTERS.length)];
    const pt = pickPerimeterPoint(210, 330);
    const hp = 4 + Math.min(10, Math.floor(wave * 1.1));
    enemies.push({
      kind: 'hunter',
      id: hid,
      title: hunterShort(hid),
      tough: true,
      x: pt.x,
      y: pt.y,
      hp,
      maxHp: hp,
      speed: 78 + Math.min(38, elapsed * 0.35 + wave * 2.5),
      hitR: 28,
      drawSize: 80,
      kbVx: 0,
      kbVy: 0,
      hitCd: 0,
      flash: 0,
      squash: 0,
      phase: Math.random() * Math.PI * 2,
      bonus: 150 + Math.min(150, (wave - 1) * 20),
      bossWave: 0,
      dashCd: 1.5 + Math.random() * 1.3,
      dashState: 'none',
      dashTimer: 0,
      dashMax: 0.75,
      dashLockX: 0,
      dashLockY: 0,
      dashTargetX: 0,
      dashTargetY: 0,
      dashDirX: 0,
      dashDirY: 0,
    });
  }

  function spawnWaveBoss(waveNum) {
    let activeBossCount = 0;
    for (let i = 0; i < enemies.length; i++) {
      if (enemies[i].kind === 'boss') activeBossCount++;
    }
    if (activeBossCount >= 2) return;

    const spec = WAVE_BOSSES[(waveNum - 1) % WAVE_BOSSES.length];
    const cycle = Math.floor((waveNum - 1) / WAVE_BOSSES.length);
    const prefix = cycle <= 0 ? '' : (cycle === 1 ? '魔化·' : `无双★${cycle}·`);
    const title = `${prefix}${spec.title}`;
    const hp = 18 + (waveNum - 1) * 8;
    const drawSize = waveNum % 2 === 0 ? 152 : 140;
    const bonus = 650 + (waveNum - 1) * 180;
    const pt = pickPerimeterPoint(225, 295);

    enemies.push({
      kind: 'boss',
      id: spec.id,
      title,
      tough: true,
      x: pt.x,
      y: pt.y,
      hp,
      maxHp: hp,
      speed: 70 + Math.min(24, waveNum * 2),
      hitR: 46,
      drawSize,
      kbVx: 0,
      kbVy: 0,
      hitCd: 0,
      flash: 0,
      squash: 0,
      phase: 0,
      bonus,
      bossWave: waveNum,
      dashCd: 1.8,
      dashState: 'none',
      dashTimer: 0,
      dashMax: 0.75,
      dashLockX: 0,
      dashLockY: 0,
      dashTargetX: 0,
      dashTargetY: 0,
      dashDirX: 0,
      dashDirY: 0,
    });
    audio.play('alarm', 0.85, 0.96);
    juice.punch(14, 0, 1, 0.028);
    juice.flash('#EF4444', 0.20, 0.09);
    juice.floatText(W * 0.5, H * 0.26, `👑 第${waveNum}波兽王 ${title} 来袭!`, '#FF595E', 22);
  }

  function advanceEndlessWave(fromBossKill = false) {
    const clearedWave = wave;
    wave++;
    waveTimer = 0;
    waveBossSpawned = false;
    awakeningTier++;
    hearts = Math.min(MAX_HEARTS, hearts + 1);
    invulnTimer = Math.max(invulnTimer, 0.95);
    levelFlash = 1.0;

    const waveBonus = (fromBossKill ? 280 : 180) + clearedWave * 75;
    addScore(waveBonus);

    // Shower of celebratory XP gems around Hero!
    const gemCount = 7;
    for (let g = 0; g < gemCount; g++) {
      const ang = (g * Math.PI * 2) / gemCount + 0.25;
      spawnGem(hero.x, hero.y, g % 2 === 0 ? 'cyan' : 'gold', g % 2 === 0 ? 3 : 2, true, ang);
    }

    novas.push({
      x: hero.x,
      y: hero.y,
      r: 22,
      maxR: 230,
      life: 0.44,
      maxLife: 0.44,
      color: '#FFD43B',
    });

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      const dx = e.x - hero.x;
      const dy = e.y - hero.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 210) {
        const push = e.kind === 'boss' ? 150 : 280;
        e.kbVx += (dx / d) * push;
        e.kbVy += (dy / d) * push;
      }
    }

    audio.play('win', 0.88, 1.08);
    audio.play('firework', 0.84, 1.05);
    juice.hitStop(0.052);
    juice.flash('#FEF08A', 0.24, 0.09);
    juice.punch(15, 0, -1, 0.030);
    juice.burst(hero.x - camX, hero.y - camY, 32, ['#FFD43B', '#38BDF8', '#FF7EB6', '#8CE99A'], 340, 7);
    juice.floatText(
      W * 0.5,
      H * 0.28,
      `🔥 杀穿第 ${clearedWave} 波兽潮! 生命+1 · 旋风攻速&暴击再觉醒!`,
      '#FFD43B',
      18,
    );
  }

  function buildRun() {
    phase = 'play';
    phaseTimer = 0;
    started = false;
    hasMoved = false;
    elapsed = 0;
    wave = 1;
    waveTimer = 0;
    waveBossSpawned = false;
    awakeningTier = 0;
    overdriveLv = 0;
    voluntaryCashOut = false;

    heroId = HERO_POOL.includes(progress.selectedEggy) ? progress.selectedEggy : 'yellow';
    hero.x = HERO_START_X;
    hero.y = HERO_START_Y;
    hero.angle = 0;
    hero.speed = 0;
    hero.flipX = false;

    fishAngle = -0.72;
    level = 1;
    xp = 0;
    hearts = MAX_HEARTS;
    score = 0;
    kills = 0;
    bossesDefeated = 0;
    chestsOpened = 0;
    invulnTimer = 0;
    chestFeverTimer = 0;
    novaTimer = 1.2;
    slapPitchStep = 0;
    slapPitchDecay = 0;
    gemPitchStep = 0;
    gemPitchDecay = 0;
    redFlash = 0;
    levelFlash = 0;
    lastKillerId = 'clown';

    minionSpawnAcc = 0;
    hunterSpawnAcc = 0;
    chestSpawnTimer = 8.5;

    enemies.length = 0;
    gems.length = 0;
    chests.length = 0;
    ragdolls.length = 0;
    novas.length = 0;
    hitTexts.length = 0;
    juice.clear();
    endlessGoal.reset();

    pointerActive = false;
    pointerId = null;

    syncCamera(true);

    // Surround Hero Eggy at (1600, 1600) with 6 juicy starter minions just outside Lv.1 72px fish orbit
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI * 2) / 6 - 0.32;
      const dist = (i === 0 || i === 3) ? 90 : (124 + (i % 2) * 18);
      spawnMinion(hero.x + Math.cos(ang) * dist, hero.y + Math.sin(ang) * dist, true);
    }
    // 2 sparkling starter gems at dist = 70px (outside Lv.1 60px magnet -> first movement step vacuums them right in!)
    const gemAngA = -Math.PI * 0.72;
    const gemAngB = -Math.PI * 0.28;
    spawnGem(hero.x + Math.cos(gemAngA) * 70, hero.y + Math.sin(gemAngA) * 70, 'gold', 1, false);
    spawnGem(hero.x + Math.cos(gemAngB) * 70, hero.y + Math.sin(gemAngB) * 70, 'gold', 1, false);
  }

  function checkLevelUp() {
    while (level < 5 && xp >= WEAPON_LEVELS[level + 1].xpReq) {
      level++;
      const cfg = WEAPON_LEVELS[level];
      levelFlash = 1.0;
      audio.playCombo('combo', level + 2, 0.86);
      if (level === 5) {
        audio.play('rocket', 0.88, 1.05);
        audio.play('win', 0.8, 1.12);
        juice.hitStop(0.05);
      } else {
        audio.play('pop', 0.78, 1.25);
        juice.hitStop(0.032);
      }
      juice.punch(level === 5 ? 16 : 10, 0, -1, level === 5 ? 0.032 : 0.02);
      juice.flash(level >= 4 ? '#38BDF8' : '#FEF08A', 0.20, 0.08);
      novas.push({
        x: hero.x,
        y: hero.y,
        r: 18,
        maxR: cfg.radius + 82,
        life: 0.42,
        maxLife: 0.42,
        color: level >= 4 ? '#38BDF8' : '#FFD43B',
      });
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        const dx = e.x - hero.x;
        const dy = e.y - hero.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 175) {
          const push = e.kind === 'boss' ? 140 : 250;
          e.kbVx += (dx / d) * push;
          e.kbVy += (dy / d) * push;
        }
      }
      juice.floatText(W * 0.5, H * 0.30, cfg.banner, level === 5 ? '#FFD43B' : '#FEF08A', level === 5 ? 27 : 24);
    }

    // Infinite Overdrive Awakenings beyond Lv.5 so XP gems stay rewarding forever!
    while (level >= 5 && xp >= 48 + (overdriveLv + 1) * 26) {
      overdriveLv++;
      levelFlash = 1.0;
      chestFeverTimer = Math.max(chestFeverTimer, 2.2);
      addScore(220);
      audio.play('combo', 0.84, 1.25);
      audio.play('rocket', 0.76, 1.14);
      juice.hitStop(0.038);
      juice.punch(11, 0, -1, 0.022);
      novas.push({
        x: hero.x,
        y: hero.y,
        r: 20,
        maxR: 228,
        life: 0.38,
        maxLife: 0.38,
        color: '#FDE047',
      });
      juice.floatText(W * 0.5, H * 0.32, `⚡ 黄金龙卷超频 ★${overdriveLv}! +220`, '#FDE047', 22);
    }
  }

  function damageEnemy(idx, dmg, outAng, isNova = false, hitWx = null, hitWy = null, bladeAng = 0, isCrit = false) {
    const e = enemies[idx];
    if (!e) return;

    const wasLunging = e.dashState === 'lunge';
    e.hp -= dmg;
    e.flash = 0.14;
    e.squash = 1.0;
    e.hitCd = wasLunging ? 0.30 : (e.kind === 'boss' ? 0.16 : 0.20);

    // Super-armor during anti-AFK lunge so stationary Lv.1 fish cannot trivially bounce chargers away!
    const rawKb = e.kind === 'boss' ? (isNova ? 135 : 95) : (isNova ? 270 : 230);
    const kbPower = wasLunging ? rawKb * 0.12 : (e.dashState === 'telegraph' ? rawKb * 0.28 : rawKb);
    e.kbVx = Math.cos(outAng) * kbPower;
    e.kbVy = Math.sin(outAng) * kbPower;

    // Razor anime cross-slash spark right at blade contact!
    const sx = (hitWx != null ? hitWx : e.x) - camX;
    const sy = (hitWy != null ? hitWy : e.y) - camY;
    juice.slash(sx, sy, isNova ? outAng : (bladeAng + 1.57), isCrit ? 82 : (isNova ? 54 : 64), isCrit ? '#FDE047' : '#FEF08A', isCrit ? 8 : 6);

    slapPitchStep = Math.min(9, slapPitchStep + 1);
    slapPitchDecay = 0.58;
    audio.playCombo(isNova ? 'crack' : 'fish_slap', slapPitchStep, isCrit ? 0.84 : 0.74);

    if (e.hp > 0) {
      juice.punch(e.kind === 'boss' ? 5 : 3.2, Math.cos(outAng), Math.sin(outAng), 0.006);
      const hitLabel = wasLunging ? '⚡闪避反击!' : (isCrit ? `💥暴击-${dmg}!` : (isNova ? '⚡啪!' : '啪!'));
      spawnWorldText(e.x, e.y - e.drawSize * 0.45, hitLabel, wasLunging ? '#38BDF8' : (isCrit ? '#FFD43B' : '#FEF08A'), isCrit ? 19 : 17);
      return;
    }

    // Enemy defeated!
    kills++;
    const dodgeBonus = wasLunging ? 60 : 0;
    const killedBossWave = e.kind === 'boss' ? e.bossWave : 0;
    addScore(e.bonus + dodgeBonus);

    if (e.kind === 'boss') {
      bossesDefeated++;
      audio.play('rocket', 0.92, 1.04);
      audio.play('firework', 0.88, 1.0);
      audio.play('slam', 0.88, 1.06);
      juice.hitStop(0.06);
      juice.flash('#FEF08A', 0.26, 0.09);
      juice.punch(18, Math.cos(outAng), Math.sin(outAng), 0.035);
      juice.slash(e.x - camX, e.y - camY, outAng + 0.4, 118, '#FFD43B', 9);
      juice.burst(e.x - camX, e.y - camY, 36, ['#FFD43B', '#38BDF8', '#FF7EB6', '#FFFFFF'], 360, 8);
      juice.floatText(W * 0.5, H * 0.36, `💥 轰飞${e.title}! +${e.bonus}`, '#FFD43B', 25);

      const side = Math.cos(outAng) >= 0 ? 1 : -1;
      ragdolls.push({
        isHunter: true,
        id: e.id,
        x: e.x,
        y: e.y,
        vx: side * 310,
        vy: -690,
        rot: 0,
        vrot: side * 15,
        size: e.drawSize,
        life: 1.35,
        maxLife: 1.35,
      });

      for (let g = 0; g < 7; g++) {
        spawnGem(e.x, e.y, g % 2 === 0 ? 'cyan' : 'gold', g % 2 === 0 ? 3 : 2, true, outAng);
      }
      if (hearts < MAX_HEARTS) {
        spawnGem(e.x, e.y, 'heart', 1, true, outAng);
      }
    } else if (e.kind === 'hunter') {
      audio.play('slam', 0.80, 1.05);
      juice.hitStop(0.038);
      juice.punch(11, Math.cos(outAng), Math.sin(outAng), 0.020);
      juice.burst(e.x - camX, e.y - camY, 14, ['#FFD43B', '#FF595E', '#FFFFFF'], 250, 6);
      const tag = wasLunging ? `⚡反杀+${e.bonus + dodgeBonus}` : `+${e.bonus}`;
      spawnWorldText(e.x, e.y - 28, tag, wasLunging ? '#38BDF8' : '#FFD43B', 19);

      if (ragdolls.length < 26) {
        ragdolls.push({
          isHunter: true,
          id: e.id,
          x: e.x,
          y: e.y,
          vx: Math.cos(outAng) * 440,
          vy: Math.sin(outAng) * 440 - 180,
          rot: 0,
          vrot: (Math.cos(outAng) >= 0 ? 1 : -1) * 14,
          size: e.drawSize,
          life: 0.72,
          maxLife: 0.72,
        });
      }
      spawnGem(e.x, e.y, 'cyan', 3, true, outAng);
      spawnGem(e.x + 12, e.y - 10, 'gold', 1, true, outAng);
      if (hearts < MAX_HEARTS && Math.random() < 0.28) {
        spawnGem(e.x, e.y, 'heart', 1, true, outAng);
      }
    } else {
      juice.punch(3.5, Math.cos(outAng), Math.sin(outAng), 0.006);
      if (kills % 4 === 0 || e.tough) {
        juice.burst(e.x - camX, e.y - camY, 8, ['#A855F7', '#FFD43B', '#FFFFFF'], 195, 5);
      }
      if (ragdolls.length < 26) {
        ragdolls.push({
          isHunter: false,
          id: e.id,
          x: e.x,
          y: e.y,
          vx: Math.cos(outAng) * 380,
          vy: Math.sin(outAng) * 380 - 130,
          rot: 0,
          vrot: (Math.cos(outAng) >= 0 ? 1 : -1) * 16,
          size: e.drawSize,
          life: 0.45,
          maxLife: 0.45,
        });
      }
      spawnGem(e.x, e.y, e.tough ? 'cyan' : 'gold', e.tough ? 2 : 1, true, outAng);
    }

    enemies[idx] = enemies[enemies.length - 1];
    enemies.pop();

    // Defeating the current wave's Boss immediately triggers seamless Wave N+1 breakthrough!
    if (killedBossWave > 0 && killedBossWave === wave) {
      advanceEndlessWave(true);
    }
  }

  function triggerLightningNova() {
    const cfg = WEAPON_LEVELS[level];
    const baseRadius = cfg.novaRadius > 0 ? cfg.novaRadius : (awakeningTier >= 2 ? 156 : 0);
    if (baseRadius <= 0) return;
    const effNovaR = baseRadius + Math.min(60, awakeningTier * 8);
    const novaDmg = (level === 5 ? 2 : 1) + Math.floor(awakeningTier / 2);

    novas.push({
      x: hero.x,
      y: hero.y,
      r: 22,
      maxR: effNovaR,
      life: 0.34,
      maxLife: 0.34,
      color: (level === 5 || awakeningTier >= 3) ? '#FDE047' : '#38BDF8',
    });

    let hitAny = false;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const dx = e.x - hero.x;
      const dy = e.y - hero.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= effNovaR + e.hitR) {
        hitAny = true;
        const ang = dist > 1 ? Math.atan2(dy, dx) : 0;
        damageEnemy(i, novaDmg, ang, true, e.x, e.y, ang, false);
      }
    }
    if (hitAny) {
      audio.play('combo', 0.65, level === 5 ? 1.32 : 1.18);
      juice.punch(level === 5 ? 7 : 4, 0, -1, 0.012);
    }
  }

  function collectChest(idx) {
    const c = chests[idx];
    if (!c) return;
    const cxScreen = c.x - camX;
    const cyScreen = c.y - camY;
    chests.splice(idx, 1);

    chestsOpened++;
    addScore(220);
    chestFeverTimer = 3.5;
    levelFlash = 1.0;

    // Full-Map Gem Vacuum! Every dropped XP gem across the 3200x3200 manor rockets to Hero!
    for (let i = 0; i < gems.length; i++) {
      gems[i].magnetized = true;
      gems[i].vacuum = true;
    }
    for (let k = 0; k < 4; k++) {
      spawnGem(c.x, c.y, k % 2 === 0 ? 'cyan' : 'gold', 2, true);
      gems[gems.length - 1].magnetized = true;
      gems[gems.length - 1].vacuum = true;
    }

    audio.play('firework', 0.88, 1.08);
    audio.play('win', 0.80, 1.15);
    audio.play('rocket', 0.82, 1.1);
    juice.hitStop(0.05);
    juice.flash('#FEF08A', 0.25, 0.09);
    juice.punch(14, 0, -1, 0.028);
    juice.slash(cxScreen, cyScreen, 0.35, 96, '#FFD43B', 8);
    juice.burst(cxScreen, cyScreen, 28, ['#FFD43B', '#38BDF8', '#FF7EB6', '#FFFFFF'], 320, 7);
    novas.push({
      x: c.x,
      y: c.y,
      r: 20,
      maxR: 185,
      life: 0.38,
      maxLife: 0.38,
      color: '#FFD43B',
    });
    juice.floatText(W * 0.5, H * 0.31, '🎁 狂暴磁铁盲盒! 全图吸金+黄金旋风!', '#FFD43B', 21);
  }

  function handleHeroDamaged(attacker) {
    const wasDashHit = attacker && attacker.dashState === 'lunge';
    hearts = Math.max(0, hearts - 1);
    invulnTimer = 1.45;
    redFlash = 1.0;
    if (attacker && attacker.kind !== 'minion') {
      lastKillerId = attacker.id;
      if (attacker.dashState !== 'none') {
        attacker.dashState = 'none';
        attacker.dashCd = 2.8;
      }
    }

    audio.play('slam', 0.88, 0.92);
    audio.play('boing', 0.8, 0.82);
    juice.hitStop(0.048);
    juice.flash('#EF4444', 0.28, 0.09);
    juice.punch(15, 0, 1, 0.028);
    juice.slash(hero.x - camX, hero.y - camY, 0.5, 78, '#FF595E', 7);

    novas.push({
      x: hero.x,
      y: hero.y,
      r: 16,
      maxR: 165,
      life: 0.35,
      maxLife: 0.35,
      color: '#FF595E',
    });

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      const dx = e.x - hero.x;
      const dy = e.y - hero.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 185) {
        const push = e.kind === 'boss' ? 190 : 340;
        e.kbVx = (dx / d) * push;
        e.kbVy = (dy / d) * push;
      }
    }

    if (hearts <= 0) {
      voluntaryCashOut = false;
      phase = 'ko';
      phaseTimer = 0;
      pointerActive = false;
      audio.play('fail', 0.88, 0.92);
      juice.floatText(W * 0.5, H * 0.42, '💥 护心耗尽! 战绩结算中...', '#FF595E', 23);
    } else {
      const msg = wasDashHit ? '⚠️ 被冲锋撞中! -1❤️ 走位闪避!' : '💔 震退护体! -1❤️';
      spawnWorldText(hero.x, hero.y - 44, msg, '#FF595E', 19);
    }
  }

  function computeEnding() {
    const snap = endlessGoal.getSnapshot(score);
    const rankLabel = snap.tier > 0 ? snap.currentRank : '🌱割草学徒';
    if (hearts <= 0 && !voluntaryCashOut) {
      return {
        title: `🐟 ${rankLabel} · 血月惜败`,
        badge: `🌙 杀至第 ${wave} 波 · 爽割 ${kills} 怪 · 斩 ${bossesDefeated} 王`,
        subtitle: `最高纪录 ${endlessGoal.best} 分 · 差 ${snap.remain} 分晋升 ${snap.nextTitle}!`,
        img: assets.getHunter(lastKillerId),
        accent: '#FF595E',
      };
    }
    if (wave >= 4 || bossesDefeated >= 2) {
      return {
        title: `🌪️ ${rankLabel}`,
        badge: `👑 杀至第 ${wave} 波 · 连斩 ${bossesDefeated} 王 · 狂割 ${kills} 怪!`,
        subtitle: `最高纪录 ${endlessGoal.best} 分 · 再拿 ${snap.remain} 分冲击 ${snap.nextTitle}!`,
        img: assets.getEggy(heroId, 'pose'),
        accent: '#FFD43B',
      };
    }
    if (level >= 4 || bossesDefeated >= 1) {
      return {
        title: `🎧 ${rankLabel}`,
        badge: `🔥 第 ${wave} 波兽潮 · Lv.${level} 风车爽割 ${kills} 怪!`,
        subtitle: `再差 ${snap.remain} 分晋升 ${snap.nextTitle} · 点继续割草接着爽!`,
        img: assets.getProp('prop_fish'),
        accent: '#38BDF8',
      };
    }
    return {
      title: `🥚 ${rankLabel}`,
      badge: `🌙 无尽割草第 ${wave} 波 · 已击退 ${kills} 怪!`,
      subtitle: `差 ${snap.remain} 分晋升 ${snap.nextTitle} · 游走吃宝石觉醒黄金龙卷!`,
      img: assets.getEggy(heroId, 'pose'),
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
    if (!started && elapsed === 0 && (Math.abs(w - prevW) > 1 || Math.abs(h - prevH) > 1)) {
      buildRun();
      return;
    }
    hero.x = clamp(hero.x, 80, worldW - 80);
    hero.y = clamp(hero.y, 80, worldH - 80);
    syncCamera(true);
  }

  function update(dt) {
    if (!layoutReady) layout(W, H);
    t += dt;
    redFlash = Math.max(0, redFlash - dt * 2.4);
    levelFlash = Math.max(0, levelFlash - dt * 2.2);
    if (slapPitchDecay > 0) {
      slapPitchDecay -= dt;
      if (slapPitchDecay <= 0) slapPitchStep = 0;
    }
    if (gemPitchDecay > 0) {
      gemPitchDecay -= dt;
      if (gemPitchDecay <= 0) gemPitchStep = 0;
    }
    juice.update(dt);

    // Hitstop freeze-frame scaling for crisp heavy blade impacts!
    const simDt = juice.consumeDt(dt);

    for (let i = novas.length - 1; i >= 0; i--) {
      const nv = novas[i];
      nv.life -= dt;
      if (nv.life <= 0) {
        novas[i] = novas[novas.length - 1];
        novas.pop();
        continue;
      }
      const p = 1 - nv.life / nv.maxLife;
      nv.r = 16 + (nv.maxR - 16) * (1 - (1 - p) * (1 - p));
    }

    for (let i = hitTexts.length - 1; i >= 0; i--) {
      const ht = hitTexts[i];
      ht.life -= dt;
      if (ht.life <= 0) {
        hitTexts[i] = hitTexts[hitTexts.length - 1];
        hitTexts.pop();
        continue;
      }
      ht.y += ht.vy * dt;
      ht.vy *= Math.exp(-5.0 * dt);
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
      rg.vy += 420 * simDt;
      rg.rot += rg.vrot * simDt;
    }

    if (phase === 'ko') {
      phaseTimer += dt;
      const cfg = WEAPON_LEVELS[level];
      fishAngle += cfg.spin * dt;
      if (phaseTimer >= 1.15) {
        phase = 'result';
        phaseTimer = 0;
      }
      return;
    }

    if (phase !== 'play') return;

    const cfg = WEAPON_LEVELS[level];

    // --- 1-Finger Steering (Floating Joystick + Direct Finger Follow) ---
    let inX = 0;
    let inY = 0;
    let moving = false;

    if (pointerActive) {
      const dx = dragCurr.x - dragOrigin.x;
      const dy = dragCurr.y - dragOrigin.y;
      const dragDist = Math.hypot(dx, dy);
      const heroScreenX = hero.x - camX;
      const heroScreenY = hero.y - camY;
      const toFingerX = dragCurr.x - heroScreenX;
      const toFingerY = dragCurr.y - heroScreenY;
      const toFingerDist = Math.hypot(toFingerX, toFingerY);

      if (dragDist > 5) {
        inX = dx / dragDist;
        inY = dy / dragDist;
        moving = true;
        started = true;
        hasMoved = true;
        if (dragDist > 48) {
          dragOrigin.x = dragCurr.x - inX * 48;
          dragOrigin.y = dragCurr.y - inY * 48;
        }
      } else if (toFingerDist > 12) {
        inX = toFingerX / toFingerDist;
        inY = toFingerY / toFingerDist;
        moving = true;
        started = true;
        hasMoved = true;
      }
    }

    const feverSpeedBoost = chestFeverTimer > 0 ? 1.16 : 1.0;
    const moveMaxSpeed = (266 + (level - 1) * 13 + Math.min(24, awakeningTier * 3)) * feverSpeedBoost;
    if (moving) {
      const desired = Math.atan2(inY, inX);
      hero.angle = lerpAngle(hero.angle, desired, 1 - Math.exp(-24 * simDt));
      hero.speed = moveMaxSpeed;
      if (Math.abs(inX) > 0.14) hero.flipX = inX < 0;
    } else {
      hero.speed = 0;
    }

    if (hero.speed > 0) {
      hero.x = clamp(hero.x + Math.cos(hero.angle) * hero.speed * simDt, 82, worldW - 82);
      hero.y = clamp(hero.y + Math.sin(hero.angle) * hero.speed * simDt, 82, worldH - 82);
    }

    // Active Roaming Bonus (+30%) + Blind-Box Fever (+42%) + Endless Wave Awakening Spin Scaling!
    const moveSpinMult = hero.speed > 10 ? 1.30 : 1.0;
    const feverSpinMult = chestFeverTimer > 0 ? 1.42 : 1.0;
    const awakenSpinMult = 1 + Math.min(0.85, awakeningTier * 0.11);
    fishAngle += cfg.spin * moveSpinMult * feverSpinMult * awakenSpinMult * simDt;

    syncCamera(false, simDt);

    const effRadius = getEffOrbitRadius(cfg);
    for (let k = 0; k < cfg.count; k++) {
      const ang = fishAngle + (k * Math.PI * 2) / cfg.count;
      bladePositions[k].ang = ang;
      bladePositions[k].x = hero.x + Math.cos(ang) * effRadius;
      bladePositions[k].y = hero.y + Math.sin(ang) * effRadius;
    }

    if (!started) return;

    elapsed += simDt;
    waveTimer += simDt;
    invulnTimer = Math.max(0, invulnTimer - simDt);
    chestFeverTimer = Math.max(0, chestFeverTimer - simDt);

    // Every 10s, airdrop a Golden Blind-Box Magnet Chest 240-340px away!
    chestSpawnTimer -= simDt;
    if (chestSpawnTimer <= 0) {
      chestSpawnTimer = 10.0;
      spawnAirdropChest();
    }
    for (let i = chests.length - 1; i >= 0; i--) {
      chests[i].age += simDt;
      if (Math.hypot(hero.x - chests[i].x, hero.y - chests[i].y) <= 46) {
        collectChest(i);
      }
    }

    // Auto-pulsing Headphones / Wave-Awakened Electric Shockwave Nova!
    const effNovaPeriod = cfg.novaPeriod > 0
      ? Math.max(0.68, cfg.novaPeriod - awakeningTier * 0.08)
      : (awakeningTier >= 2 ? 1.85 : 0);
    if (effNovaPeriod > 0) {
      novaTimer -= simDt;
      if (novaTimer <= 0) {
        novaTimer = effNovaPeriod;
        triggerLightningNova();
      }
    }

    // --- Endless Blood-Moon Wave Spawners & Every ~22s Wave Boss Cycle ---
    const minionRate = elapsed < 8 ? 2.5 : Math.min(8.2, 3.8 + wave * 0.65);
    minionSpawnAcc += simDt * minionRate;
    while (minionSpawnAcc >= 1) {
      minionSpawnAcc -= 1;
      spawnMinion();
    }

    if (elapsed >= 3.2) {
      const hunterRate = Math.min(1.65, 0.45 + wave * 0.18);
      hunterSpawnAcc += simDt * hunterRate;
      while (hunterSpawnAcc >= 1) {
        hunterSpawnAcc -= 1;
        spawnMediumHunter();
      }
    }

    if (!waveBossSpawned && waveTimer >= 14.0) {
      waveBossSpawned = true;
      spawnWaveBoss(wave);
    }

    // Surviving the 22s wave seamlessly breaks through to Wave N+1 (NEVER stops the game!)
    if (waveTimer >= WAVE_DURATION) {
      advanceEndlessWave(false);
    }

    // --- Update Enemies + Anti-AFK Red Telegraph Lunge + Salted-Fish Blade Collisions ---
    const bladeHitR = cfg.fishSize * 0.47;
    const baseBladeDmg = (cfg.chainsaw ? 2 : 1) + (chestFeverTimer > 0 ? 1 : 0) + Math.floor((awakeningTier + 1) / 2);
    const critChance = Math.min(0.55, awakeningTier * 0.12 + (chestFeverTimer > 0 ? 0.20 : 0));
    const kbDecay = Math.exp(-8.5 * simDt);

    let activeTelegraphs = 0;
    for (let i = 0; i < enemies.length; i++) {
      if (enemies[i].dashState !== 'none') activeTelegraphs++;
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (!e) continue;
      if (e.hitCd > 0) e.hitCd -= simDt;
      if (e.flash > 0) e.flash -= dt;
      if (e.squash > 0) e.squash = Math.max(0, e.squash - dt * 7.5);

      const toHeroX = hero.x - e.x;
      const toHeroY = hero.y - e.y;
      const distHero = Math.hypot(toHeroX, toHeroY) || 1;

      // Recycle enemies that fell very far behind (> 680px) in the vast 3200x3200 manor so pressure stays lively!
      if (e.kind === 'minion' && distHero > 680) {
        const pt = pickPerimeterPoint(210, 320);
        e.x = pt.x;
        e.y = pt.y;
        continue;
      }

      // Anti-AFK Red Telegraph Dash / Lunge on Hunters & Bosses within 260px!
      if (e.kind !== 'minion') {
        if (e.dashState === 'none') {
          e.dashCd -= simDt;
          if (e.dashCd <= 0 && distHero <= 260 && distHero >= 52 && activeTelegraphs < 2) {
            activeTelegraphs++;
            const ux = toHeroX / distHero;
            const uy = toHeroY / distHero;
            const lungeLen = Math.min(320, distHero + 84);
            e.dashDirX = ux;
            e.dashDirY = uy;
            e.dashLockX = hero.x;
            e.dashLockY = hero.y;
            e.dashTargetX = clamp(e.x + ux * lungeLen, 70, worldW - 70);
            e.dashTargetY = clamp(e.y + uy * lungeLen, 70, worldH - 70);
            e.dashMax = 0.75;
            e.dashTimer = 0.75;
            e.dashState = 'telegraph';
            audio.play('alarm', 0.48, e.kind === 'boss' ? 0.96 : 1.28);
            spawnWorldText(e.x, e.y - e.drawSize * 0.52, '⚠️ 冲锋突袭!', '#FF595E', 16);
          }
        } else if (e.dashState === 'telegraph') {
          e.dashTimer -= simDt;
          e.x += e.kbVx * simDt * 0.35;
          e.y += e.kbVy * simDt * 0.35;
          if (e.dashTimer <= 0) {
            e.dashState = 'lunge';
            const totalSpan = Math.hypot(e.dashTargetX - e.x, e.dashTargetY - e.y);
            if (totalSpan > 8) {
              e.dashDirX = (e.dashTargetX - e.x) / totalSpan;
              e.dashDirY = (e.dashTargetY - e.y) / totalSpan;
            }
            e.dashTimer = clamp(totalSpan / 440, 0.35, 0.75);
            audio.play('rocket', 0.52, 1.32);
          }
        } else if (e.dashState === 'lunge') {
          e.dashTimer -= simDt;
          e.x += e.dashDirX * 440 * simDt + e.kbVx * simDt;
          e.y += e.dashDirY * 440 * simDt + e.kbVy * simDt;
          if (e.dashTimer <= 0) {
            e.dashState = 'none';
            e.dashCd = (e.kind === 'boss' ? 2.4 : 3.0) + Math.random() * 1.2;
          }
        }
      }

      if (e.dashState === 'none') {
        e.x += (toHeroX / distHero) * e.speed * simDt + e.kbVx * simDt;
        e.y += (toHeroY / distHero) * e.speed * simDt + e.kbVy * simDt;
      }
      e.kbVx *= kbDecay;
      e.kbVy *= kbDecay;
      e.x = clamp(e.x, 54, worldW - 54);
      e.y = clamp(e.y, 54, worldH - 54);

      // Check orbiting Salted-Fish blades!
      let killed = false;
      if (e.hitCd <= 0) {
        for (let k = 0; k < cfg.count; k++) {
          const bp = bladePositions[k];
          const bDist = Math.hypot(e.x - bp.x, e.y - bp.y);
          if (bDist <= bladeHitR + e.hitR) {
            const outAng = Math.atan2(e.y - hero.y, e.x - hero.x);
            const prevLen = enemies.length;
            const isCrit = critChance > 0 && Math.random() < critChance;
            const hitDmg = isCrit ? baseBladeDmg + Math.max(1, Math.ceil(baseBladeDmg * 0.5)) : baseBladeDmg;
            damageEnemy(i, hitDmg, outAng, false, bp.x, bp.y, bp.ang, isCrit);
            killed = enemies.length < prevLen;
            break;
          }
        }
      }
      if (killed) continue;

      // Check Hero body collision
      const afterDist = Math.hypot(hero.x - e.x, hero.y - e.y);
      const hitReach = e.dashState === 'lunge' ? (20 + e.hitR * 0.68) : (16 + e.hitR * 0.58);
      if (invulnTimer <= 0 && afterDist <= hitReach) {
        handleHeroDamaged(e);
        if (phase !== 'play') return;
      }
    }

    // --- Auto-Magnetize XP Gems & Full-Map Chest Vacuum ---
    const gemDragDecay = Math.exp(-7.0 * simDt);
    const effMagnet = chestFeverTimer > 0 ? Math.max(cfg.magnet, 240) : cfg.magnet;
    for (let i = gems.length - 1; i >= 0; i--) {
      const g = gems[i];
      g.x += g.vx * simDt;
      g.y += g.vy * simDt;
      g.vx *= gemDragDecay;
      g.vy *= gemDragDecay;

      const dx = hero.x - g.x;
      const dy = hero.y - g.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (dist <= effMagnet) {
        g.magnetized = true;
      }
      if (g.magnetized) {
        const pullSp = g.vacuum ? 880 : (level === 5 ? 640 : 480);
        g.x += (dx / dist) * pullSp * simDt;
        g.y += (dy / dist) * pullSp * simDt;
      }

      if (dist <= 28) {
        if (g.kind === 'heart') {
          if (hearts < MAX_HEARTS) hearts++;
          addScore(80);
          audio.play('win', 0.65, 1.25);
          spawnWorldText(hero.x, hero.y - 36, '❤️ +1 护心!', '#FF7EB6', 19);
        } else {
          xp += g.val;
          addScore(g.val * 15);
          gemPitchStep = Math.min(9, gemPitchStep + 1);
          gemPitchDecay = 0.6;
          audio.playCombo('coin', gemPitchStep, 0.56);
          checkLevelUp();
        }
        gems[i] = gems[gems.length - 1];
        gems.pop();
      }
    }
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
        phase = 'result';
        pointerActive = false;
        pointerId = null;
        audio.play('win', 0.72, 1.12);
        return;
      }
      if (phase === 'play') {
        pointerActive = true;
        pointerId = pt.id;
        dragOrigin.x = pt.x;
        dragOrigin.y = pt.y;
        dragCurr.x = pt.x;
        dragCurr.y = pt.y;
        started = true;
      }
    } else if (type === 'pointermove') {
      if (pointerActive && (pointerId === null || pt.id === pointerId)) {
        dragCurr.x = pt.x;
        dragCurr.y = pt.y;
      }
    } else if (type === 'pointerup' || type === 'pointercancel') {
      if (pointerId === null || pt.id === pointerId) {
        pointerActive = false;
        pointerId = null;
      }
    }
  }

  function drawArena(ctx, w, h) {
    drawCachedBg(ctx, w, h, '#0b091c', '#0c0a1e', '#14112d');

    ctx.save();
    ctx.translate(-camX, -camY);

    // 1. Procedural Moonlit Manor Flagstones & Mossy Cobble Patches (culled strictly to viewport!)
    const tile = 64;
    const gx0 = Math.max(0, Math.floor(camX / tile));
    const gx1 = Math.min(Math.floor(worldW / tile), Math.ceil((camX + w) / tile));
    const gy0 = Math.max(0, Math.floor(camY / tile));
    const gy1 = Math.min(Math.floor(worldH / tile), Math.ceil((camY + h) / tile));

    for (let gy = gy0; gy <= gy1; gy++) {
      const py = gy * tile;
      const rowShift = (gy & 1) * 32;
      for (let gx = gx0; gx <= gx1; gx++) {
        const px = gx * tile;
        const hVal = tileHash(gx, gy);
        const variant = hVal & 7;

        if (variant === 0 || variant === 3) {
          ctx.fillStyle = variant === 0 ? 'rgba(30, 27, 75, 0.42)' : 'rgba(15, 23, 42, 0.36)';
          roundRectPath(ctx, px + 3 + (rowShift ? 0 : 2), py + 3, tile - 6, tile - 6, 8);
          ctx.fill();
        } else if (variant === 5) {
          // Subtle moonlit mossy cobble patch
          ctx.fillStyle = 'rgba(20, 83, 45, 0.16)';
          ctx.beginPath();
          ctx.ellipse(px + 32, py + 32, 22, 14, (hVal % 5) * 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(52, 211, 153, 0.06)';
          ctx.beginPath();
          ctx.arc(px + 25, py + 29, 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Crisp flagstone grout lines for instant high-speed motion parallax!
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let gy = gy0; gy <= gy1; gy++) {
      const py = gy * tile;
      ctx.moveTo(camX, py);
      ctx.lineTo(camX + w, py);
      const shift = (gy & 1) * 32;
      for (let gx = gx0; gx <= gx1; gx++) {
        const vx = gx * tile + shift;
        ctx.moveTo(vx, py);
        ctx.lineTo(vx, py + tile);
      }
    }
    ctx.stroke();

    // 2. Haunted Glowing Floor Runes & Moonlit Lantern Pillars every 320px across the 3200x3200 manor!
    const sector = 320;
    const sx0 = Math.max(0, Math.floor((camX - 80) / sector));
    const sx1 = Math.min(Math.floor(worldW / sector) - 1, Math.floor((camX + w + 80) / sector));
    const sy0 = Math.max(0, Math.floor((camY - 80) / sector));
    const sy1 = Math.min(Math.floor(worldH / sector) - 1, Math.floor((camY + h + 80) / sector));

    for (let sy = sy0; sy <= sy1; sy++) {
      for (let sx = sx0; sx <= sx1; sx++) {
        const lx = sx * sector + 160;
        const ly = sy * sector + 160;
        if ((sx + sy) % 2 === 0) {
          // Haunted glowing arcane manor floor rune
          const pulse = 0.13 + Math.sin(t * 2.6 + sx + sy) * 0.04;
          ctx.strokeStyle = `rgba(168, 85, 247, ${pulse.toFixed(3)})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(lx, ly, 54, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(56, 189, 248, ${(pulse * 0.85).toFixed(3)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(lx, ly - 36);
          ctx.lineTo(lx + 36, ly);
          ctx.lineTo(lx, ly + 36);
          ctx.lineTo(lx - 36, ly);
          ctx.closePath();
          ctx.stroke();
        } else {
          // Moonlit stone lantern brazier pillar (warm ambient glow landmark)
          const glowR = 36 + Math.sin(t * 5 + sx * 1.7 + sy) * 3;
          ctx.fillStyle = 'rgba(250, 204, 21, 0.09)';
          ctx.beginPath();
          ctx.arc(lx, ly, glowR, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#1E293B';
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(lx, ly, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = 'rgba(253, 224, 71, 0.72)';
          ctx.beginPath();
          ctx.arc(lx, ly, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Central Manor Courtyard Seal around (1600, 1600)
    if (Math.abs(HERO_START_X - (camX + w * 0.5)) < w && Math.abs(HERO_START_Y - (camY + h * 0.5)) < h) {
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.16)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(HERO_START_X, HERO_START_Y, 138, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. Soft Night-Mist Woods Vignette ONLY when approaching the far 3200px outer manor woods (zero hard box cage!)
    const mistSpan = 240;
    if (camX < mistSpan) {
      for (let m = 0; m < 4; m++) {
        const mw = mistSpan - m * 52;
        ctx.fillStyle = 'rgba(6, 5, 16, 0.24)';
        ctx.fillRect(0, camY - 20, mw, h + 40);
      }
    }
    if (camX + w > worldW - mistSpan) {
      for (let m = 0; m < 4; m++) {
        const mw = mistSpan - m * 52;
        ctx.fillStyle = 'rgba(6, 5, 16, 0.24)';
        ctx.fillRect(worldW - mw, camY - 20, mw, h + 40);
      }
    }
    if (camY < mistSpan) {
      for (let m = 0; m < 4; m++) {
        const mh = mistSpan - m * 52;
        ctx.fillStyle = 'rgba(6, 5, 16, 0.24)';
        ctx.fillRect(camX - 20, 0, w + 40, mh);
      }
    }
    if (camY + h > worldH - mistSpan) {
      for (let m = 0; m < 4; m++) {
        const mh = mistSpan - m * 52;
        ctx.fillStyle = 'rgba(6, 5, 16, 0.24)';
        ctx.fillRect(camX - 20, worldH - mh, w + 40, mh);
      }
    }

    ctx.restore();
  }

  function drawWorldEntities(ctx, w, h) {
    const cfg = WEAPON_LEVELS[level];
    const effRadius = getEffOrbitRadius(cfg);

    ctx.save();
    ctx.translate(-camX, -camY);

    const viewL = camX - 110;
    const viewR = camX + w + 110;
    const viewT = camY - 110;
    const viewB = camY + h + 110;

    // 1. Anti-AFK Glowing Crimson Telegraph Dash-Lanes & Target Circles (drawn on ground beneath characters!)
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dashState === 'telegraph') {
        const prog = clamp(1 - e.dashTimer / Math.max(0.1, e.dashMax), 0, 1);
        const ang = Math.atan2(e.dashTargetY - e.y, e.dashTargetX - e.x);
        const len = Math.hypot(e.dashTargetX - e.x, e.dashTargetY - e.y);
        const laneHalfW = e.kind === 'boss' ? 30 : 21;

        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(ang);

        // Translucent crimson danger lane track
        ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
        roundRectPath(ctx, 0, -laneHalfW, len, laneHalfW * 2, laneHalfW);
        ctx.fill();

        // Charging crimson fill bar sweeping toward locked spot!
        ctx.fillStyle = 'rgba(239, 68, 68, 0.38)';
        roundRectPath(ctx, 0, -laneHalfW, Math.max(18, len * prog), laneHalfW * 2, laneHalfW);
        ctx.fill();

        ctx.strokeStyle = Math.floor(t * 18) % 2 === 0 ? '#EF4444' : '#FEF08A';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([8, 6]);
        roundRectPath(ctx, 0, -laneHalfW, len, laneHalfW * 2, laneHalfW);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // Ground lock-on bullseye circle at hero's locked position!
        ctx.save();
        const lockR = laneHalfW + 8 - prog * 5;
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(e.dashLockX, e.dashLockY, Math.max(14, lockR), 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = '800 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚠️', e.dashLockX, e.dashLockY);
        ctx.restore();
      }
    }

    // 2. Expanding Electric / Evolution Shockwave Novas
    for (let i = 0; i < novas.length; i++) {
      const nv = novas[i];
      const a = Math.max(0, nv.life / nv.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = nv.color;
      ctx.lineWidth = 6 * a + 2;
      ctx.beginPath();
      ctx.arc(nv.x, nv.y, nv.r, 0, Math.PI * 2);
      ctx.stroke();

      if (nv.color !== '#FF595E') {
        ctx.lineWidth = 2.2;
        for (let s = 0; s < 8; s++) {
          const sa = (s * Math.PI * 2) / 8 + nv.r * 0.02;
          const r0 = nv.r * 0.55;
          const rMid = nv.r * 0.78;
          ctx.beginPath();
          ctx.moveTo(nv.x + Math.cos(sa) * r0, nv.y + Math.sin(sa) * r0);
          ctx.lineTo(nv.x + Math.cos(sa + 0.14) * rMid, nv.y + Math.sin(sa + 0.14) * rMid);
          ctx.lineTo(nv.x + Math.cos(sa) * nv.r, nv.y + Math.sin(sa) * nv.r);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 3. Airdrop Golden Blind-Box Chests (🎁 狂暴磁铁盲盒)
    for (let i = 0; i < chests.length; i++) {
      const c = chests[i];
      if (c.x < viewL || c.x > viewR || c.y < viewT || c.y > viewB) continue;
      const bob = Math.sin(t * 6 + c.bob) * 5;
      const pulseR = 34 + Math.sin(t * 8 + c.bob) * 4;

      ctx.save();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
      ctx.beginPath();
      ctx.arc(c.x, c.y + 4, pulseR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Stylized golden blind-box gift cube
      const bx = c.x - 19;
      const by = c.y - 18 + bob;
      ctx.fillStyle = '#F59E0B';
      roundRectPath(ctx, bx, by, 38, 34, 8);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Crimson party ribbon cross
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(c.x - 4, by + 1, 8, 32);
      ctx.fillRect(bx + 1, by + 13, 36, 7);

      ctx.font = '700 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🎁', c.x, by + 17);

      drawBadge(ctx, c.x, by - 14, '狂暴吸金盒', {
        bg: 'rgba(120, 53, 15, 0.92)',
        color: '#FEF08A',
        border: '#FFD43B',
        fontSize: 10.5,
        h: 19,
        padX: 7,
      });
      ctx.restore();
    }

    // 4. Glowing XP Gems & Heart Drops
    for (let i = 0; i < gems.length; i++) {
      const g = gems[i];
      if (g.x < viewL || g.x > viewR || g.y < viewT || g.y > viewB) continue;
      const bob = Math.sin(t * 7 + g.bob) * 3;
      const gx = g.x;
      const gy = g.y + bob;

      if (g.kind === 'heart') {
        ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
        ctx.beginPath();
        ctx.arc(gx, gy, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '700 20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('❤️', gx, gy + 1);
      } else {
        const isCyan = g.kind === 'cyan';
        const r = isCyan ? 9.5 : 7;
        ctx.fillStyle = isCyan ? 'rgba(56, 189, 248, 0.26)' : 'rgba(255, 212, 59, 0.24)';
        ctx.beginPath();
        ctx.arc(gx, gy, r + 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isCyan ? '#38BDF8' : '#FFD43B';
        ctx.beginPath();
        ctx.moveTo(gx, gy - r);
        ctx.lineTo(gx + r * 0.82, gy);
        ctx.lineTo(gx, gy + r);
        ctx.lineTo(gx - r * 0.82, gy);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(gx - r * 0.2, gy - r * 0.25, r * 0.24, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Hero Mowing Track Ring (+30% active movement wind-shear glow!)
    ctx.save();
    const fastSpin = hero.speed > 10 || chestFeverTimer > 0;
    ctx.strokeStyle = chestFeverTimer > 0
      ? 'rgba(253, 224, 71, 0.78)'
      : (cfg.chainsaw
          ? 'rgba(255, 212, 59, 0.58)'
          : (fastSpin ? 'rgba(254, 240, 138, 0.48)' : 'rgba(255, 212, 59, 0.24)'));
    ctx.lineWidth = (cfg.chainsaw || chestFeverTimer > 0) ? 5.5 : (fastSpin ? 3.4 : 2.4);
    if (!cfg.chainsaw && chestFeverTimer <= 0) ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(hero.x, hero.y, effRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 6. Encroaching Haunted Minions, Tough Minions, Medium Hunters & Giant Bosses!
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.x < viewL || e.x > viewR || e.y < viewT || e.y > viewB) continue;

      const shakeX = e.dashState === 'telegraph' ? Math.sin(t * 55 + i) * 3.5 : 0;
      const wobble = Math.sin(t * 11 + e.phase) * (e.kind === 'boss' ? 0.05 : 0.08);
      const flip = e.x > hero.x;
      const sq = e.squash || 0;
      const sxScale = 1 + sq * 0.30;
      const syScale = 1 - sq * 0.23;

      if (e.kind === 'minion') {
        ctx.fillStyle = e.tough ? 'rgba(245, 158, 11, 0.36)' : 'rgba(147, 51, 234, 0.34)';
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 16, e.tough ? 23 : 19, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();
        if (e.tough) {
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        drawSprite(ctx, assets.getSurvivor(e.id), e.x + shakeX, e.y, e.drawSize, e.drawSize, {
          flipX: flip,
          rot: wobble,
          scaleX: sxScale,
          scaleY: syScale,
        });
        if (e.flash > 0) {
          ctx.save();
          ctx.globalAlpha = Math.min(0.75, (e.flash / 0.14) * 0.75);
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.hitR + 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (e.kind === 'hunter') {
        if (e.dashState === 'lunge') {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
          ctx.beginPath();
          ctx.arc(e.x - e.dashDirX * 22, e.y - e.dashDirY * 22, 26, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = e.dashState !== 'none' ? 'rgba(239, 68, 68, 0.52)' : 'rgba(225, 29, 72, 0.30)';
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 24, 27, 10.5, 0, 0, Math.PI * 2);
        ctx.fill();

        drawSprite(ctx, assets.getHunter(e.id), e.x + shakeX, e.y, e.drawSize, e.drawSize * 1.08, {
          flipX: flip,
          rot: wobble,
          scaleX: sxScale,
          scaleY: syScale,
        });

        if (e.flash > 0) {
          ctx.save();
          ctx.globalAlpha = Math.min(0.78, (e.flash / 0.14) * 0.78);
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(e.x, e.y, 29, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        if (e.hp < e.maxHp || e.dashState === 'telegraph') {
          const bw = 40;
          const bx = e.x - bw * 0.5;
          const by = e.y - 45;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
          ctx.fillStyle = e.dashState !== 'none' ? '#FDE047' : '#EF4444';
          ctx.fillRect(bx, by, bw * (e.hp / e.maxHp), 5);
        }
      } else {
        // GIANT BOSS HUNTER!
        if (e.dashState === 'lunge') {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.32)';
          ctx.beginPath();
          ctx.arc(e.x - e.dashDirX * 30, e.y - e.dashDirY * 30, 44, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(239, 68, 68, 0.36)';
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + e.drawSize * 0.36, 54, 19, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        drawSprite(ctx, assets.getHunter(e.id), e.x + shakeX, e.y - 6, e.drawSize, e.drawSize * 1.08, {
          flipX: flip,
          rot: wobble,
          scaleX: sxScale,
          scaleY: syScale,
        });

        if (e.flash > 0) {
          ctx.save();
          ctx.globalAlpha = Math.min(0.76, (e.flash / 0.14) * 0.76);
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(e.x, e.y - 4, 48, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        const barW = 94;
        const barX = e.x - barW * 0.5;
        const barY = e.y - e.drawSize * 0.54;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        roundRectPath(ctx, barX - 2, barY - 2, barW + 4, 12, 6);
        ctx.fill();
        ctx.fillStyle = '#EF4444';
        roundRectPath(ctx, barX, barY, Math.max(6, barW * (e.hp / e.maxHp)), 8, 4);
        ctx.fill();

        ctx.fillStyle = '#FFD43B';
        ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`👑 ${e.title}`, e.x, barY - 4);
      }
    }

    // 7. Hero Eggy in Center
    const heroBlink = invulnTimer > 0 && Math.floor(t * 16) % 2 === 0 ? 0.44 : 1;
    if (invulnTimer > 0 || chestFeverTimer > 0) {
      ctx.strokeStyle = chestFeverTimer > 0 ? 'rgba(253, 224, 71, 0.85)' : 'rgba(255, 212, 59, 0.65)';
      ctx.lineWidth = chestFeverTimer > 0 ? 4 : 3;
      ctx.beginPath();
      ctx.arc(hero.x, hero.y, chestFeverTimer > 0 ? 38 : 34, 0, Math.PI * 2);
      ctx.stroke();
    }

    const pose = phase === 'ko' ? 'sit' : (hero.speed > 10 ? 'walk' : 'pose');
    const hop = hero.speed > 10 ? Math.abs(Math.sin(t * 15)) * 5 : Math.sin(t * 4.5) * 3;
    drawSprite(ctx, assets.getEggy(heroId, pose), hero.x, hero.y - hop, 66, 66, {
      flipX: hero.flipX,
      alpha: heroBlink,
      shadow: true,
    });

    if (level >= 4) {
      drawSprite(ctx, assets.getProp('prop_headphones'), hero.x, hero.y - 24 - hop, 44, 44);
    }

    // 8. Auto-Orbiting Salted-Fish Blades (+30% moving speed trail & Golden Whirlwind Fever!)
    const isGoldenFever = chestFeverTimer > 0 || cfg.chainsaw;
    for (let k = 0; k < cfg.count; k++) {
      const ang = fishAngle + (k * Math.PI * 2) / cfg.count;
      const fx = hero.x + Math.cos(ang) * effRadius;
      const fy = hero.y + Math.sin(ang) * effRadius;

      ctx.save();
      ctx.strokeStyle = isGoldenFever
        ? 'rgba(253, 224, 71, 0.82)'
        : (cfg.flame || hero.speed > 10 ? 'rgba(249, 115, 22, 0.68)' : 'rgba(255, 212, 59, 0.45)');
      ctx.lineWidth = isGoldenFever ? 13 : (cfg.flame || hero.speed > 10 ? 9.5 : 6);
      ctx.lineCap = 'round';
      const trailArc = isGoldenFever ? 0.76 : (hero.speed > 10 ? 0.66 : 0.48);
      ctx.beginPath();
      ctx.arc(hero.x, hero.y, effRadius, ang - trailArc, ang - 0.04);
      ctx.stroke();
      ctx.restore();

      const bladeSpin = isGoldenFever ? ang + t * 18 : ang + Math.PI * 0.5;
      drawSprite(ctx, assets.getProp('prop_fish'), fx, fy, cfg.fishSize, cfg.fishSize, {
        rot: bladeSpin,
      });
    }

    // 9. Comically Spinning Knocked-Out Ragdolls!
    for (let i = 0; i < ragdolls.length; i++) {
      const rg = ragdolls[i];
      const img = rg.isHunter ? assets.getHunter(rg.id) : assets.getSurvivor(rg.id);
      drawSprite(ctx, img, rg.x, rg.y, rg.size, rg.size, {
        rot: rg.rot,
        alpha: Math.min(1, rg.life / 0.25),
      });
    }

    // 10. World-space hit pop texts
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < hitTexts.length; i++) {
      const ht = hitTexts[i];
      ctx.save();
      ctx.globalAlpha = Math.min(1, ht.life / 0.25);
      ctx.font = `900 ${ht.size}px "PingFang SC", system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(9, 7, 23, 0.88)';
      ctx.strokeText(ht.text, ht.x, ht.y);
      ctx.fillStyle = ht.color;
      ctx.fillText(ht.text, ht.x, ht.y);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawChestPointer(ctx, w, h) {
    if (phase !== 'play' || chests.length === 0) return;
    let nearC = chests[0];
    let nearD = Math.hypot(nearC.x - hero.x, nearC.y - hero.y);
    for (let i = 1; i < chests.length; i++) {
      const d = Math.hypot(chests[i].x - hero.x, chests[i].y - hero.y);
      if (d < nearD) {
        nearD = d;
        nearC = chests[i];
      }
    }

    const sx = nearC.x - camX;
    const sy = nearC.y - camY;
    const safe = bridge.getSafeRect();
    const inView = sx >= safe.left + 32 && sx <= safe.right - 32 && sy >= safe.top + 88 && sy <= safe.bottom - 36;
    if (inView && nearD < 150) return;

    const heroSx = hero.x - camX;
    const heroSy = hero.y - camY;
    const ang = Math.atan2(sy - heroSy, sx - heroSx);
    const padX = 68;
    const minY = safe.top + 92;
    const maxY = safe.bottom - 48;

    const edgeR = Math.min((w * 0.5 - padX) / Math.max(0.25, Math.abs(Math.cos(ang))), (h * 0.5 - 88) / Math.max(0.25, Math.abs(Math.sin(ang))));
    const clampedR = clamp(edgeR, 82, 165);
    const px = clamp(heroSx + Math.cos(ang) * clampedR, safe.left + padX, safe.right - padX);
    const py = clamp(heroSy + Math.sin(ang) * clampedR, minY, maxY);
    const pulse = 1 + Math.sin(t * 9) * 0.06;

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(pulse, pulse);
    drawBadge(ctx, 0, 0, '🎁 空投盲盒 ▶', {
      bg: 'rgba(146, 64, 14, 0.94)',
      color: '#FEF08A',
      border: '#FFD43B',
      fontSize: 12,
      h: 26,
      padX: 10,
    });

    const arrowX = Math.cos(ang) * 56;
    const arrowY = Math.sin(ang) * 22;
    ctx.translate(arrowX, arrowY);
    ctx.rotate(ang);
    ctx.fillStyle = '#FFD43B';
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawTouchGuideAndJoystick(ctx, w, h) {
    if (phase === 'play' && (!started || !hasMoved)) {
      const safe = bridge.getSafeRect();
      const heroSx = hero.x - camX;
      const heroSy = hero.y - camY;

      ctx.save();
      if (enemies.length > 0) {
        let nearE = enemies[0];
        let nearD = Infinity;
        for (let i = 0; i < enemies.length; i++) {
          const d = Math.hypot(enemies[i].x - hero.x, enemies[i].y - hero.y);
          if (d < nearD) {
            nearD = d;
            nearE = enemies[i];
          }
        }
        const ex = nearE.x - camX;
        const ey = nearE.y - camY;
        const ang = Math.atan2(ey - heroSy, ex - heroSx);
        const pulse = Math.sin(t * 9) * 4;
        const arrowR = 50 + pulse;
        const ax = heroSx + Math.cos(ang) * arrowR;
        const ay = heroSy + Math.sin(ang) * arrowR;

        ctx.strokeStyle = 'rgba(255, 212, 59, 0.72)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(ex, ey, 24 + Math.sin(t * 9) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.fillStyle = '#FFD43B';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(13, 0);
        ctx.lineTo(-7, -9);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-7, 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      const gy = clamp(heroSy + 96, safe.top + 160, safe.bottom - 56);
      const rx = 54;
      const ry = 17;

      ctx.strokeStyle = 'rgba(255, 212, 59, 0.22)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      for (let s = 0; s <= 36; s++) {
        const u = (s / 36) * Math.PI * 2;
        const px = heroSx + Math.sin(u) * rx;
        const py = gy + Math.sin(u * 2) * ry;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(254, 240, 138, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      const phaseU = t * 3.4;
      const figX = heroSx + Math.sin(phaseU) * rx;
      const figY = gy + Math.sin(phaseU * 2) * ry;

      ctx.fillStyle = 'rgba(255, 212, 59, 0.32)';
      ctx.beginPath();
      ctx.arc(figX, figY, 21 + Math.sin(t * 9) * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.font = '700 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('👆', figX, figY + 4);

      drawBadge(ctx, clamp(heroSx, 128, w - 128), gy + 38, '∞ 无尽兽潮游走割草 · 疾走旋斩+30%!', {
        bg: 'rgba(15, 23, 42, 0.90)',
        color: '#FEF08A',
        border: 'rgba(255, 212, 59, 0.65)',
        fontSize: 12.5,
        h: 28,
        padX: 12,
      });
      ctx.restore();
      return;
    }

    if (pointerActive && phase === 'play') {
      const dx = dragCurr.x - dragOrigin.x;
      const dy = dragCurr.y - dragOrigin.y;
      const d = Math.hypot(dx, dy);
      if (d > 5) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(dragOrigin.x, dragOrigin.y, 32, 0, Math.PI * 2);
        ctx.stroke();
        const kx = dragOrigin.x + (dx / d) * Math.min(28, d);
        const ky = dragOrigin.y + (dy / d) * Math.min(28, d);
        ctx.fillStyle = 'rgba(255, 212, 59, 0.55)';
        ctx.beginPath();
        ctx.arc(kx, ky, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawHud(ctx) {
    const safe = bridge.getSafeRect();
    const y1 = safe.top + 20;
    const pillH = 30;
    const r1Right = Math.max(safe.left + 210, Math.min(safe.right, bridge.getRightSafeX(y1, 8)));

    const waveW = 74;
    const waveX = safe.left;
    const waveFrac = clamp(waveTimer / WAVE_DURATION, 0, 1);

    ctx.save();
    ctx.fillStyle = waveBossSpawned ? 'rgba(127, 29, 29, 0.90)' : 'rgba(15, 23, 42, 0.88)';
    roundRectPath(ctx, waveX, y1 - pillH * 0.5, waveW, pillH, 15);
    ctx.fill();
    ctx.strokeStyle = waveBossSpawned ? '#FB7185' : 'rgba(255, 212, 59, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    const wBarW = waveW - 18;
    const wBarY = y1 + pillH * 0.5 - 6.5;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    roundRectPath(ctx, waveX + 9, wBarY, wBarW, 3.5, 1.8);
    ctx.fill();
    ctx.fillStyle = waveBossSpawned ? '#FB7185' : '#FFD43B';
    roundRectPath(ctx, waveX + 9, wBarY, Math.max(4, wBarW * waveFrac), 3.5, 1.8);
    ctx.fill();

    ctx.fillStyle = '#FFD43B';
    ctx.font = '900 12.5px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`🌙第${wave}波`, waveX + waveW * 0.5, y1 - 2.5, waveW - 8);

    const soundCx = r1Right - 22;
    soundRect = drawSoundButton(ctx, soundCx, y1, audio.muted);

    const spanL = waveX + waveW + 5;
    const spanR = soundCx - 27;
    const spanW = Math.max(120, spanR - spanL);

    const heartsW = Math.min(88, Math.max(66, spanW * 0.40));
    const heartsX = spanR - heartsW;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    roundRectPath(ctx, heartsX, y1 - pillH * 0.5, heartsW, pillH, 15);
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.42)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.font = '700 11.5px system-ui, sans-serif';
    const stepH = (heartsW - 12) / MAX_HEARTS;
    for (let i = 0; i < MAX_HEARTS; i++) {
      ctx.globalAlpha = i < hearts ? 1 : 0.25;
      ctx.fillText('❤️', heartsX + 6 + stepH * (i + 0.5), y1 + 1);
    }
    ctx.globalAlpha = 1;

    const lvX = spanL;
    const lvW = Math.max(76, heartsX - 5 - lvX);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    roundRectPath(ctx, lvX, y1 - pillH * 0.5, lvW, pillH, 15);
    ctx.fill();
    ctx.strokeStyle = (level === 5 || chestFeverTimer > 0) ? '#FFD43B' : 'rgba(56, 189, 248, 0.5)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    let xpFrac = 1;
    if (level < 5) {
      const curFloor = WEAPON_LEVELS[level].xpReq;
      const nextReq = WEAPON_LEVELS[level + 1].xpReq;
      xpFrac = clamp((xp - curFloor) / Math.max(1, nextReq - curFloor), 0, 1);
    } else {
      const prevOd = 48 + overdriveLv * 26;
      xpFrac = clamp((xp - prevOd) / 26, 0.08, 1);
    }
    const barPad = 9;
    const barW = Math.max(16, lvW - barPad * 2);
    const barY = y1 + pillH * 0.5 - 6.5;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    roundRectPath(ctx, lvX + barPad, barY, barW, 3.5, 1.8);
    ctx.fill();
    ctx.fillStyle = (level === 5 || chestFeverTimer > 0) ? '#FFD43B' : '#38BDF8';
    roundRectPath(ctx, lvX + barPad, barY, Math.max(4, barW * xpFrac), 3.5, 1.8);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 11.5px "PingFang SC", system-ui, sans-serif';
    const lvTag = level >= 5 && overdriveLv > 0 ? `Lv.5+${overdriveLv}` : `Lv.${level}`;
    const lvLabel = chestFeverTimer > 0
      ? `🌪️狂暴 ${chestFeverTimer.toFixed(1)}s`
      : `${lvTag} · ${score}分`;
    ctx.fillText(lvLabel, lvX + lvW * 0.5, y1 - 2.5, lvW - 10);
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
    drawArena(ctx, w, h);
    drawWorldEntities(ctx, w, h);
    juice.draw(ctx);
    ctx.restore();

    if (redFlash > 0.01) {
      ctx.fillStyle = `rgba(239, 68, 68, ${redFlash * 0.36})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (levelFlash > 0.01) {
      ctx.fillStyle = `rgba(253, 224, 71, ${levelFlash * 0.22})`;
      ctx.fillRect(0, 0, w, h);
    }

    drawChestPointer(ctx, w, h);
    drawTouchGuideAndJoystick(ctx, w, h);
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
        btnLabel: voluntaryCashOut ? '继续割草' : '再来一局',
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
    pointerActive = false;
    pointerId = null;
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
