import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, EGGY_INFO, HUNTERS, SURVIVORS } from '../../../shared/assets.js';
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

const HERO_CHOICES = ['yellow', 'pink', 'blue', 'red'];
const PATROL_POOL = ['clown', 'stella', 'eileen', 'catgirl', 'elephant', 'heather'];

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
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

function hunterById(id) {
  return HUNTERS.find((h) => h.id === id) || HUNTERS[0];
}

export function createDetail(progress, bridge) {
  const audio = progress._audio || (progress._audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  const juice = createJuice();

  const endlessGoal = createEndlessGoal(
    progress,
    't1_rescue',
    450,
    ['🌱提灯新秀', '⚡潜行领队', '🔥蛇阵大师', '💎庄园魅影', '👑暗夜救世神'],
  );

  assets.preload([
    ...SURVIVORS.map((s) => ['survivors', s.id]),
    ...PATROL_POOL.map((id) => ['hunters', id]),
    ['eggies', 'yellow_walk'], ['eggies', 'yellow_pose'], ['eggies', 'yellow_sit'], ['eggies', 'yellow_std'],
    ['eggies', 'pink_walk'], ['eggies', 'pink_pose'], ['eggies', 'pink_sit'], ['eggies', 'pink_std'],
    ['eggies', 'blue_walk'], ['eggies', 'blue_pose'], ['eggies', 'blue_sit'], ['eggies', 'blue_std'],
    ['eggies', 'red_run1'], ['eggies', 'red_cheer'], ['eggies', 'red_sit'], ['eggies', 'red_std'],
    ['props', 'prop_fish'], ['props', 'prop_headphones'],
  ]);

  let W = 390;
  let H = 844;
  let t = 0;

  let phase = 'play'; // 'play' | 'caught' | 'result'
  let phaseTimer = 0;
  let elapsed = 0;
  let manorFloor = 1;
  let evacBatches = 0;
  let bountyMult = 1.0;
  let voluntaryCashOut = false;

  // Courtyard playfield bounds
  let bounds = { left: 24, right: 366, top: 140, bottom: 800 };
  let gateRect = { x: 120, y: 88, w: 156, h: 42 };
  let heroChipRects = [];
  let soundRect = null;
  let cashOutRect = null;
  let resultBtnRect = null;
  let resultExtraBtnRect = null;

  // Hero Eggy & Snake Trail
  let heroEggyId = HERO_CHOICES.includes(progress.selectedEggy) ? progress.selectedEggy : 'yellow';
  let hero = { x: 195, y: 520, angle: -Math.PI * 0.5, speed: 0 };
  let pathHistory = [];
  let snakeTail = []; // [{ id, info, pop }]

  // Touch / Pointer steering
  let pointerActive = false;
  let pointerId = null;
  let dragOrigin = { x: 0, y: 0 };
  let dragCurr = { x: 0, y: 0 };
  let hasSteered = false;

  // World entities
  let survivorDeck = [];
  let fieldSurvivors = []; // [{ id, info, x, y, phase }]
  let hunters = []; // [{ id, x, y, angle, tx, ty, speed, detect }]
  let respawnTimers = []; // [seconds]
  let flyingHunters = []; // [{ id, x, y, vx, vy, rot, life }]
  let scatteredAnims = []; // [{ id, x, y, vx, vy, life }]
  let gateDives = []; // [{ id, x, y, tx, ty, p }]
  let pickups = []; // [{ type: 'prop_fish' | 'prop_headphones', x, y, life }]

  // Buffs, stats & endings
  let hearts = 3;
  let score = 0;
  let invulnTimer = 0;
  let fishTimer = 0;
  let speedTimer = 0;
  let pickupSpawnTimer = 4.2;
  let thirdHunterSpawned = false;
  let gateOpen = false;
  let redFlash = 0;
  let goldFlash = 0;
  let lastKillerId = 'clown';

  let totalBanked = 0;
  let maxBatchBanked = 0;
  let hunterKos = 0;
  const uniqueBanked = new Set();

  function getGateReq() {
    return manorFloor <= 1 ? 3 : 4;
  }

  function getFloorQuota() {
    return Math.min(8, 5 + Math.floor(manorFloor * 0.5));
  }

  function addScore(pts) {
    if (pts <= 0) return 0;
    const gained = Math.round(pts);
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

  function updateLayoutBounds(w, h) {
    W = w;
    H = h;
    const safe = bridge.getSafeRect();
    const gateW = 166;
    gateRect = {
      x: w * 0.5 - gateW * 0.5,
      y: safe.top + 76,
      w: gateW,
      h: 42,
    };
    // Reserve dedicated bottom strip (safe.bottom - 78) so NO survivor or hunter ever overlaps bottom Eggy chips or badge!
    bounds = {
      left: safe.left + 16,
      right: safe.right - 16,
      top: gateRect.y + gateRect.h + 10,
      bottom: safe.bottom - 78,
    };

    const chipSize = 44;
    const chipGap = 10;
    const totalChipW = HERO_CHOICES.length * chipSize + (HERO_CHOICES.length - 1) * chipGap;
    const chipStartX = w * 0.5 - totalChipW * 0.5;
    const chipY = safe.bottom - chipSize - 4;
    heroChipRects = HERO_CHOICES.map((id, idx) => ({
      id,
      x: chipStartX + idx * (chipSize + chipGap),
      y: chipY,
      w: chipSize,
      h: chipSize,
    }));
  }

  function nextSurvivorInfo() {
    if (survivorDeck.length === 0) {
      survivorDeck = shuffle(SURVIVORS);
    }
    return survivorDeck.pop();
  }

  function randomSafePoint(minDistHero = 95, minDistHunter = 80) {
    const pad = 26;
    const x0 = bounds.left + pad;
    const x1 = Math.max(x0 + 20, bounds.right - pad);
    const y0 = bounds.top + pad + 18;
    const y1 = Math.max(y0 + 40, bounds.bottom - pad - 22);

    for (let tries = 0; tries < 24; tries++) {
      const rx = x0 + Math.random() * (x1 - x0);
      const ry = y0 + Math.random() * (y1 - y0);
      if (Math.hypot(rx - hero.x, ry - hero.y) < minDistHero) continue;
      let bad = false;
      for (const hu of hunters) {
        if (Math.hypot(rx - hu.x, ry - hu.y) < minDistHunter) { bad = true; break; }
      }
      for (const fs of fieldSurvivors) {
        if (Math.hypot(rx - fs.x, ry - fs.y) < 48) { bad = true; break; }
      }
      if (!bad) return { x: rx, y: ry };
    }
    return {
      x: x0 + Math.random() * (x1 - x0),
      y: y0 + Math.random() * (y1 - y0),
    };
  }

  function spawnFieldSurvivorsToQuota(quota = 5) {
    while (fieldSurvivors.length < quota) {
      const info = nextSurvivorInfo();
      const pt = randomSafePoint(96, 65);
      fieldSurvivors.push({
        id: info.id,
        info,
        x: pt.x,
        y: pt.y,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  function pickHunterWaypoint() {
    const pad = 34;
    const x0 = bounds.left + pad;
    const x1 = Math.max(x0 + 20, bounds.right - pad);
    const y0 = bounds.top + pad + 16;
    const y1 = Math.max(y0 + 40, bounds.bottom - pad - 20);
    return {
      x: x0 + Math.random() * (x1 - x0),
      y: y0 + Math.random() * (y1 - y0),
    };
  }

  function spawnHunter(preferredId, cornerIdx = 0, forceTopCorner = false) {
    const usedIds = new Set(hunters.map((h) => h.id));
    const id = preferredId && !usedIds.has(preferredId)
      ? preferredId
      : (PATROL_POOL.find((hid) => !usedIds.has(hid)) || PATROL_POOL[cornerIdx % PATROL_POOL.length]);

    const corners = [
      { x: bounds.left + 38, y: bounds.top + 44 },
      { x: bounds.right - 38, y: bounds.top + 44 },
      { x: bounds.left + 38, y: bounds.bottom - 48 },
      { x: bounds.right - 38, y: bounds.bottom - 48 },
    ];

    let best = corners[cornerIdx % corners.length];
    if (!forceTopCorner) {
      let bestDist = -1;
      for (const c of corners) {
        const occupied = hunters.some((h) => Math.hypot(h.x - c.x, h.y - c.y) < 60);
        if (occupied) continue;
        const d = Math.hypot(c.x - hero.x, c.y - hero.y);
        if (d > bestDist) {
          bestDist = d;
          best = c;
        }
      }
    }

    const wp = forceTopCorner
      ? {
          x: cornerIdx % 2 === 0 ? bounds.left + 44 : bounds.right - 44,
          y: bounds.top + (bounds.bottom - bounds.top) * 0.42,
        }
      : pickHunterWaypoint();

    hunters.push({
      id,
      x: best.x,
      y: best.y,
      angle: Math.atan2(wp.y - best.y, wp.x - best.x),
      tx: wp.x,
      ty: wp.y,
      speed: Math.min(106, 76 + manorFloor * 3.5 + hunters.length * 5),
      detect: 0,
    });
  }

  function resetPathHistory() {
    pathHistory = [];
    for (let i = 0; i < 80; i++) {
      pathHistory.push({ x: hero.x, y: hero.y + i * 4 });
    }
  }

  function samplePathAtDistance(targetDist) {
    if (pathHistory.length === 0) return { x: hero.x, y: hero.y };
    let acc = 0;
    let prev = { x: hero.x, y: hero.y };
    for (let i = 0; i < pathHistory.length; i++) {
      const cur = pathHistory[i];
      const seg = Math.hypot(cur.x - prev.x, cur.y - prev.y);
      if (acc + seg >= targetDist && seg > 0.001) {
        const f = (targetDist - acc) / seg;
        return {
          x: prev.x + (cur.x - prev.x) * f,
          y: prev.y + (cur.y - prev.y) * f,
        };
      }
      acc += seg;
      prev = cur;
    }
    return pathHistory[pathHistory.length - 1];
  }

  function buildRun() {
    updateLayoutBounds(W, H);
    phase = 'play';
    phaseTimer = 0;
    elapsed = 0;
    manorFloor = 1;
    evacBatches = 0;
    bountyMult = 1.0;
    voluntaryCashOut = false;

    hero = {
      x: W * 0.5,
      y: bounds.top + (bounds.bottom - bounds.top) * 0.65,
      angle: -Math.PI * 0.5,
      speed: 0,
    };
    resetPathHistory();
    snakeTail = [];

    pointerActive = false;
    pointerId = null;
    hasSteered = false;

    survivorDeck = shuffle(SURVIVORS);
    fieldSurvivors = [];
    hunters = [];
    respawnTimers = [];
    flyingHunters = [];
    scatteredAnims = [];
    gateDives = [];
    pickups = [];

    hearts = 3;
    score = 0;
    invulnTimer = 0;
    fishTimer = 0;
    speedTimer = 0;
    pickupSpawnTimer = 3.2;
    thirdHunterSpawned = false;
    gateOpen = false;
    redFlash = 0;
    goldFlash = 0;
    lastKillerId = 'clown';

    totalBanked = 0;
    maxBatchBanked = 0;
    hunterKos = 0;
    uniqueBanked.clear();
    juice.clear();
    endlessGoal.reset();

    // Spawn 2 initial patrolling Hunters in top-left & top-right corners (well clear of starter rescue line!)
    spawnHunter('clown', 0, true);
    spawnHunter('stella', 1, true);

    // Place 1 guaranteed safe stranded survivor directly 56px ahead of Hero Eggy for instant first rescue!
    const starterInfo = nextSurvivorInfo();
    fieldSurvivors.push({
      id: starterInfo.id,
      info: starterInfo,
      x: hero.x,
      y: Math.max(bounds.top + 36, hero.y - 56),
      phase: 0,
    });
    spawnFieldSurvivorsToQuota(getFloorQuota());
  }

  function spawnPickup() {
    if (pickups.length >= 2) return;
    const pt = randomSafePoint(65, 50);
    const hasFish = pickups.some((p) => p.type === 'prop_fish');
    const type = !hasFish && Math.random() < 0.65 ? 'prop_fish' : 'prop_headphones';
    pickups.push({
      type,
      x: pt.x,
      y: pt.y,
      life: 13.0,
    });
  }

  function bankSquadAtGate(fullSweep = false) {
    const n = snakeTail.length;
    if (n <= 0) return;
    evacBatches++;
    const batchNum = evacBatches;
    const rawPts = 180 * n + n * n * 28 + (fullSweep ? 260 : 0);
    const pts = addScore(Math.round(rawPts * bountyMult));
    totalBanked += n;
    maxBatchBanked = Math.max(maxBatchBanked, n);

    const gx = gateRect.x + gateRect.w * 0.5;
    const gy = gateRect.y + gateRect.h * 0.5;

    snakeTail.forEach((member, idx) => {
      uniqueBanked.add(member.id);
      const pos = samplePathAtDistance((idx + 1) * 28);
      gateDives.push({
        id: member.id,
        x: pos.x,
        y: pos.y,
        tx: gx + (Math.random() - 0.5) * 34,
        ty: gy,
        p: -idx * 0.06,
      });
    });
    snakeTail = [];

    const healed = batchNum % 2 === 0 && hearts < 3;
    if (healed) {
      hearts = Math.min(3, hearts + 1);
    }

    // Seamless transition to Manor Floor N+1 with higher bounty multiplier & golden Salted-Fish invincibility sprint!
    manorFloor++;
    bountyMult = +(1 + (manorFloor - 1) * 0.25).toFixed(2);
    gateOpen = false;
    fishTimer = Math.max(fishTimer, 3.2);
    speedTimer = Math.max(speedTimer, 2.4);
    invulnTimer = Math.max(invulnTimer, 3.2);
    goldFlash = 0.85;

    fieldSurvivors = [];
    spawnFieldSurvivorsToQuota(getFloorQuota());
    spawnPickup();

    const totalHunters = hunters.length + respawnTimers.length;
    if (manorFloor >= 2 && totalHunters < 3) {
      thirdHunterSpawned = true;
      spawnHunter('eileen', 2);
    } else if (manorFloor >= 4 && totalHunters < 4) {
      spawnHunter('catgirl', 3);
    }

    audio.play('win', 0.88, 1.08);
    audio.play('firework', 0.82, 1.05);
    audio.play('rocket', 0.78, 1.12);
    juice.hitStop(0.055);
    juice.flash('#FFD43B', 0.22, 0.09);
    juice.punch(13, 0, -1, 0.028);
    juice.slash(gx, gy + 14, 0.35, 108, '#FFD43B', 8);
    juice.burst(gx, gy + 16, 38, ['#FFD43B', '#38BDF8', '#FF7EB6', '#8CE99A'], 360, 8);
    juice.ring(gx, gy + 16, 145, '#FFD43B');
    const healTag = healed ? ' · 生命+1' : '';
    juice.floatText(W * 0.5, gy + 48, `🚪 第 ${batchNum} 批全员撤离! +${pts}${healTag}`, '#FFD43B', 21);
    juice.floatText(W * 0.5, gy + 76, `赏金×${bountyMult.toFixed(2)} · 潜入第 ${manorFloor} 层暗夜庄园!`, '#38BDF8', 18);
  }

  function handleHeroHit(hu) {
    lastKillerId = hu.id;
    hearts = Math.max(0, hearts - 1);
    invulnTimer = 2.4;
    hu.detect = 0;
    redFlash = 0.82;
    audio.play('slam', 0.88, 0.96);
    audio.play('alarm', 0.78, 1.12);
    juice.hitStop(0.048);
    juice.flash('#EF4444', 0.24, 0.08);
    juice.punch(13, 0, 1, 0.025);
    juice.slash(hero.x, hero.y, 0.5, 78, '#FF595E', 7);
    juice.burst(hero.x, hero.y, 24, ['#EF4444', '#FFD43B', '#FFFFFF'], 300, 7);

    // Scatter up to 2 tail survivors on hit if squad has tail
    if (snakeTail.length > 0 && hearts > 0) {
      const lost = Math.min(2, snakeTail.length);
      for (let k = 0; k < lost; k++) {
        const popped = snakeTail.pop();
        const ang = Math.random() * Math.PI * 2;
        scatteredAnims.push({
          id: popped.id,
          x: hero.x,
          y: hero.y,
          vx: Math.cos(ang) * 180,
          vy: Math.sin(ang) * 180 - 60,
          life: 0.75,
        });
      }
      juice.floatText(hero.x, hero.y - 36, `💥 被发现了! 吓散${lost}名队友!`, '#FF595E', 22);
    } else {
      juice.floatText(hero.x, hero.y - 36, '💥 被追捕撞到! -1❤️', '#FF595E', 23);
    }

    if (hearts <= 0) {
      voluntaryCashOut = false;
      phase = 'caught';
      phaseTimer = 0;
      pointerActive = false;
      audio.play('fail', 0.85, 0.92);
    } else {
      // Ensure enough survivors remain on the floor so the Escape Gate can never soft-lock!
      const needOnField = Math.max(1, getGateReq() - snakeTail.length);
      if (fieldSurvivors.length < needOnField) {
        spawnFieldSurvivorsToQuota(needOnField + 1);
      }

      // Knock Hunter back & turn 180° toward farthest corner so they NEVER camp or double-hit!
      const awayAng = Math.atan2(hu.y - hero.y, hu.x - hero.x);
      hu.x = Math.max(bounds.left + 26, Math.min(bounds.right - 26, hu.x + Math.cos(awayAng) * 72));
      hu.y = Math.max(bounds.top + 26, Math.min(bounds.bottom - 26, hu.y + Math.sin(awayAng) * 72));
      hu.angle = awayAng;
      const corners = [
        { x: bounds.left + 38, y: bounds.top + 48 },
        { x: bounds.right - 38, y: bounds.top + 48 },
        { x: bounds.left + 38, y: bounds.bottom - 68 },
        { x: bounds.right - 38, y: bounds.bottom - 68 },
      ];
      let farCorner = corners[0];
      let farD = -1;
      for (const c of corners) {
        const d = Math.hypot(c.x - hero.x, c.y - hero.y);
        if (d > farD) { farD = d; farCorner = c; }
      }
      hu.tx = farCorner.x;
      hu.ty = farCorner.y;
    }
  }

  function computeEnding() {
    const snap = endlessGoal.getSnapshot(score);
    if (!voluntaryCashOut && hearts <= 0) {
      const hInfo = hunterById(lastKillerId);
      return {
        title: evacBatches >= 2 ? snap.currentTitle : '🧸 庄园迷路小蛋仔',
        badge: `被 ${hInfo.short} 拦下 · 闯至第 ${manorFloor} 层 · 撤离 ${totalBanked} 人`,
        subtitle: `累计 ${evacBatches} 批撤离 · 最高纪录 ${endlessGoal.best} 分`,
        img: assets.getHunter(lastKillerId),
        accent: '#FF595E',
      };
    }
    if (evacBatches >= 4 || totalBanked >= 16) {
      return {
        title: `${snap.currentTitle} · 暗夜救世主`,
        badge: `🚪 连撤 ${evacBatches} 批 (${totalBanked}人) · 潜入第 ${manorFloor} 层!`,
        subtitle: `最长单波 ${maxBatchBanked} 人蛇阵 · 反杀追捕 ${hunterKos} 次 · 最高 ${endlessGoal.best} 分`,
        img: assets.getEggy(heroEggyId, 'pose'),
        accent: '#FFD43B',
      };
    }
    if (hunterKos >= 2) {
      return {
        title: `${snap.currentTitle} · 咸鱼霸主`,
        badge: `🐟 咸鱼风车撞飞追捕 ${hunterKos} 次 · 撤离 ${totalBanked} 人!`,
        subtitle: `潜入第 ${manorFloor} 层庄园 · 最高纪录 ${endlessGoal.best} 分`,
        img: assets.getProp('prop_fish'),
        accent: '#FFD43B',
      };
    }
    if (evacBatches >= 1 || totalBanked >= 1) {
      return {
        title: snap.currentTitle,
        badge: `⛩️ 第 ${manorFloor} 层庄园 · 已撤离 ${evacBatches} 批共 ${totalBanked} 人`,
        subtitle: `最长 ${maxBatchBanked} 人长蛇冲门 · 最高纪录 ${endlessGoal.best} 分`,
        img: assets.getSurvivor('bomber'),
        accent: '#38BDF8',
      };
    }
    return {
      title: snap.currentTitle,
      badge: `🔦 第 ${manorFloor} 层潜行中 · 当前跟随 ${snakeTail.length} 人`,
      subtitle: `救够 ${getGateReq()} 人开门或清场直撤 · 最高纪录 ${endlessGoal.best} 分`,
      img: assets.getEggy(heroEggyId, 'pose'),
      accent: '#8CE99A',
    };
  }

  function layout(w, h) {
    const prevW = W;
    const prevH = H;
    const sizeChanged = Math.abs(w - prevW) > 1 || Math.abs(h - prevH) > 1;
    updateLayoutBounds(w, h);
    if (sizeChanged && !hasSteered && elapsed === 0 && phase === 'play') {
      buildRun();
      return;
    }
    if (prevW > 0 && prevH > 0) {
      hero.x = Math.max(bounds.left + 18, Math.min(bounds.right - 18, hero.x));
      hero.y = Math.max(bounds.top + 18, Math.min(bounds.bottom - 18, hero.y));
      for (let i = 0; i < fieldSurvivors.length; i++) {
        const fs = fieldSurvivors[i];
        fs.x = Math.max(bounds.left + 24, Math.min(bounds.right - 24, fs.x));
        fs.y = Math.max(bounds.top + 30, Math.min(bounds.bottom - 30, fs.y));
      }
      for (let i = 0; i < hunters.length; i++) {
        const hu = hunters[i];
        hu.x = Math.max(bounds.left + 24, Math.min(bounds.right - 24, hu.x));
        hu.y = Math.max(bounds.top + 30, Math.min(bounds.bottom - 30, hu.y));
        hu.tx = Math.max(bounds.left + 24, Math.min(bounds.right - 24, hu.tx));
        hu.ty = Math.max(bounds.top + 30, Math.min(bounds.bottom - 30, hu.ty));
      }
      for (let i = 0; i < pickups.length; i++) {
        const pk = pickups[i];
        pk.x = Math.max(bounds.left + 24, Math.min(bounds.right - 24, pk.x));
        pk.y = Math.max(bounds.top + 30, Math.min(bounds.bottom - 30, pk.y));
      }
    }
  }

  function update(dt) {
    t += dt;
    redFlash = Math.max(0, redFlash - dt * 2.2);
    goldFlash = Math.max(0, goldFlash - dt * 1.8);
    juice.update(dt);

    const simDt = juice.consumeDt(dt);

    if (phase === 'caught') {
      phaseTimer += dt;
      if (phaseTimer >= 1.2) {
        phase = 'result';
        phaseTimer = 0;
      }
      return;
    }
    if (phase !== 'play') return;

    if (hasSteered) {
      elapsed += simDt;
    }
    invulnTimer = Math.max(0, invulnTimer - simDt);
    fishTimer = Math.max(0, fishTimer - simDt);
    speedTimer = Math.max(0, speedTimer - simDt);

    // Spawn 3rd patrolling Hunter if lingering long on Floor 1!
    if (!thirdHunterSpawned && elapsed >= 26.0 && hunters.length + respawnTimers.length < 3) {
      thirdHunterSpawned = true;
      spawnHunter('eileen', 2);
      audio.play('alarm', 0.65, 1.05);
      juice.floatText(W * 0.5, bounds.top + 40, '⚠️ 追捕者增援出没!', '#FF595E', 22);
    }

    // Respawn knocked-out Hunters
    for (let i = respawnTimers.length - 1; i >= 0; i--) {
      respawnTimers[i] -= simDt;
      if (respawnTimers[i] <= 0) {
        respawnTimers.splice(i, 1);
        spawnHunter(null, Math.floor(Math.random() * 4));
      }
    }

    // Spawn power-ups (prop_fish & prop_headphones)
    pickupSpawnTimer -= simDt;
    if (pickupSpawnTimer <= 0) {
      pickupSpawnTimer = 6.0;
      spawnPickup();
    }
    for (let i = pickups.length - 1; i >= 0; i--) {
      pickups[i].life -= simDt;
      if (pickups[i].life <= 0) pickups.splice(i, 1);
    }

    // Escape Gate opening check (getGateReq()+ rescued followers!)
    const shouldOpen = snakeTail.length >= getGateReq();
    if (shouldOpen && !gateOpen) {
      gateOpen = true;
      audio.play('firework', 0.72, 1.15);
      audio.play('coin', 0.72, 1.2);
      juice.punch(6, 0, -1, 0.014);
      juice.ring(gateRect.x + gateRect.w * 0.5, gateRect.y + gateRect.h * 0.5, 110, '#FFD43B');
      juice.floatText(W * 0.5, gateRect.y + 62, '⛩️ 逃生大门已开! 可冲门或清场连救!', '#FFD43B', 19);
    } else if (!shouldOpen) {
      gateOpen = false;
    }

    // --- Hero Steering & Movement ---
    let inputX = 0;
    let inputY = 0;
    let activeInput = false;

    if (pointerActive) {
      // Direct finger-target pursuit or 5px-deadzone floating joystick!
      const toFingerX = dragCurr.x - hero.x;
      const toFingerY = dragCurr.y - hero.y;
      const toFingerDist = Math.hypot(toFingerX, toFingerY);
      const dx = dragCurr.x - dragOrigin.x;
      const dy = dragCurr.y - dragOrigin.y;
      const dragDist = Math.hypot(dx, dy);
      if (dragDist > 5) {
        inputX = dx / dragDist;
        inputY = dy / dragDist;
        activeInput = true;
        if (!hasSteered) {
          hasSteered = true;
          invulnTimer = Math.max(invulnTimer, 1.2);
        }
        if (dragDist > 50) {
          dragOrigin.x = dragCurr.x - inputX * 50;
          dragOrigin.y = dragCurr.y - inputY * 50;
        }
      } else if (toFingerDist > 8) {
        inputX = toFingerX / toFingerDist;
        inputY = toFingerY / toFingerDist;
        activeInput = true;
        if (!hasSteered) {
          hasSteered = true;
          invulnTimer = Math.max(invulnTimer, 1.2);
        }
      }
    }

    // +14% brisker player move speed (246 -> 280, 305 -> 348)
    const maxSpeed = (speedTimer > 0 ? 348 : 280) * (fishTimer > 0 ? 1.1 : 1);

    if (activeInput) {
      const targetAngle = Math.atan2(inputY, inputX);
      hero.angle = lerpAngle(hero.angle, targetAngle, 1 - Math.exp(-22 * simDt));
      hero.speed = maxSpeed;
    } else {
      // Lifting thumb stops cleanly for stealth positioning!
      hero.speed = 0;
    }

    if (hero.speed > 0) {
      hero.x += Math.cos(hero.angle) * hero.speed * simDt;
      hero.y += Math.sin(hero.angle) * hero.speed * simDt;

      // Keep inside courtyard walls (allow reaching top Escape Gate alcove when gateOpen!)
      const r = 18;
      if (hero.x < bounds.left + r) {
        hero.x = bounds.left + r;
      } else if (hero.x > bounds.right - r) {
        hero.x = bounds.right - r;
      }

      const inGateCorridor = gateOpen && Math.abs(hero.x - W * 0.5) < gateRect.w * 0.45;
      const minTop = inGateCorridor ? gateRect.y + 16 : bounds.top + r;
      if (hero.y < minTop) hero.y = minTop;
      if (hero.y > bounds.bottom - r) hero.y = bounds.bottom - r;

      // Record path breadcrumb every 4px moved so snake spacing stays crisp!
      const headPt = pathHistory[0];
      if (!headPt || Math.hypot(hero.x - headPt.x, hero.y - headPt.y) >= 4) {
        pathHistory.unshift({ x: hero.x, y: hero.y });
        if (pathHistory.length > 900) pathHistory.pop();
      }
    }

    // Check Escape Gate banking -> seamless transition to Floor N+1!
    if (gateOpen && snakeTail.length > 0) {
      const gx = gateRect.x + gateRect.w * 0.5;
      const gy = gateRect.y + gateRect.h;
      if (Math.abs(hero.x - gx) < gateRect.w * 0.48 && hero.y <= gy + 22) {
        bankSquadAtGate(false);
      }
    }

    // Check rescuing stranded Q-Chibi Survivors (+30% magnetic & pickup radius: 55px aura + 86px magnet, 96px + 234px during speedTimer!)
    const magnetRadius = speedTimer > 0 ? 234 : (hasSteered ? 86 : 0);
    const rescueRadius = speedTimer > 0 ? 96 : 55;
    let sweptAll = false;
    for (let i = fieldSurvivors.length - 1; i >= 0; i--) {
      const fs = fieldSurvivors[i];
      const dist = Math.hypot(fs.x - hero.x, fs.y - hero.y);
      if (magnetRadius > 0 && dist < magnetRadius && dist > 18) {
        const pull = (speedTimer > 0 ? 400 : 320) * simDt;
        fs.x += ((hero.x - fs.x) / dist) * pull;
        fs.y += ((hero.y - fs.y) / dist) * pull;
      }
      if (Math.hypot(fs.x - hero.x, fs.y - hero.y) <= rescueRadius) {
        fieldSurvivors.splice(i, 1);
        snakeTail.push({ id: fs.id, info: fs.info, pop: 1.0 });
        const rPts = addScore(Math.round(90 * bountyMult));
        audio.playCombo('pop', snakeTail.length, 0.80);
        audio.playCombo('coin', snakeTail.length - 1, 0.60);
        if (snakeTail.length % 3 === 0) audio.play('giggle', 0.6, 1.1);
        juice.punch(4, 0, -1, 0.008);
        juice.slash(fs.x, fs.y, 0.4, 48, '#FEF08A', 5);
        juice.burst(fs.x, fs.y, 14, ['#FFD43B', '#38BDF8', '#FFFFFF'], 210, 6);
        juice.ring(fs.x, fs.y, 64, '#FFD43B');
        juice.floatText(fs.x, fs.y - 22, `${fs.info.icon}${fs.info.name}入队! +${rPts}`, '#FEF08A', 19);
        if (fieldSurvivors.length === 0 && snakeTail.length > 0) {
          sweptAll = true;
        }
      }
    }
    if (sweptAll && snakeTail.length > 0) {
      bankSquadAtGate(true);
    }

    for (const m of snakeTail) {
      m.pop = Math.max(0, m.pop - dt * 3.5);
    }

    // Check grabbing Power-ups
    for (let i = pickups.length - 1; i >= 0; i--) {
      const pk = pickups[i];
      if (Math.hypot(pk.x - hero.x, pk.y - hero.y) <= 44) {
        pickups.splice(i, 1);
        juice.hitStop(0.032);
        juice.punch(7, 0, -1, 0.015);
        juice.slash(pk.x, pk.y, 0.4, 62, pk.type === 'prop_fish' ? '#FFD43B' : '#38BDF8', 6);
        if (pk.type === 'prop_fish') {
          fishTimer = 4.5;
          audio.play('rocket', 0.82, 1.05);
          audio.play('combo', 0.78, 1.15);
          juice.burst(pk.x, pk.y, 22, ['#FFD43B', '#F97316', '#FFFFFF'], 280, 7);
          juice.floatText(hero.x, hero.y - 34, '🐟 咸鱼大风车! 撞飞追捕!', '#FFD43B', 22);
        } else {
          speedTimer = 4.5;
          audio.play('combo', 0.82, 1.2);
          audio.play('boing', 0.72, 1.25);
          juice.burst(pk.x, pk.y, 22, ['#38BDF8', '#E879F9', '#FFFFFF'], 280, 7);
          juice.floatText(hero.x, hero.y - 34, '🎧 电音疾跑 · 磁铁吸人!', '#38BDF8', 22);
        }
      }
    }

    // Update Patrolling Hunters & Red Vision Cones
    const coneLen = 96;
    const coneHalfAng = 0.36;

    for (let i = hunters.length - 1; i >= 0; i--) {
      const hu = hunters[i];
      const dxw = hu.tx - hu.x;
      const dyw = hu.ty - hu.y;
      const dw = Math.hypot(dxw, dyw);
      if (dw < 20) {
        const wp = pickHunterWaypoint();
        hu.tx = wp.x;
        hu.ty = wp.y;
      } else {
        const desiredAng = Math.atan2(dyw, dxw);
        hu.angle = lerpAngle(hu.angle, desiredAng, 1 - Math.exp(-3.6 * simDt));
        hu.x += Math.cos(hu.angle) * hu.speed * simDt;
        hu.y += Math.sin(hu.angle) * hu.speed * simDt;
      }

      const dHero = Math.hypot(hero.x - hu.x, hero.y - hu.y);

      // Salted Fish Whirlwind Counter-Kill!
      if (fishTimer > 0 && dHero <= 58) {
        hunters.splice(i, 1);
        respawnTimers.push(3.5);
        hunterKos++;
        const koPts = addScore(Math.round(350 * bountyMult));
        const outAng = Math.atan2(hu.y - hero.y, hu.x - hero.x);
        flyingHunters.push({
          id: hu.id,
          x: hu.x,
          y: hu.y,
          vx: Math.cos(outAng) * 520,
          vy: Math.sin(outAng) * 520 - 180,
          rot: 0,
          life: 0.9,
        });
        audio.play('fish_slap', 0.92, 1.02);
        audio.play('slam', 0.85, 1.08);
        juice.hitStop(0.05);
        juice.flash('#FEF08A', 0.22, 0.08);
        juice.punch(12, Math.cos(outAng), Math.sin(outAng), 0.026);
        juice.slash(hu.x, hu.y, outAng + 0.5, 94, '#FEF08A', 8);
        juice.burst(hu.x, hu.y, 28, ['#FFD43B', '#4CC9F0', '#FF7EB6', '#FFFFFF'], 360, 8);
        juice.ring(hu.x, hu.y, 120, '#FFD43B');
        juice.floatText(hu.x, hu.y - 26, `🐟 +${koPts} 反杀追捕者!`, '#FFD43B', 24);
        continue;
      }

      if (invulnTimer <= 0 && fishTimer <= 0 && hasSteered) {
        const angToHero = Math.atan2(hero.y - hu.y, hero.x - hu.x);
        const inCone = dHero <= coneLen && Math.abs(normAngle(angToHero - hu.angle)) <= coneHalfAng;
        if (dHero <= 26) {
          handleHeroHit(hu);
          if (phase !== 'play') return;
        } else if (inCone) {
          hu.detect += simDt;
          if (hu.detect >= 0.50) {
            handleHeroHit(hu);
            if (phase !== 'play') return;
          }
        } else {
          hu.detect = Math.max(0, hu.detect - simDt * 2.5);
        }
      } else {
        hu.detect = 0;
      }
    }

    // Update flying KO'd Hunters, scattered chibi anims, and gate dives
    for (let i = flyingHunters.length - 1; i >= 0; i--) {
      const fh = flyingHunters[i];
      fh.life -= simDt;
      if (fh.life <= 0) { flyingHunters.splice(i, 1); continue; }
      fh.x += fh.vx * simDt;
      fh.y += fh.vy * simDt;
      fh.rot += 15 * simDt;
    }

    for (let i = scatteredAnims.length - 1; i >= 0; i--) {
      const sc = scatteredAnims[i];
      sc.life -= simDt;
      if (sc.life <= 0) { scatteredAnims.splice(i, 1); continue; }
      sc.x += sc.vx * simDt;
      sc.y += sc.vy * simDt;
      sc.vy += 260 * simDt;
    }

    for (let i = gateDives.length - 1; i >= 0; i--) {
      const gd = gateDives[i];
      gd.p += simDt * 2.4;
      if (gd.p >= 1) gateDives.splice(i, 1);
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
        // Allow tapping the 4 Hero Eggy chips in the dedicated bottom strip before starting to steer!
        if (!hasSteered) {
          for (const chip of heroChipRects) {
            if (hitRect(pt, chip)) {
              heroEggyId = chip.id;
              progress.selectedEggy = chip.id;
              audio.play('pop', 0.75, 1.15);
              juice.ring(chip.x + chip.w * 0.5, chip.y + chip.h * 0.5, 46, '#FFD43B');
              return;
            }
          }
        }
        pointerActive = true;
        pointerId = pt.id;
        dragOrigin = { x: pt.x, y: pt.y };
        dragCurr = { x: pt.x, y: pt.y };
      }
    } else if (type === 'pointermove') {
      if (pointerActive && (pointerId === null || pt.id === pointerId)) {
        dragCurr = { x: pt.x, y: pt.y };
      }
    } else if (type === 'pointerup' || type === 'pointercancel') {
      if (pointerId === null || pt.id === pointerId) {
        pointerActive = false;
        pointerId = null;
      }
    }
  }

  function drawCourtyard(ctx, w, h) {
    // Deep midnight haunted manor courtyard background (offscreen-baked — C2D-06 safe!)
    drawCachedBg(ctx, w, h, '#070a1c', '#090c1e', '#131a3a');

    // Inner stone courtyard floor
    ctx.save();
    const padX = bounds.left - 6;
    const padY = bounds.top - 6;
    const pw = bounds.right - bounds.left + 12;
    const ph = bounds.bottom - bounds.top + 12;

    ctx.fillStyle = '#172040';
    roundRectPath(ctx, padX, padY, pw, ph, 20);
    ctx.fill();

    // Tiled cobblestone pattern (inset cleanly from rounded corners — zero ctx.clip())
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.11)';
    ctx.lineWidth = 1.5;
    const step = 44;
    const inset = 14;
    for (let x = padX + step; x <= padX + pw - step * 0.4; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, padY + inset);
      ctx.lineTo(x, padY + ph - inset);
      ctx.stroke();
    }
    for (let y = padY + step; y <= padY + ph - step * 0.4; y += step) {
      ctx.beginPath();
      ctx.moveTo(padX + inset, y);
      ctx.lineTo(padX + pw - inset, y);
      ctx.stroke();
    }
    ctx.restore();

    // Stone courtyard border wall
    ctx.strokeStyle = '#3B4B6B';
    ctx.lineWidth = 5;
    roundRectPath(ctx, padX, padY, pw, ph, 20);
    ctx.stroke();

    // Grand Escape Gate at Top-Center!
    const gx = gateRect.x;
    const gy = gateRect.y;
    const gw = gateRect.w;
    const gh = gateRect.h;
    const gcx = gx + gw * 0.5;
    const gcy = gy + gh * 0.5;

    if (gateOpen) {
      // Glowing golden escape halo (zero per-frame gradient alloc!)
      ctx.fillStyle = 'rgba(250, 204, 21, 0.20)';
      ctx.beginPath();
      ctx.arc(gcx, gcy + 16, 86 + Math.sin(t * 7) * 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
      ctx.beginPath();
      ctx.arc(gcx, gcy + 12, 48, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = gateOpen ? '#422006' : '#1E293B';
    roundRectPath(ctx, gx, gy, gw, gh, 14);
    ctx.fill();
    ctx.strokeStyle = gateOpen ? '#FFD43B' : '#64748B';
    ctx.lineWidth = gateOpen ? 3.5 : 2.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (gateOpen) {
      ctx.fillStyle = '#FEF08A';
      ctx.font = '900 14px "PingFang SC", system-ui, sans-serif';
      const est = Math.round((180 * snakeTail.length + snakeTail.length * snakeTail.length * 28) * bountyMult);
      const multPreview = snakeTail.length > 0 ? `冲门得+${est}` : '逃生大门已开!';
      ctx.fillText(`⛩️ ${multPreview}`, gcx, gcy, gw - 12);
    } else {
      const req = getGateReq();
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '800 12.5px "PingFang SC", system-ui, sans-serif';
      ctx.fillText(`🔒 救够${req}人开门 (${snakeTail.length}/${req})`, gcx, gcy, gw - 12);
    }
    ctx.restore();
  }

  function findNearestSafeSurvivor() {
    if (fieldSurvivors.length === 0) return null;
    let best = fieldSurvivors[0];
    let bestScore = Infinity;
    for (let i = 0; i < fieldSurvivors.length; i++) {
      const fs = fieldSurvivors[i];
      const dHero = Math.hypot(fs.x - hero.x, fs.y - hero.y);
      let dangerPenalty = 0;
      if (fishTimer <= 0) {
        for (let j = 0; j < hunters.length; j++) {
          const dHu = Math.hypot(fs.x - hunters[j].x, fs.y - hunters[j].y);
          if (dHu < 85) dangerPenalty += (85 - dHu) * 2.5;
        }
      }
      const sc = dHero + dangerPenalty;
      if (sc < bestScore) {
        bestScore = sc;
        best = fs;
      }
    }
    return best;
  }

  function drawEntities(ctx) {
    // 1. Hero Warm Golden Flashlight Cone & Crisp Glowing Rescue Aura Ring (r = 42px)
    ctx.save();
    ctx.translate(hero.x, hero.y);
    ctx.rotate(hero.angle);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.24)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(148, -52);
    ctx.lineTo(148, 52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(254, 240, 138, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(96, -34);
    ctx.lineTo(96, 34);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Subtle glowing rescue aura ring (r = 55px / 96px) around Hero Eggy!
    ctx.save();
    const auraR = speedTimer > 0 ? 96 : 55;
    ctx.fillStyle = speedTimer > 0 ? 'rgba(56, 189, 248, 0.11)' : 'rgba(255, 212, 59, 0.11)';
    ctx.beginPath();
    ctx.arc(hero.x, hero.y, auraR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = speedTimer > 0 ? 'rgba(56, 189, 248, 0.55)' : 'rgba(255, 212, 59, 0.52)';
    ctx.lineWidth = 2.2;
    if (speedTimer > 0) ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(hero.x, hero.y, auraR + Math.sin(t * 7) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 2. Power-up Capsules on Map (prop_fish & prop_headphones)
    for (const pk of pickups) {
      const isFish = pk.type === 'prop_fish';
      const col = isFish ? '#FFD43B' : '#38BDF8';
      const bob = Math.sin(t * 6 + pk.x) * 4;
      ctx.save();
      ctx.fillStyle = isFish ? 'rgba(250, 204, 21, 0.24)' : 'rgba(56, 189, 248, 0.24)';
      ctx.beginPath();
      ctx.arc(pk.x, pk.y + bob, 26 + Math.sin(t * 8) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      drawSprite(ctx, assets.getProp(pk.type), pk.x, pk.y + bob, 44, 44, { rot: Math.sin(t * 4) * 0.2 });
      drawBadge(ctx, pk.x, pk.y + 30 + bob, isFish ? '🐟反杀风车' : '🎧加速吸铁', {
        bg: 'rgba(15,23,42,0.88)',
        color: col,
        border: col,
        fontSize: 10,
        h: 19,
        padX: 6,
      });
      ctx.restore();
    }

    // 3. Stranded Q-Chibi Survivors waiting for rescue!
    for (const fs of fieldSurvivors) {
      const tremble = Math.sin(t * 18 + fs.phase) * 2.2;
      const ringR = 23 + Math.sin(t * 6 + fs.phase) * 2.5;
      ctx.save();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.18)';
      ctx.beginPath();
      ctx.arc(fs.x, fs.y + 4, ringR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      drawSprite(ctx, assets.getSurvivor(fs.id), fs.x + tremble, fs.y, 50, 50, { shadow: true });

      // Cute trembling SOS / icon bubble
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      roundRectPath(ctx, fs.x - 24, fs.y - 40, 48, 18, 9);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.font = '800 10px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${fs.info.icon}救命`, fs.x, fs.y - 31);
      ctx.restore();
    }

    // 4. Patrolling Hunters & Translucent Crimson Vision Cones!
    const coneLen = 96;
    const coneHalf = 0.36;
    for (const hu of hunters) {
      ctx.save();
      ctx.translate(hu.x, hu.y);
      ctx.rotate(hu.angle);
      const coneAlpha = fishTimer > 0 ? 0.14 : (hu.detect > 0.02 ? 0.44 : 0.26);
      ctx.fillStyle = `rgba(239, 68, 68, ${coneAlpha})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, coneLen, -coneHalf, coneHalf);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = fishTimer > 0 ? 'rgba(148,163,184,0.35)' : 'rgba(248, 113, 113, 0.75)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      const hInfo = hunterById(hu.id);
      const flip = Math.cos(hu.angle) < -0.15;
      drawSprite(ctx, assets.getHunter(hu.id), hu.x, hu.y - 6, 76, 84, {
        flipX: flip,
        alpha: fishTimer > 0 ? 0.85 : 1,
        shadow: true,
      });

      if (fishTimer > 0) {
        drawBadge(ctx, hu.x, hu.y - 48, '😱 可撞飞!', {
          bg: 'rgba(250, 204, 21, 0.92)',
          color: '#111827',
          border: '#FFFFFF',
          fontSize: 11,
          h: 20,
          padX: 6,
        });
      } else if (hu.detect > 0.02) {
        drawBadge(ctx, hu.x, hu.y - 48, '❗发现!', {
          bg: '#DC2626',
          color: '#FFFFFF',
          border: '#FEF08A',
          fontSize: 11,
          h: 20,
          padX: 6,
        });
      } else {
        ctx.save();
        ctx.fillStyle = 'rgba(15,23,42,0.78)';
        roundRectPath(ctx, hu.x - 22, hu.y - 52, 44, 16, 8);
        ctx.fill();
        ctx.fillStyle = '#FCA5A5';
        ctx.font = '800 10px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(hInfo.short, hu.x, hu.y - 44);
        ctx.restore();
      }
    }

    // Flying KO'd Hunters
    for (const fh of flyingHunters) {
      drawSprite(ctx, assets.getHunter(fh.id), fh.x, fh.y, 76, 84, { rot: fh.rot });
    }

    // Gate cheering dive animations
    for (const gd of gateDives) {
      if (gd.p < 0) continue;
      const p = Math.min(1, gd.p);
      const dx = gd.x + (gd.tx - gd.x) * p;
      const dy = gd.y + (gd.ty - gd.y) * p - Math.sin(p * Math.PI) * 34;
      drawSprite(ctx, assets.getSurvivor(gd.id), dx, dy, 46 * (1 - p * 0.5), 46 * (1 - p * 0.5));
    }

    // Scattered survivor animations on hit
    for (const sc of scatteredAnims) {
      drawSprite(ctx, assets.getSurvivor(sc.id), sc.x, sc.y, 44, 44, {
        rot: (0.75 - sc.life) * 10,
        alpha: Math.max(0, sc.life / 0.75),
      });
    }

    // 5. Rescued Snake Conga-Line Trail (drawn back-to-front!)
    for (let i = snakeTail.length - 1; i >= 0; i--) {
      const m = snakeTail[i];
      const pt = samplePathAtDistance((i + 1) * 28);
      const hopY = Math.abs(Math.sin(t * 11 - i * 0.85)) * 4;
      const popScale = 1 + m.pop * 0.35;

      ctx.save();
      ctx.fillStyle = gateOpen ? 'rgba(250, 204, 21, 0.25)' : 'rgba(56, 189, 248, 0.22)';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y + 4, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = gateOpen ? '#FFD43B' : '#38BDF8';
      ctx.lineWidth = 2;
      ctx.stroke();

      drawSprite(ctx, assets.getSurvivor(m.id), pt.x, pt.y - hopY, 44, 44, {
        scaleX: popScale,
        scaleY: popScale,
      });
      ctx.restore();
    }

    // 6. Live Rescue Compass Arrow around Hero Eggy (points to nearest safe survivor OR upward in gold to Escape Gate!)
    if (phase === 'play') {
      const rushGate = gateOpen && snakeTail.length > 0;
      const targetObj = rushGate
        ? { x: gateRect.x + gateRect.w * 0.5, y: gateRect.y + gateRect.h * 0.5 }
        : findNearestSafeSurvivor();

      if (targetObj) {
        const cAng = Math.atan2(targetObj.y - hero.y, targetObj.x - hero.x);
        const pulse = Math.sin(t * (rushGate ? 12 : 9)) * 4.5;
        const compR = 52 + pulse;
        const cxArrow = hero.x + Math.cos(cAng) * compR;
        const cyArrow = hero.y + Math.sin(cAng) * compR;

        ctx.save();
        // Before first steer, draw a crisp dotted guide + gliding 👆 finger straight to starter survivor!
        if (!hasSteered) {
          ctx.strokeStyle = 'rgba(255, 212, 59, 0.55)';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(hero.x, hero.y - 26);
          ctx.lineTo(targetObj.x, targetObj.y + 22);
          ctx.stroke();
          ctx.setLineDash([]);

          const glideP = (t * 1.4) % 1;
          const fx = hero.x + (targetObj.x - hero.x) * glideP;
          const fy = (hero.y + 10) + (targetObj.y + 18 - (hero.y + 10)) * glideP;
          ctx.font = '700 22px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.globalAlpha = 1 - glideP * 0.35;
          ctx.fillText('👆', fx + 26, fy);
          ctx.globalAlpha = 1;
        }

        ctx.translate(cxArrow, cyArrow);
        ctx.rotate(cAng);
        ctx.fillStyle = rushGate ? '#FFD43B' : '#38BDF8';
        ctx.strokeStyle = rushGate ? '#78350F' : '#0F172A';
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
    }

    // 7. Hero Eggy rendered at 100% Crisp Vivid Brightness + Active Power-up Auras!
    if (fishTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(hero.x, hero.y, 50, 0, Math.PI * 2);
      ctx.stroke();
      for (let k = 0; k < 3; k++) {
        const ang = t * 11 + (k * Math.PI * 2) / 3;
        drawSprite(
          ctx,
          assets.getProp('prop_fish'),
          hero.x + Math.cos(ang) * 48,
          hero.y + Math.sin(ang) * 48,
          44,
          44,
          { rot: ang + 1.57 },
        );
      }
      ctx.restore();
    }

    if (invulnTimer > 0 && hasSteered) {
      ctx.save();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(hero.x, hero.y, 33, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Crisp 100% vivid brightness (only subtle flash flicker right during red damage hit)
    const heroAlpha = redFlash > 0.1 && Math.floor(t * 18) % 2 === 0 ? 0.78 : 1.0;
    const heroPose = phase === 'caught' ? 'sit' : (hero.speed > 20 ? 'walk' : 'pose');
    const heroFlip = Math.cos(hero.angle) < -0.2;
    drawSprite(ctx, assets.getEggy(heroEggyId, heroPose), hero.x, hero.y - 4, 64, 64, {
      flipX: heroFlip,
      alpha: heroAlpha,
      shadow: true,
    });

    if (speedTimer > 0) {
      drawSprite(ctx, assets.getProp('prop_headphones'), hero.x, hero.y - 24, 42, 42);
    }

    // Live Squad Length / Gate Rush Pill above Hero Eggy
    if (gateOpen && snakeTail.length > 0) {
      drawBadge(ctx, hero.x, hero.y - 44, `⛩️ ${snakeTail.length}人 · 冲门撤离!`, {
        bg: 'rgba(161, 98, 7, 0.95)',
        color: '#FEF08A',
        border: '#FFD43B',
        fontSize: 11.5,
        h: 22,
        padX: 8,
      });
    } else if (snakeTail.length > 0) {
      drawBadge(ctx, hero.x, hero.y - 44, `🐍 ${snakeTail.length}人队`, {
        bg: 'rgba(15, 23, 42, 0.88)',
        color: '#38BDF8',
        border: '#38BDF8',
        fontSize: 11,
        h: 21,
        padX: 7,
      });
    }

    // Subtle floating virtual joystick indicator when dragging
    if (pointerActive && Math.hypot(dragCurr.x - dragOrigin.x, dragCurr.y - dragOrigin.y) > 5) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dragOrigin.x, dragOrigin.y, 34, 0, Math.PI * 2);
      ctx.stroke();
      const dx = dragCurr.x - dragOrigin.x;
      const dy = dragCurr.y - dragOrigin.y;
      const d = Math.hypot(dx, dy);
      const kx = dragOrigin.x + (dx / d) * Math.min(30, d);
      const ky = dragOrigin.y + (dy / d) * Math.min(30, d);
      ctx.fillStyle = 'rgba(255, 212, 59, 0.52)';
      ctx.beginPath();
      ctx.arc(kx, ky, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawStartHeroChips(ctx, w) {
    if (phase !== 'play' || hasSteered || heroChipRects.length === 0) return;
    ctx.save();

    // Dedicated bottom strip below bounds.bottom + 6 (zero overlap with courtyard or survivors!)
    drawBadge(ctx, w * 0.5, heroChipRects[0].y - 13, '👆 上滑秒救队友 · 点头像换领队蛋', {
      bg: 'rgba(15, 23, 42, 0.92)',
      color: '#FEF08A',
      border: 'rgba(255, 212, 59, 0.55)',
      fontSize: 11.5,
      h: 21,
      padX: 10,
    });

    for (const chip of heroChipRects) {
      const info = EGGY_INFO[chip.id];
      const active = heroEggyId === chip.id;
      ctx.fillStyle = active ? 'rgba(250, 204, 21, 0.30)' : 'rgba(15, 23, 42, 0.88)';
      roundRectPath(ctx, chip.x, chip.y, chip.w, chip.h, 13);
      ctx.fill();
      ctx.strokeStyle = active ? '#FFD43B' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = active ? 2.6 : 1.6;
      ctx.stroke();
      drawSprite(ctx, assets.getEggy(chip.id, 'pose'), chip.x + chip.w * 0.5, chip.y + chip.h * 0.5 + 1, 36, 36);
      if (active && info) {
        ctx.fillStyle = '#FFD43B';
        ctx.beginPath();
        ctx.arc(chip.x + chip.w - 7, chip.y + 7, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawHud(ctx) {
    const safe = bridge.getSafeRect();
    const y1 = safe.top + 20;
    const r1Right = Math.max(safe.left + 210, Math.min(safe.right, bridge.getRightSafeX(y1, 8)));
    const pillH = 30;

    ctx.save();
    const floorX = safe.left;
    const floorW = 92;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    roundRectPath(ctx, floorX, y1 - pillH * 0.5, floorW, pillH, 15);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 212, 59, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    const multStr = Number.isInteger(bountyMult) ? `${bountyMult}` : `${+bountyMult.toFixed(2)}`;
    ctx.fillStyle = '#FFD43B';
    ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`🏰第${manorFloor}层 ×${multStr}`, floorX + floorW * 0.5, y1 + 0.5, floorW - 10);

    const soundCx = r1Right - 22;
    soundRect = drawSoundButton(ctx, soundCx, y1, audio.muted);

    const midX = floorX + floorW + 6;
    const midW = Math.max(106, soundCx - 27 - midX);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    roundRectPath(ctx, midX, y1 - pillH * 0.5, midW, pillH, 15);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const heartsStr = '❤️'.repeat(hearts) + '🖤'.repeat(Math.max(0, 3 - hearts));
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 11.5px "PingFang SC", system-ui, sans-serif';
    ctx.fillText(`${heartsStr} · 撤${totalBanked} · ${score}分`, midX + midW * 0.5, y1 + 0.5, midW - 12);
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
    ctx.save();
    juice.applyShake(ctx, w, h);
    drawCourtyard(ctx, w, h);
    drawEntities(ctx);
    juice.draw(ctx);
    ctx.restore();

    if (redFlash > 0.01) {
      ctx.fillStyle = `rgba(239, 68, 68, ${redFlash * 0.42})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (goldFlash > 0.01) {
      ctx.fillStyle = `rgba(253, 224, 71, ${goldFlash * 0.22})`;
      ctx.fillRect(0, 0, w, h);
    }

    drawStartHeroChips(ctx, w);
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
        btnLabel: voluntaryCashOut ? '继续潜行' : '再来一局',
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

  buildRun();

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
