import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, HUNTERS, SURVIVORS } from '../../../shared/assets.js';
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
const MEDIUM_HUNTERS = ['clown', 'catgirl', 'stella', 'heather', 'eileen'];

// 5 Automatic Weapon Evolutions (0 pause menus, 100% continuous action!)
const WEAPON_LEVELS = [
  null,
  { lv: 1, xpReq: 0, count: 1, radius: 72, spin: 5.6, fishSize: 56, magnet: 145, flame: false, chainsaw: false, novaPeriod: 0, novaRadius: 0, banner: '' },
  { lv: 2, xpReq: 6, count: 2, radius: 80, spin: 7.1, fishSize: 58, magnet: 168, flame: false, chainsaw: false, novaPeriod: 0, novaRadius: 0, banner: '🐟×2 双持咸鱼!' },
  { lv: 3, xpReq: 16, count: 3, radius: 92, spin: 8.4, fishSize: 62, magnet: 195, flame: true, chainsaw: false, novaPeriod: 0, novaRadius: 0, banner: '🔥×3 烈焰风车!' },
  { lv: 4, xpReq: 30, count: 4, radius: 100, spin: 9.5, fishSize: 62, magnet: 235, flame: true, chainsaw: false, novaPeriod: 1.7, novaRadius: 176, banner: '🎧×4 电音雷环!' },
  { lv: 5, xpReq: 48, count: 6, radius: 112, spin: 11.8, fishSize: 64, magnet: 1600, flame: true, chainsaw: true, novaPeriod: 1.05, novaRadius: 216, banner: '🌪️Lv.5 黄金咸鱼龙卷!' },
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

  const preloadSpecs = [
    ['props', 'prop_fish'],
    ['props', 'prop_headphones'],
    ['hunters', 'clown'],
    ['hunters', 'catgirl'],
    ['hunters', 'stella'],
    ['hunters', 'heather'],
    ['hunters', 'eileen'],
    ['hunters', 'elephant'],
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

  // Roomy Brotato-style Haunted Courtyard world dimensions
  let worldW = 620;
  let worldH = 1040;
  let camX = 0;
  let camY = 0;

  const RUN_DURATION = 45.0;
  const MAX_HEARTS = 5;

  let phase = 'play'; // 'play' | 'ko' | 'victory' | 'result'
  let phaseTimer = 0;
  let started = false; // Countdown paused until first touch!
  let elapsed = 0;
  let timeLeft = RUN_DURATION;

  // Hero & Weapon State
  let heroId = HERO_POOL.includes(progress.selectedEggy) ? progress.selectedEggy : 'yellow';
  let hero = { x: 310, y: 520, angle: 0, speed: 0, flipX: false };
  let fishAngle = 0;
  let level = 1;
  let xp = 0;
  let hearts = MAX_HEARTS;
  let score = 0;
  let kills = 0;
  let bossesDefeated = 0;
  let invulnTimer = 0;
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
  let boss18Spawned = false;
  let boss32Spawned = false;

  // Flat entity arrays (zero per-frame closures / sorts / filters)
  const enemies = []; // { kind: 'minion'|'hunter'|'boss', id, title, x, y, hp, maxHp, speed, hitR, drawSize, kbVx, kbVy, hitCd, flash, phase, bonus }
  const gems = []; // { kind: 'gold'|'cyan'|'heart', x, y, vx, vy, val, magnetized, bob }
  const ragdolls = []; // { isHunter, id, x, y, vx, vy, rot, vrot, size, life, maxLife }
  const novas = []; // { x, y, r, maxR, life, maxLife, color }
  const hitTexts = []; // { x, y, vy, text, color, size, life }
  const bladePositions = Array.from({ length: 6 }, () => ({ x: 0, y: 0, ang: 0 }));

  // Pointer & Keyboard controls
  let pointerActive = false;
  let pointerId = null;
  let dragOrigin = { x: 0, y: 0 };
  let dragCurr = { x: 0, y: 0 };
  const keys = { up: false, down: false, left: false, right: false };

  let soundRect = null;
  let resultBtnRect = null;
  let bgCacheKey = '';
  let bgGrad = null;

  function onKeyDown(e) {
    if (!bridge.isDetailActive?.()) return;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = true;
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = true;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
  }

  function onKeyUp(e) {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = false;
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = false;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
  }

  let hasMoved = false;

  function syncCamera(immediate = false, dt = 0.016) {
    const safe = bridge.getSafeRect();
    const viewCenterY = (safe.top + 46 + safe.bottom) * 0.5;
    const targetX = clamp(hero.x - W * 0.5, 0, Math.max(0, worldW - W));
    const targetY = clamp(hero.y - viewCenterY, 0, Math.max(0, worldH - H));
    if (immediate) {
      camX = targetX;
      camY = targetY;
    } else {
      const k = 1 - Math.exp(-15 * dt);
      camX += (targetX - camX) * k;
      camY += (targetY - camY) * k;
    }
  }

  function spawnWorldText(wx, wy, text, color = '#FEF08A', size = 18) {
    for (let i = hitTexts.length - 1; i >= 0; i--) {
      const ht = hitTexts[i];
      if (t - ht.born < 0.10 && Math.hypot(ht.spawnX - wx, ht.spawnY - wy) < 26) {
        return;
      }
    }
    if (hitTexts.length >= 20) hitTexts.shift();
    hitTexts.push({ x: wx, y: wy, spawnX: wx, spawnY: wy, born: t, vy: -76, text, color, size, life: 0.58 });
  }

  function spawnGem(wx, wy, kind, val, scatter = true) {
    if (gems.length >= 110) {
      // Merge value into oldest non-heart gem instead of overflowing
      for (let i = 0; i < gems.length; i++) {
        if (gems[i].kind !== 'heart') {
          gems[i].val += val;
          gems[i].kind = 'cyan';
          return;
        }
      }
      return;
    }
    const ang = Math.random() * Math.PI * 2;
    const sp = scatter ? (45 + Math.random() * 65) : 0;
    gems.push({
      kind,
      x: clamp(wx, 34, worldW - 34),
      y: clamp(wy, 54, worldH - 34),
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp,
      val,
      magnetized: false,
      bob: Math.random() * Math.PI * 2,
    });
  }

  function pickPerimeterPoint(minDist = 175, maxDist = 290) {
    for (let tries = 0; tries < 12; tries++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = minDist + Math.random() * (maxDist - minDist);
      const px = hero.x + Math.cos(ang) * dist;
      const py = hero.y + Math.sin(ang) * dist;
      if (px >= 38 && px <= worldW - 38 && py >= 60 && py <= worldH - 38) {
        return { x: px, y: py };
      }
    }
    const fallbackAng = Math.random() * Math.PI * 2;
    return {
      x: clamp(hero.x + Math.cos(fallbackAng) * 210, 42, worldW - 42),
      y: clamp(hero.y + Math.sin(fallbackAng) * 210, 64, worldH - 42),
    };
  }

  function spawnMinion(customX, customY) {
    if (enemies.length >= 56) return;
    const sInfo = SURVIVORS[Math.floor(Math.random() * SURVIVORS.length)];
    const pt = customX != null ? { x: customX, y: customY } : pickPerimeterPoint(175, 295);
    enemies.push({
      kind: 'minion',
      id: sInfo.id,
      title: sInfo.name,
      x: pt.x,
      y: pt.y,
      hp: 1,
      maxHp: 1,
      speed: 82 + Math.min(36, elapsed * 0.8) + Math.random() * 16,
      hitR: 20,
      drawSize: 48,
      kbVx: 0,
      kbVy: 0,
      hitCd: 0,
      flash: 0,
      phase: Math.random() * Math.PI * 2,
      bonus: 25,
    });
  }

  function spawnMediumHunter() {
    if (enemies.length >= 56) return;
    const hid = MEDIUM_HUNTERS[Math.floor(Math.random() * MEDIUM_HUNTERS.length)];
    const pt = pickPerimeterPoint(205, 310);
    enemies.push({
      kind: 'hunter',
      id: hid,
      title: hunterShort(hid),
      x: pt.x,
      y: pt.y,
      hp: 3,
      maxHp: 3,
      speed: 74 + Math.min(26, elapsed * 0.55),
      hitR: 28,
      drawSize: 78,
      kbVx: 0,
      kbVy: 0,
      hitCd: 0,
      flash: 0,
      phase: Math.random() * Math.PI * 2,
      bonus: 130,
    });
  }

  function spawnGiantBoss(hid, title, hp, drawSize, bonus) {
    const pt = pickPerimeterPoint(215, 285);
    enemies.push({
      kind: 'boss',
      id: hid,
      title,
      x: pt.x,
      y: pt.y,
      hp,
      maxHp: hp,
      speed: 66,
      hitR: 46,
      drawSize,
      kbVx: 0,
      kbVy: 0,
      hitCd: 0,
      flash: 0,
      phase: 0,
      bonus,
    });
    audio.play('alarm', 0.82, 0.96);
    juice.addShake(16);
    juice.floatText(W * 0.5, H * 0.25, `👑 巨型Boss ${title} 来袭!`, '#FF595E', 24);
  }

  function buildRun() {
    worldW = Math.max(580, Math.round(W * 1.42));
    worldH = Math.max(960, Math.round(H * 1.28));

    phase = 'play';
    phaseTimer = 0;
    started = false;
    hasMoved = false;
    elapsed = 0;
    timeLeft = RUN_DURATION;

    heroId = HERO_POOL.includes(progress.selectedEggy) ? progress.selectedEggy : 'yellow';
    hero.x = worldW * 0.5;
    hero.y = worldH * 0.5;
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
    invulnTimer = 0;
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
    boss18Spawned = false;
    boss32Spawned = false;

    enemies.length = 0;
    gems.length = 0;
    ragdolls.length = 0;
    novas.length = 0;
    hitTexts.length = 0;
    juice.clear();

    pointerActive = false;
    pointerId = null;
    keys.up = false;
    keys.down = false;
    keys.left = false;
    keys.right = false;

    syncCamera(true);

    // Surround Hero Eggy with 6 juicy starter minions (2 right at dist = 88px just outside Lv.1 72px fish orbit!)
    // so the player's very first 0.15s touch immediately mows enemies with 啪! feedback!
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI * 2) / 6 - 0.32;
      const dist = (i === 0 || i === 3) ? 88 : (120 + (i % 2) * 16);
      spawnMinion(hero.x + Math.cos(ang) * dist, hero.y + Math.sin(ang) * dist);
    }
    // Plus 2 sparkling gold starter gems at dist = 66px for instant vacuum payoff on first touch!
    const gemAngA = -Math.PI * 0.72;
    const gemAngB = -Math.PI * 0.28;
    spawnGem(hero.x + Math.cos(gemAngA) * 66, hero.y + Math.sin(gemAngA) * 66, 'gold', 1, false);
    spawnGem(hero.x + Math.cos(gemAngB) * 66, hero.y + Math.sin(gemAngB) * 66, 'gold', 1, false);
  }

  function checkLevelUp() {
    while (level < 5 && xp >= WEAPON_LEVELS[level + 1].xpReq) {
      level++;
      const cfg = WEAPON_LEVELS[level];
      levelFlash = 1.0;
      audio.play('combo', 0.85, 1.0 + level * 0.07);
      if (level === 5) {
        audio.play('rocket', 0.88, 1.05);
        audio.play('win', 0.8, 1.12);
      } else {
        audio.play('pop', 0.78, 1.25);
      }
      juice.addShake(level === 5 ? 18 : 11);
      novas.push({
        x: hero.x,
        y: hero.y,
        r: 18,
        maxR: cfg.radius + 75,
        life: 0.42,
        maxLife: 0.42,
        color: level >= 4 ? '#38BDF8' : '#FFD43B',
      });
      // Push nearby enemies back slightly on evolution!
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        const dx = e.x - hero.x;
        const dy = e.y - hero.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 170) {
          const push = e.kind === 'boss' ? 140 : 250;
          e.kbVx += (dx / d) * push;
          e.kbVy += (dy / d) * push;
        }
      }
      juice.floatText(W * 0.5, H * 0.30, cfg.banner, level === 5 ? '#FFD43B' : '#FEF08A', level === 5 ? 27 : 24);
    }
  }

  function damageEnemy(idx, dmg, outAng, isNova = false) {
    const e = enemies[idx];
    if (!e) return;
    e.hp -= dmg;
    e.flash = 0.14;
    e.hitCd = e.kind === 'boss' ? 0.15 : 0.21;

    const kbPower = e.kind === 'boss' ? (isNova ? 135 : 95) : (isNova ? 270 : 235);
    e.kbVx = Math.cos(outAng) * kbPower;
    e.kbVy = Math.sin(outAng) * kbPower;

    slapPitchStep = Math.min(14, slapPitchStep + 1);
    slapPitchDecay = 0.55;
    const pitch = 0.96 + slapPitchStep * 0.038;

    if (e.hp > 0) {
      audio.play(isNova ? 'crack' : 'fish_slap', 0.72, pitch);
      spawnWorldText(e.x, e.y - e.drawSize * 0.45, isNova ? '⚡啪!' : '啪!', '#FEF08A', 17);
      return;
    }

    // Enemy defeated!
    kills++;
    score += e.bonus;

    if (e.kind === 'boss') {
      bossesDefeated++;
      audio.play('rocket', 0.92, 1.04);
      audio.play('firework', 0.88, 1.0);
      audio.play('slam', 0.88, 1.06);
      juice.addShake(24);
      juice.burst(e.x - camX, e.y - camY, 36, ['#FFD43B', '#38BDF8', '#FF7EB6', '#FFFFFF'], 360, 8);
      juice.floatText(W * 0.5, H * 0.34, `💥 轰飞${e.title}! +${e.bonus}`, '#FFD43B', 26);

      // Comical giant Boss sky-spin off-screen!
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
        spawnGem(e.x, e.y, g % 2 === 0 ? 'cyan' : 'gold', g % 2 === 0 ? 3 : 2);
      }
      if (hearts < MAX_HEARTS) {
        spawnGem(e.x, e.y, 'heart', 1);
      }
    } else if (e.kind === 'hunter') {
      audio.play('slam', 0.78, pitch);
      audio.play('fish_slap', 0.82, pitch + 0.06);
      juice.addShake(7);
      juice.burst(e.x - camX, e.y - camY, 12, ['#FFD43B', '#FF595E', '#FFFFFF'], 240, 6);
      spawnWorldText(e.x, e.y - 26, `+${e.bonus}`, '#FFD43B', 19);

      if (ragdolls.length < 24) {
        ragdolls.push({
          isHunter: true,
          id: e.id,
          x: e.x,
          y: e.y,
          vx: Math.cos(outAng) * 430,
          vy: Math.sin(outAng) * 430 - 180,
          rot: 0,
          vrot: (Math.cos(outAng) >= 0 ? 1 : -1) * 14,
          size: e.drawSize,
          life: 0.72,
          maxLife: 0.72,
        });
      }
      spawnGem(e.x, e.y, 'cyan', 3);
      spawnGem(e.x + 10, e.y - 8, 'gold', 1);
      if (hearts < MAX_HEARTS && Math.random() < 0.28) {
        spawnGem(e.x, e.y, 'heart', 1);
      }
    } else {
      audio.play('fish_slap', 0.68, pitch);
      if (kills % 5 === 0) {
        juice.burst(e.x - camX, e.y - camY, 8, ['#A855F7', '#FFD43B', '#FFFFFF'], 190, 5);
      }
      if (ragdolls.length < 24) {
        ragdolls.push({
          isHunter: false,
          id: e.id,
          x: e.x,
          y: e.y,
          vx: Math.cos(outAng) * 370,
          vy: Math.sin(outAng) * 370 - 130,
          rot: 0,
          vrot: (Math.cos(outAng) >= 0 ? 1 : -1) * 16,
          size: e.drawSize,
          life: 0.45,
          maxLife: 0.45,
        });
      }
      spawnGem(e.x, e.y, 'gold', 1);
    }

    // Swap-pop removal for O(1) zero-allocation performance!
    enemies[idx] = enemies[enemies.length - 1];
    enemies.pop();
  }

  function triggerLightningNova() {
    const cfg = WEAPON_LEVELS[level];
    if (cfg.novaPeriod <= 0) return;

    novas.push({
      x: hero.x,
      y: hero.y,
      r: 22,
      maxR: cfg.novaRadius,
      life: 0.34,
      maxLife: 0.34,
      color: level === 5 ? '#FDE047' : '#38BDF8',
    });

    let hitAny = false;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const dx = e.x - hero.x;
      const dy = e.y - hero.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= cfg.novaRadius + e.hitR) {
        hitAny = true;
        const ang = dist > 1 ? Math.atan2(dy, dx) : 0;
        damageEnemy(i, level === 5 ? 2 : 1, ang, true);
      }
    }
    if (hitAny) {
      audio.play('combo', 0.65, level === 5 ? 1.32 : 1.18);
      juice.addShake(level === 5 ? 7 : 4);
    }
  }

  function handleHeroDamaged(attacker) {
    hearts = Math.max(0, hearts - 1);
    invulnTimer = 1.6;
    redFlash = 1.0;
    if (attacker && attacker.kind !== 'minion') {
      lastKillerId = attacker.id;
    }

    audio.play('slam', 0.85, 0.92);
    audio.play('boing', 0.8, 0.82);
    juice.addShake(18);

    novas.push({
      x: hero.x,
      y: hero.y,
      r: 16,
      maxR: 165,
      life: 0.35,
      maxLife: 0.35,
      color: '#FF595E',
    });

    // Forgiving knockback wave pushes surrounding enemies far back so player never gets insta-killed!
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
      phase = 'ko';
      phaseTimer = 0;
      pointerActive = false;
      audio.play('fail', 0.88, 0.92);
      juice.floatText(W * 0.5, H * 0.42, '💥 护心耗尽! 战绩结算中...', '#FF595E', 23);
    } else {
      spawnWorldText(hero.x, hero.y - 42, '💔 震退护体!', '#FF595E', 20);
    }
  }

  function computeEnding() {
    if (hearts <= 0) {
      return {
        title: '🐟 咸鱼风车惜败',
        badge: `⚔️ 爽割 ${kills} 怪 · 升至 Lv.${level}`,
        subtitle: '吸满经验升到 Lv.5 黄金咸鱼龙卷即可横扫全场!',
        img: assets.getHunter(lastKillerId),
        accent: '#FF595E',
      };
    }
    if (level >= 5 && bossesDefeated >= 2) {
      return {
        title: '🌪️ 黄金咸鱼割草战神',
        badge: `👑 满级龙卷 · 连斩双王 · 狂割 ${kills} 怪!`,
        subtitle: '6把黄金咸鱼+电音雷环清屏 · 惊魂夜追捕者瑟瑟发抖!',
        img: assets.getEggy(heroId, 'pose'),
        accent: '#FFD43B',
      };
    }
    if (level >= 4 || bossesDefeated >= 1) {
      return {
        title: '🎧 电音咸鱼狂人',
        badge: `🔥 Lv.${level} 咸鱼风车 · 爽割 ${kills} 怪!`,
        subtitle: '再多吸一波宝石冲上 Lv.5 解锁全屏吸金龙卷!',
        img: assets.getProp('prop_fish'),
        accent: '#38BDF8',
      };
    }
    return {
      title: '🥚 惊魂夜幸存萌新',
      badge: `✨ 坚守45秒 · 击退 ${kills} 怪!`,
      subtitle: '主动贴近蓝色大宝石升级更快哦!',
      img: assets.getEggy(heroId, 'std'),
      accent: '#FFD43B',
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
    if (!started && elapsed === 0 && (Math.abs(w - prevW) > 1 || Math.abs(h - prevH) > 1)) {
      buildRun();
      return;
    }
    worldW = Math.max(worldW, Math.round(W * 1.32));
    worldH = Math.max(worldH, Math.round(H * 1.22));
    hero.x = clamp(hero.x, 40, worldW - 40);
    hero.y = clamp(hero.y, 60, worldH - 40);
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

    // Update world novas, floating texts, and ragdolls in all active phases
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
      rg.life -= dt;
      if (rg.life <= 0) {
        ragdolls[i] = ragdolls[ragdolls.length - 1];
        ragdolls.pop();
        continue;
      }
      rg.x += rg.vx * dt;
      rg.y += rg.vy * dt;
      rg.vy += 420 * dt;
      rg.rot += rg.vrot * dt;
    }

    if (phase === 'ko' || phase === 'victory') {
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
    // Salted-Fish blades ALWAYS spin automatically (even before first touch!)
    fishAngle += cfg.spin * dt;

    // --- 1-Finger Steering (Floating Joystick + Direct Finger Follow + Keyboard) ---
    let inX = 0;
    let inY = 0;
    let moving = false;

    if (keys.left) inX -= 1;
    if (keys.right) inX += 1;
    if (keys.up) inY -= 1;
    if (keys.down) inY += 1;

    if (inX !== 0 || inY !== 0) {
      const len = Math.hypot(inX, inY);
      inX /= len;
      inY /= len;
      moving = true;
      started = true;
      hasMoved = true;
    } else if (pointerActive) {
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
        // Leash floating joystick origin so instant U-turns have zero dead-zone!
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

    const moveMaxSpeed = 256 + (level - 1) * 12;
    if (moving) {
      const desired = Math.atan2(inY, inX);
      hero.angle = lerpAngle(hero.angle, desired, 1 - Math.exp(-24 * dt));
      hero.speed = moveMaxSpeed;
      if (Math.abs(inX) > 0.14) hero.flipX = inX < 0;
    } else {
      // Lifting thumb stops cleanly!
      hero.speed = 0;
    }

    if (hero.speed > 0) {
      hero.x = clamp(hero.x + Math.cos(hero.angle) * hero.speed * dt, 34, worldW - 34);
      hero.y = clamp(hero.y + Math.sin(hero.angle) * hero.speed * dt, 56, worldH - 34);
    }

    syncCamera(false, dt);

    // Precompute active orbiting Salted-Fish blade coordinates
    for (let k = 0; k < cfg.count; k++) {
      const ang = fishAngle + (k * Math.PI * 2) / cfg.count;
      bladePositions[k].ang = ang;
      bladePositions[k].x = hero.x + Math.cos(ang) * cfg.radius;
      bladePositions[k].y = hero.y + Math.sin(ang) * cfg.radius;
    }

    // Pause countdown & wave spawning until first touch!
    if (!started) return;

    elapsed += dt;
    timeLeft = Math.max(0, RUN_DURATION - elapsed);
    invulnTimer = Math.max(0, invulnTimer - dt);

    // Auto-pulsing Lv.4 / Lv.5 Headphones Electric Shockwave Nova!
    if (cfg.novaPeriod > 0) {
      novaTimer -= dt;
      if (novaTimer <= 0) {
        novaTimer = cfg.novaPeriod;
        triggerLightningNova();
      }
    }

    // --- Wave Spawners & 2 Giant Boss Milestones (18s & 32s) ---
    const minionRate = elapsed < 12 ? 2.4 : (elapsed < 26 ? 3.8 : 5.4);
    minionSpawnAcc += dt * minionRate;
    while (minionSpawnAcc >= 1) {
      minionSpawnAcc -= 1;
      spawnMinion();
    }

    if (elapsed >= 3.5) {
      const hunterRate = elapsed < 18 ? 0.42 : (elapsed < 32 ? 0.72 : 1.05);
      hunterSpawnAcc += dt * hunterRate;
      while (hunterSpawnAcc >= 1) {
        hunterSpawnAcc -= 1;
        spawnMediumHunter();
      }
    }

    if (!boss18Spawned && elapsed >= 18.0) {
      boss18Spawned = true;
      spawnGiantBoss('clown', '惊魂小丑王', 16, 136, 800);
    }
    if (!boss32Spawned && elapsed >= 32.0) {
      boss32Spawned = true;
      spawnGiantBoss('elephant', '疯象·莫比王', 24, 152, 1200);
    }

    // --- Update Enemies + Salted-Fish Blade Collisions + Hero Contact ---
    const bladeHitR = cfg.fishSize * 0.46;
    const kbDecay = Math.exp(-8.5 * dt);
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.hitCd > 0) e.hitCd -= dt;
      if (e.flash > 0) e.flash -= dt;

      const toHeroX = hero.x - e.x;
      const toHeroY = hero.y - e.y;
      const distHero = Math.hypot(toHeroX, toHeroY) || 1;

      e.x += (toHeroX / distHero) * e.speed * dt + e.kbVx * dt;
      e.y += (toHeroY / distHero) * e.speed * dt + e.kbVy * dt;
      e.kbVx *= kbDecay;
      e.kbVy *= kbDecay;
      e.x = clamp(e.x, 26, worldW - 26);
      e.y = clamp(e.y, 44, worldH - 26);

      // Check orbiting Salted-Fish blades!
      let killedOrHit = false;
      if (e.hitCd <= 0) {
        for (let k = 0; k < cfg.count; k++) {
          const bp = bladePositions[k];
          const bDist = Math.hypot(e.x - bp.x, e.y - bp.y);
          if (bDist <= bladeHitR + e.hitR) {
            const outAng = Math.atan2(e.y - hero.y, e.x - hero.x);
            const prevLen = enemies.length;
            damageEnemy(i, cfg.chainsaw ? 2 : 1, outAng, false);
            killedOrHit = enemies.length < prevLen;
            break;
          }
        }
      }
      if (killedOrHit) continue;

      // Check Hero body collision (forgiving inner hitbox + 1.6s invuln + knockback burst)
      const afterDist = Math.hypot(hero.x - e.x, hero.y - e.y);
      if (invulnTimer <= 0 && afterDist <= 16 + e.hitR * 0.58) {
        handleHeroDamaged(e);
        if (phase !== 'play') return;
      }
    }

    // --- Auto-Magnetize XP Gems & Heart Drops ---
    const gemDragDecay = Math.exp(-7.0 * dt);
    for (let i = gems.length - 1; i >= 0; i--) {
      const g = gems[i];
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.vx *= gemDragDecay;
      g.vy *= gemDragDecay;

      const dx = hero.x - g.x;
      const dy = hero.y - g.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (dist <= cfg.magnet) {
        g.magnetized = true;
      }
      if (g.magnetized) {
        const pullSp = level === 5 ? 640 : 440;
        g.x += (dx / dist) * pullSp * dt;
        g.y += (dy / dist) * pullSp * dt;
      }

      if (dist <= 28) {
        if (g.kind === 'heart') {
          if (hearts < MAX_HEARTS) hearts++;
          score += 80;
          audio.play('win', 0.65, 1.25);
          spawnWorldText(hero.x, hero.y - 36, '❤️ +1 护心!', '#FF7EB6', 19);
        } else {
          xp += g.val;
          score += g.val * 15;
          gemPitchStep = Math.min(12, gemPitchStep + 1);
          gemPitchDecay = 0.6;
          audio.play('coin', 0.55, 1.0 + gemPitchStep * 0.045);
          checkLevelUp();
        }
        gems[i] = gems[gems.length - 1];
        gems.pop();
      }
    }

    // --- 45s Survival Victory! ---
    if (timeLeft <= 0) {
      phase = 'victory';
      phaseTimer = 0;
      pointerActive = false;
      score += hearts * 150;
      audio.play('win', 0.9, 1.04);
      audio.play('firework', 0.85, 1.0);
      juice.addShake(16);
      juice.burst(W * 0.5, H * 0.34, 40, ['#FFD43B', '#38BDF8', '#FF7EB6', '#8CE99A'], 360, 8);
      juice.floatText(W * 0.5, H * 0.36, `🏆 坚守成功! 护心奖励 +${hearts * 150}`, '#FFD43B', 24);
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
      if (phase === 'result') {
        if (resultBtnRect && hitRect(pt, resultBtnRect)) {
          audio.play('click', 0.7, 1.1);
          restart();
        }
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
    const key = `${w}|${h}`;
    if (key !== bgCacheKey) {
      bgCacheKey = key;
      bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, '#090717');
      bgGrad.addColorStop(0.5, '#151030');
      bgGrad.addColorStop(1, '#0a071a');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(-camX, -camY);

    // Haunted stone courtyard floor
    ctx.fillStyle = '#14112b';
    roundRectPath(ctx, 16, 36, worldW - 32, worldH - 52, 22);
    ctx.fill();

    // Scrolling cobblestone tile grid (gives instant tactile movement speed!)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
    ctx.lineWidth = 1.5;
    const tile = 56;
    const startX = Math.max(20, Math.floor(camX / tile) * tile);
    const endX = Math.min(worldW - 20, camX + w + tile);
    const startY = Math.max(40, Math.floor(camY / tile) * tile);
    const endY = Math.min(worldH - 20, camY + h + tile);

    ctx.beginPath();
    for (let x = startX; x <= endX; x += tile) {
      ctx.moveTo(x, Math.max(40, camY));
      ctx.lineTo(x, Math.min(worldH - 20, camY + h));
    }
    for (let y = startY; y <= endY; y += tile) {
      ctx.moveTo(Math.max(20, camX), y);
      ctx.lineTo(Math.min(worldW - 20, camX + w), y);
    }
    ctx.stroke();

    // Decorative haunted magic circle in courtyard center
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.14)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(worldW * 0.5, worldH * 0.5, 132, 0, Math.PI * 2);
    ctx.stroke();

    // Glowing stone courtyard perimeter wall
    ctx.strokeStyle = '#4C1D95';
    ctx.lineWidth = 6;
    roundRectPath(ctx, 16, 36, worldW - 32, worldH - 52, 22);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.32)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }

  function drawWorldEntities(ctx, w, h) {
    const cfg = WEAPON_LEVELS[level];

    ctx.save();
    ctx.translate(-camX, -camY);

    const viewL = camX - 90;
    const viewR = camX + w + 90;
    const viewT = camY - 90;
    const viewB = camY + h + 90;

    // 1. Expanding Electric / Evolution Shockwave Novas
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

      // Jagged electric lightning spokes on Lv.4+ novas!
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

    // 2. Glowing XP Gems & Heart Drops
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

    // 3. Hero Mowing Track Ring
    ctx.save();
    ctx.strokeStyle = cfg.chainsaw
      ? 'rgba(255, 212, 59, 0.55)'
      : (cfg.flame ? 'rgba(251, 146, 60, 0.40)' : 'rgba(255, 212, 59, 0.26)');
    ctx.lineWidth = cfg.chainsaw ? 5 : 2.5;
    if (!cfg.chainsaw) ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(hero.x, hero.y, cfg.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 4. Encroaching Haunted Minions, Medium Hunters & Giant Bosses!
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.x < viewL || e.x > viewR || e.y < viewT || e.y > viewB) continue;

      const wobble = Math.sin(t * 11 + e.phase) * (e.kind === 'boss' ? 0.05 : 0.08);
      const flip = e.x > hero.x;

      if (e.kind === 'minion') {
        // Eerie purple haunted shadow aura under Chibi Survivor minion
        ctx.fillStyle = 'rgba(147, 51, 234, 0.36)';
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 15, 19, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        drawSprite(ctx, assets.getSurvivor(e.id), e.x, e.y, e.drawSize, e.drawSize, {
          flipX: flip,
          rot: wobble,
        });
      } else if (e.kind === 'hunter') {
        // Crimson aura under Medium Hunter
        ctx.fillStyle = 'rgba(225, 29, 72, 0.30)';
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 24, 26, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        drawSprite(ctx, assets.getHunter(e.id), e.x, e.y, e.drawSize, e.drawSize * 1.08, {
          flipX: flip,
          rot: wobble,
        });

        // Juicy white/gold flash burst on hit!
        if (e.flash > 0) {
          ctx.save();
          ctx.globalAlpha = Math.min(0.75, (e.flash / 0.14) * 0.75);
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(e.x, e.y, 28, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 3-hit HP pips when damaged
        if (e.hp < e.maxHp) {
          const bw = 36;
          const bx = e.x - bw * 0.5;
          const by = e.y - 44;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
          ctx.fillStyle = '#EF4444';
          ctx.fillRect(bx, by, bw * (e.hp / e.maxHp), 5);
        }
      } else {
        // GIANT BOSS HUNTER!
        ctx.fillStyle = 'rgba(239, 68, 68, 0.34)';
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + e.drawSize * 0.36, 54, 19, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        drawSprite(ctx, assets.getHunter(e.id), e.x, e.y - 6, e.drawSize, e.drawSize * 1.08, {
          flipX: flip,
          rot: wobble,
        });

        if (e.flash > 0) {
          ctx.save();
          ctx.globalAlpha = Math.min(0.72, (e.flash / 0.14) * 0.72);
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(e.x, e.y - 4, 48, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Giant Boss Crown Name + Chunky HP Bar
        const barW = 92;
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

    // 5. Hero Eggy in Center
    const heroBlink = invulnTimer > 0 && Math.floor(t * 16) % 2 === 0 ? 0.44 : 1;
    if (invulnTimer > 0) {
      ctx.strokeStyle = 'rgba(255, 212, 59, 0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(hero.x, hero.y, 34, 0, Math.PI * 2);
      ctx.stroke();
    }

    const pose = phase === 'ko' ? 'sit' : (hero.speed > 10 ? (heroId === 'red' ? 'walk' : 'walk') : 'pose');
    const hop = hero.speed > 10 ? Math.abs(Math.sin(t * 15)) * 5 : Math.sin(t * 4.5) * 3;
    drawSprite(ctx, assets.getEggy(heroId, pose), hero.x, hero.y - hop, 66, 66, {
      flipX: hero.flipX,
      alpha: heroBlink,
      shadow: true,
    });

    // Lv.4 & Lv.5 Headphones Crown on Hero Eggy!
    if (level >= 4) {
      drawSprite(ctx, assets.getProp('prop_headphones'), hero.x, hero.y - 24 - hop, 44, 44);
    }

    // 6. Auto-Orbiting Salted-Fish Blades + Flaming / Chainsaw Trails!
    for (let k = 0; k < cfg.count; k++) {
      const ang = fishAngle + (k * Math.PI * 2) / cfg.count;
      const fx = hero.x + Math.cos(ang) * cfg.radius;
      const fy = hero.y + Math.sin(ang) * cfg.radius;

      // Sweeping blade whoosh arc
      ctx.save();
      ctx.strokeStyle = cfg.chainsaw
        ? 'rgba(253, 224, 71, 0.72)'
        : (cfg.flame ? 'rgba(249, 115, 22, 0.62)' : 'rgba(255, 212, 59, 0.45)');
      ctx.lineWidth = cfg.chainsaw ? 12 : (cfg.flame ? 9 : 6);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(hero.x, hero.y, cfg.radius, ang - (cfg.chainsaw ? 0.68 : 0.52), ang - 0.05);
      ctx.stroke();
      ctx.restore();

      const bladeSpin = cfg.chainsaw ? ang + t * 18 : ang + Math.PI * 0.5;
      drawSprite(ctx, assets.getProp('prop_fish'), fx, fy, cfg.fishSize, cfg.fishSize, {
        rot: bladeSpin,
      });
    }

    // 7. Comically Spinning Knocked-Out Ragdolls!
    for (let i = 0; i < ragdolls.length; i++) {
      const rg = ragdolls[i];
      const img = rg.isHunter ? assets.getHunter(rg.id) : assets.getSurvivor(rg.id);
      drawSprite(ctx, img, rg.x, rg.y, rg.size, rg.size, {
        rot: rg.rot,
        alpha: Math.min(1, rg.life / 0.25),
      });
    }

    // 8. World-space hit pop texts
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

  function drawTouchGuideAndJoystick(ctx, w, h) {
    // 0.3s Animated Glowing Infinity ∞ Thumb-Drag Gesture + Pulsing Golden Target Arrow right near Hero Eggy!
    if (phase === 'play' && (!started || !hasMoved)) {
      const safe = bridge.getSafeRect();
      const heroSx = hero.x - camX;
      const heroSy = hero.y - camY;

      ctx.save();

      // 1. Pulsing Golden Target Arrow + Reticle pointing from Hero Eggy toward nearest starter minion!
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

        // Pulsing golden target ring around nearest minion
        ctx.strokeStyle = 'rgba(255, 212, 59, 0.72)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(ex, ey, 24 + Math.sin(t * 9) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Glowing directional golden arrow right near Hero Eggy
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

      // 2. Glowing Figure-8 Infinity ∞ Track docked right below Hero Eggy (at eye focus!)
      const gy = clamp(heroSy + 96, safe.top + 160, safe.bottom - 56);
      const rx = 54;
      const ry = 17;

      // Outer golden halo stroke on ∞ path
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

      // Crisp dashed ∞ track
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Animated thumb ring + 👆 gliding smoothly along the ∞ path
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

      drawBadge(ctx, clamp(heroSx, 118, w - 118), gy + 38, '∞ 拖屏走位 · 咸鱼自动割草!', {
        bg: 'rgba(15, 23, 42, 0.90)',
        color: '#FEF08A',
        border: 'rgba(255, 212, 59, 0.65)',
        fontSize: 13,
        h: 28,
        padX: 12,
      });
      ctx.restore();
      return;
    }

    // Subtle floating joystick indicator while dragging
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

  function drawHud(ctx, w) {
    const safe = bridge.getSafeRect();
    const y = safe.top + 22;
    const pillH = 32;

    // 1. Timer Pill (Left): ⏱ 45s
    const urgent = timeLeft <= 10;
    const timerW = 66;
    const timerX = safe.left;
    ctx.save();
    ctx.fillStyle = urgent ? 'rgba(127, 29, 29, 0.92)' : 'rgba(15, 23, 42, 0.86)';
    roundRectPath(ctx, timerX, y - pillH * 0.5, timerW, pillH, 16);
    ctx.fill();
    ctx.strokeStyle = urgent ? '#EF4444' : 'rgba(255, 212, 59, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = urgent ? '#FCA5A5' : '#FFD43B';
    ctx.font = '900 14px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`⏱${Math.ceil(timeLeft)}s`, timerX + timerW * 0.5, y + 1);

    // 4. Sound Button (Far Right): 🔊
    const soundCx = safe.right - 22;
    soundRect = drawSoundButton(ctx, soundCx, y, audio.muted);

    // Remaining horizontal span between Timer and Sound Button for Lv.X+Score & 5 Hearts
    const spanL = timerX + timerW + 6;
    const spanR = soundCx - 28;
    const spanW = Math.max(180, spanR - spanL);

    // 3. 5 Forgiving Hearts Pill (Right-Center): ❤️❤️❤️❤️❤️
    const heartsW = Math.min(96, spanW * 0.42);
    const heartsX = spanR - heartsW;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    roundRectPath(ctx, heartsX, y - pillH * 0.5, heartsW, pillH, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.42)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.font = '700 12px system-ui, sans-serif';
    const stepH = (heartsW - 14) / MAX_HEARTS;
    for (let i = 0; i < MAX_HEARTS; i++) {
      ctx.globalAlpha = i < hearts ? 1 : 0.25;
      ctx.fillText('❤️', heartsX + 7 + stepH * (i + 0.5), y + 1);
    }
    ctx.globalAlpha = 1;

    // 2. Lv.X XP Progress + Score Pill (Center-Left)
    const lvX = spanL;
    const lvW = Math.max(96, heartsX - 6 - lvX);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    roundRectPath(ctx, lvX, y - pillH * 0.5, lvW, pillH, 16);
    ctx.fill();
    ctx.strokeStyle = level === 5 ? '#FFD43B' : 'rgba(56, 189, 248, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Integrated XP progress bar inside bottom of Lv pill
    let xpFrac = 1;
    if (level < 5) {
      const curFloor = WEAPON_LEVELS[level].xpReq;
      const nextReq = WEAPON_LEVELS[level + 1].xpReq;
      xpFrac = clamp((xp - curFloor) / Math.max(1, nextReq - curFloor), 0, 1);
    }
    const barPad = 10;
    const barW = lvW - barPad * 2;
    const barY = y + pillH * 0.5 - 7;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    roundRectPath(ctx, lvX + barPad, barY, barW, 4, 2);
    ctx.fill();
    ctx.fillStyle = level === 5 ? '#FFD43B' : '#38BDF8';
    roundRectPath(ctx, lvX + barPad, barY, Math.max(4, barW * xpFrac), 4, 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
    const lvLabel = level === 5 ? `Lv.5满 · ${score}分` : `Lv.${level} · ${score}分`;
    ctx.fillText(lvLabel, lvX + lvW * 0.5, y - 3, lvW - 12);
    ctx.restore();
  }

  function draw(ctx, w, h) {
    if (!layoutReady) layout(w, h);

    ctx.save();
    juice.applyShake(ctx);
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

    drawTouchGuideAndJoystick(ctx, w, h);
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
    pointerActive = false;
    pointerId = null;
    keys.up = false;
    keys.down = false;
    keys.left = false;
    keys.right = false;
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
