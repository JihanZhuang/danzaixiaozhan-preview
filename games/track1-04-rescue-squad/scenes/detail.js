import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, EGGY_INFO, HUNTERS, SURVIVORS } from '../../../shared/assets.js';
import {
  roundRectPath,
  hitRect,
  drawSprite,
  drawBadge,
  drawSoundButton,
  createJuice,
  drawResultCard,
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

  const RUN_DURATION = 45.0;
  let phase = 'play'; // 'play' | 'caught' | 'result'
  let phaseTimer = 0;
  let elapsed = 0;
  let timeLeft = RUN_DURATION;

  // Courtyard playfield bounds
  let bounds = { left: 24, right: 366, top: 132, bottom: 800 };
  let gateRect = { x: 120, y: 92, w: 150, h: 44 };
  let heroChipRects = [];
  let soundRect = null;
  let resultBtnRect = null;

  // Hero Eggy & Snake Trail
  let heroEggyId = HERO_CHOICES.includes(progress.selectedEggy) ? progress.selectedEggy : 'yellow';
  let hero = { x: 195, y: 520, angle: -Math.PI * 0.5, speed: 0 };
  let pathHistory = [];
  let snakeTail = []; // [{ id, info, pop }]

  // Touch & Keyboard steering
  let pointerActive = false;
  let pointerId = null;
  let dragOrigin = { x: 0, y: 0 };
  let dragCurr = { x: 0, y: 0 };
  let hasSteered = false;
  const keys = { up: false, down: false, left: false, right: false };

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
  let lastKillerId = 'clown';

  let totalBanked = 0;
  let maxBatchBanked = 0;
  let hunterKos = 0;
  const uniqueBanked = new Set();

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

  let bgCacheKey = '';
  let bgGrad = null;

  function updateLayoutBounds(w, h) {
    W = w;
    H = h;
    bgCacheKey = '';
    const safe = bridge.getSafeRect();
    const gateW = 156;
    gateRect = {
      x: w * 0.5 - gateW * 0.5,
      y: safe.top + 52,
      w: gateW,
      h: 44,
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
      const pt = randomSafePoint(85, 65);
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
      speed: 78 + hunters.length * 6,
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
    timeLeft = RUN_DURATION;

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
    keys.up = false;
    keys.down = false;
    keys.left = false;
    keys.right = false;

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
    lastKillerId = 'clown';

    totalBanked = 0;
    maxBatchBanked = 0;
    hunterKos = 0;
    uniqueBanked.clear();
    juice.clear();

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
    spawnFieldSurvivorsToQuota(6);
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

  function bankSquadAtGate() {
    const n = snakeTail.length;
    if (n <= 0) return;
    const pts = 180 * n + n * n * 25;
    score += pts;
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

    audio.play('win', 0.85, 1.08);
    audio.play('firework', 0.78, 1.05);
    juice.hitStop(0.05);
    juice.flash('#FFD43B', 0.20, 0.08);
    juice.punch(12, 0, -1, 0.026);
    juice.slash(gx, gy + 14, 0.35, 96, '#FFD43B', 7);
    juice.burst(gx, gy + 16, 34, ['#FFD43B', '#38BDF8', '#FF7EB6', '#8CE99A'], 340, 8);
    juice.ring(gx, gy + 16, 130, '#FFD43B');
    juice.floatText(W * 0.5, gy + 44, `⛩️ ${n}人撤离成功! +${pts}`, '#FFD43B', 25);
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
      phase = 'caught';
      phaseTimer = 0;
      pointerActive = false;
      audio.play('fail', 0.85, 0.92);
    } else {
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
    if (hearts <= 0) {
      const hInfo = hunterById(lastKillerId);
      return {
        title: '🧸 庄园迷路小蛋仔',
        badge: `被 ${hInfo.short} 抓去当玩偶 · 已救 ${totalBanked} 人`,
        subtitle: '避开红色扇形视野 · 捡咸鱼可反杀追捕者!',
        img: assets.getHunter(lastKillerId),
        accent: '#FF595E',
      };
    }
    if (uniqueBanked.size >= 16 || totalBanked >= 18) {
      return {
        title: '🏆 24人全员神级救世主',
        badge: `⛩️ 成功护送 ${totalBanked} 名逃生者冲出庄园!`,
        subtitle: `最长单波 ${maxBatchBanked} 人长蛇 · 反杀追捕 ${hunterKos} 次`,
        img: assets.getEggy(heroEggyId, 'pose'),
        accent: '#FFD43B',
      };
    }
    if (hunterKos >= 2) {
      return {
        title: '🐟 咸鱼反杀庄园霸主',
        badge: `🐟 咸鱼大风车撞飞追捕 ${hunterKos} 次!`,
        subtitle: `成功救出 ${totalBanked} 人 · 追捕者见你绕着走!`,
        img: assets.getProp('prop_fish'),
        accent: '#FFD43B',
      };
    }
    if (maxBatchBanked >= 5 || totalBanked >= 6) {
      return {
        title: '🐍 贪吃蛇极限逃脱王',
        badge: `🐍 最长 ${maxBatchBanked} 人长队冲门 · 共救 ${totalBanked} 人`,
        subtitle: '手电走位丝滑 · 惊魂庄园金牌领队!',
        img: assets.getSurvivor('bomber'),
        accent: '#38BDF8',
      };
    }
    if (totalBanked >= 1) {
      return {
        title: '🔦 惊魂夜提灯救生员',
        badge: `✨ 平安护送 ${totalBanked} 名逃生者出逃`,
        subtitle: '攒够4人即可开门 · 队伍越长冲门分数翻倍!',
        img: assets.getSurvivor('doctor'),
        accent: '#8CE99A',
      };
    }
    return {
      title: '🧸 庄园迷路小蛋仔',
      badge: '⏰ 大门落锁 · 还没把队友送进逃生门',
      subtitle: '救起4人或最后12秒记得冲向顶部金色大门!',
      img: assets.getEggy(heroEggyId, 'sit'),
      accent: '#FF7EB6',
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
    timeLeft = Math.max(0, RUN_DURATION - elapsed);
    invulnTimer = Math.max(0, invulnTimer - simDt);
    fishTimer = Math.max(0, fishTimer - simDt);
    speedTimer = Math.max(0, speedTimer - simDt);

    // Spawn 3rd patrolling Hunter at 22s!
    if (!thirdHunterSpawned && elapsed >= 22.0) {
      thirdHunterSpawned = true;
      spawnHunter('eileen', 2);
      audio.play('alarm', 0.65, 1.05);
      juice.floatText(W * 0.5, bounds.top + 40, '⚠️ 追捕者增援出没!', '#FF595E', 23);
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
      pickupSpawnTimer = 6.2;
      spawnPickup();
    }
    for (let i = pickups.length - 1; i >= 0; i--) {
      pickups[i].life -= simDt;
      if (pickups[i].life <= 0) pickups.splice(i, 1);
    }

    // Escape Gate opening check (4+ squad OR final 12s!)
    const shouldOpen = snakeTail.length >= 4 || timeLeft <= 12.0;
    if (shouldOpen && !gateOpen) {
      gateOpen = true;
      audio.play('firework', 0.72, 1.15);
      audio.play('coin', 0.72, 1.2);
      juice.punch(6, 0, -1, 0.014);
      juice.ring(gateRect.x + gateRect.w * 0.5, gateRect.y + gateRect.h * 0.5, 110, '#FFD43B');
      juice.floatText(W * 0.5, gateRect.y + 62, '⛩️ 逃生大门已开! 可冲门或继续连救!', '#FFD43B', 20);
    } else if (!shouldOpen) {
      gateOpen = false;
    }

    // --- Hero Steering & Movement ---
    let inputX = 0;
    let inputY = 0;
    let activeInput = false;

    if (keys.left) inputX -= 1;
    if (keys.right) inputX += 1;
    if (keys.up) inputY -= 1;
    if (keys.down) inputY += 1;

    if (inputX !== 0 || inputY !== 0) {
      activeInput = true;
      if (!hasSteered) {
        hasSteered = true;
        invulnTimer = Math.max(invulnTimer, 1.2);
      }
    } else if (pointerActive) {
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

    const maxSpeed = (speedTimer > 0 ? 305 : 246) * (fishTimer > 0 ? 1.1 : 1);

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

    // Check Escape Gate banking!
    if (gateOpen && snakeTail.length > 0) {
      const gx = gateRect.x + gateRect.w * 0.5;
      const gy = gateRect.y + gateRect.h;
      if (Math.abs(hero.x - gx) < gateRect.w * 0.48 && hero.y <= gy + 22) {
        bankSquadAtGate();
        spawnFieldSurvivorsToQuota(6);
      }
    }

    // Check rescuing stranded Q-Chibi Survivors (42px rescue aura, 74px + 180px magnet during speedTimer!)
    const magnetRadius = speedTimer > 0 ? 180 : 0;
    const rescueRadius = speedTimer > 0 ? 74 : 42;
    for (let i = fieldSurvivors.length - 1; i >= 0; i--) {
      const fs = fieldSurvivors[i];
      const dist = Math.hypot(fs.x - hero.x, fs.y - hero.y);
      if (magnetRadius > 0 && dist < magnetRadius && dist > 22) {
        const pull = 340 * simDt;
        fs.x += ((hero.x - fs.x) / dist) * pull;
        fs.y += ((hero.y - fs.y) / dist) * pull;
      }
      if (Math.hypot(fs.x - hero.x, fs.y - hero.y) <= rescueRadius) {
        fieldSurvivors.splice(i, 1);
        snakeTail.push({ id: fs.id, info: fs.info, pop: 1.0 });
        score += 90;
        audio.playCombo('pop', snakeTail.length, 0.80);
        audio.playCombo('coin', snakeTail.length - 1, 0.60);
        if (snakeTail.length % 3 === 0) audio.play('giggle', 0.6, 1.1);
        juice.punch(4, 0, -1, 0.008);
        juice.slash(fs.x, fs.y, 0.4, 48, '#FEF08A', 5);
        juice.burst(fs.x, fs.y, 14, ['#FFD43B', '#38BDF8', '#FFFFFF'], 210, 6);
        juice.ring(fs.x, fs.y, 64, '#FFD43B');
        juice.floatText(fs.x, fs.y - 22, `${fs.info.icon}${fs.info.name}入队! +90`, '#FEF08A', 19);
        spawnFieldSurvivorsToQuota(6);
      }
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
        score += 350;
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
        juice.floatText(hu.x, hu.y - 26, '🐟 +350 反杀追捕者!', '#FFD43B', 24);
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

    // End of 45s courtyard countdown!
    if (timeLeft <= 0) {
      if (snakeTail.length > 0) {
        // Give partial scramble rescue credit if carrying a tail at whistle!
        const carryBonus = snakeTail.length * 90;
        score += carryBonus;
        totalBanked += snakeTail.length;
        maxBatchBanked = Math.max(maxBatchBanked, snakeTail.length);
        snakeTail.forEach((m) => uniqueBanked.add(m.id));
        snakeTail = [];
      }
      phase = 'result';
      phaseTimer = 0;
      pointerActive = false;
      if (totalBanked > 0) {
        audio.play('win', 0.85);
        audio.play('firework', 0.78);
        juice.burst(W * 0.5, H * 0.32, 38, ['#FFD43B', '#38BDF8', '#FF7EB6', '#8CE99A'], 350, 8);
      } else {
        audio.play('fail', 0.8, 0.95);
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
      if (phase === 'result') {
        if (resultBtnRect && hitRect(pt, resultBtnRect)) {
          audio.play('click', 0.7, 1.1);
          restart();
        }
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
    // Deep midnight haunted manor courtyard background (cached gradient — zero per-frame allocations!)
    const key = `${w}|${h}`;
    if (key !== bgCacheKey) {
      bgCacheKey = key;
      bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, '#070a1c');
      bgGrad.addColorStop(0.5, '#131a3a');
      bgGrad.addColorStop(1, '#090c1e');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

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
      ctx.font = '900 15px "PingFang SC", system-ui, sans-serif';
      const multPreview = snakeTail.length > 0 ? `冲门得+${180 * snakeTail.length + snakeTail.length * snakeTail.length * 25}` : '⛩️ 逃生大门已开!';
      ctx.fillText(`⛩️ ${multPreview}`, gcx, gcy);
    } else {
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '800 13px "PingFang SC", system-ui, sans-serif';
      ctx.fillText(`🔒 救够4人开门 (${snakeTail.length}/4)`, gcx, gcy);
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

    // Subtle glowing rescue aura ring (r = 42px) around Hero Eggy!
    ctx.save();
    const auraR = speedTimer > 0 ? 74 : 42;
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

  function drawHud(ctx, w) {
    const safe = bridge.getSafeRect();
    const y = safe.top + 22;

    const urgent = timeLeft <= 10;
    drawBadge(ctx, safe.left + 46, y, `⏱️ ${Math.ceil(timeLeft)}s`, {
      bg: urgent ? 'rgba(127,29,29,0.9)' : 'rgba(15,23,42,0.82)',
      color: urgent ? '#FCA5A5' : '#FFD43B',
      border: urgent ? '#EF4444' : 'rgba(255,212,59,0.5)',
      fontSize: 15,
      h: 32,
      padX: 11,
    });

    const heartsStr = '❤️'.repeat(hearts) + '🖤'.repeat(3 - hearts);
    drawBadge(ctx, w * 0.5, y, `${heartsStr} · 撤离${totalBanked} · ${score}分`, {
      bg: 'rgba(15,23,42,0.82)',
      color: '#FFFFFF',
      border: 'rgba(255,255,255,0.22)',
      fontSize: 13,
      h: 32,
      padX: 11,
    });

    soundRect = drawSoundButton(ctx, safe.right - 26, y, audio.muted);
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

    drawStartHeroChips(ctx, w);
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
