import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, EGGY_IDS, EGGY_INFO, HUNTERS } from '../../../shared/assets.js';
import {
  createEndlessGoal, createJuice, drawBadge, drawCachedBg, drawCashOutChip,
  drawResultCard, drawSoundButton, drawSprite, drawZeigarnikBar, hitRect, roundRectPath,
} from '../../../shared/canvas-ui.js';

const FEATURED_HUNTER_IDS = ['stella', 'clown', 'catgirl', 'eileen'];
const HUNTER_MAP = Object.fromEntries(HUNTERS.map((h) => [h.id, h]));

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  assets.preload([
    ...FEATURED_HUNTER_IDS.map((id) => ['hunters', id]),
    ...EGGY_IDS.flatMap((id) => [
      ['eggies', EGGY_INFO[id].poses.std],
      ['eggies', EGGY_INFO[id].poses.pose],
      ['eggies', EGGY_INFO[id].poses.walk],
      ['eggies', EGGY_INFO[id].poses.sit],
    ]),
    ['eggies', 'green_sleep'],
    ['props', 'prop_fish'],
  ]);

  const juice = createJuice();
  const endlessGoal = createEndlessGoal(
    progress,
    't2_redlight',
    500,
    ['🌱木头萌新', '⚡急刹影帝', '🔥溜鬼战神', '👑无尽破界王'],
    '分'
  );
  let w = 390, h = 844;
  let t = 0;

  let selectedEggy = progress.selectedEggy || 'yellow';
  let curHunterId = FEATURED_HUNTER_IDS[0];

  // Endless Multi-Lap State
  let phase = 'ready'; // 'ready' | 'playing' | 'caught' | 'timeout' | 'cashout'
  let lap = 1;
  let lapsCompleted = 0;
  let lapBounty = 0;
  let maxRunScore = 0;
  let decoyShield = 1; // 1x `🛡️装睡替身娃娃` shield (+1 every 2 laps completed!)
  let redShieldGrace = false;
  let decoyDollFx = null; // { x, y, vx, vy, rot, spin, timer }
  let lapBanner = { text: '', timer: 0 };

  let lapTimeBudget = 30.0;
  let timeLeft = 30.0;
  let elapsed = 0;
  let resultDelay = 0;
  let sprintZoom = 0;
  let clutchScore = 0;
  let clutchCount = 0;
  let clutchTagTimer = 0;
  let warnClutchClaimed = false;
  let nitroQueued = false; // Armed by Near-Miss Slipstream Fever (<= 0.42s before Red Light!)
  let nitroTimer = 0; // 1.1s+ of 1.45x 金光氮气起跑 on Green Light / New Lap Launch!
  let redCycleCount = 0;

  // Hunter Light State Machine: 'green' | 'warn' | 'red'
  let light = 'green';
  let lightTimer = 2.0;
  let warnDur = 0.65;
  let redElapsed = 0;
  let isFakeoutWarn = false;
  let hunterFlipAnim = 0; // 0 = facing away, 1 = facing player!
  let laserZap = null; // { targetX, targetY, timer }
  let fishBonks = []; // [{ startX, startY, hitX, hitY, dirX, timer, dur }]
  let noteTimer = 0;
  let fakeoutBanner = 0;

  // Player + 3 AI Eggy racers!
  let racers = [];
  let sortedRacersBuf = [];
  let holding = false;
  let activePtr = null;
  let sprintTime = 0;
  let skidPuffs = [];

  // UI hitboxes
  let soundRect = { x: 0, y: 0, w: 0, h: 0 };
  let cashOutRect = null;
  let skinDots = [];
  let resultBtns = { btnRect: null, extraRect: null };

  function trackGeom() {
    const safe = bridge.getSafeRect();
    const stageTop = safe.top + 68;
    const balconyH = Math.min(164, Math.max(130, h * 0.19));
    const finishY = stageTop + balconyH + 14;
    const startY = Math.min(h - 92, safe.bottom - 76);
    const topHalfW = Math.min(w * 0.37, 162);
    const botHalfW = Math.min(w * 0.47, 208);
    return { stageTop, balconyH, finishY, startY, topHalfW, botHalfW };
  }

  function racerScreenPos(r) {
    const { finishY, startY, topHalfW, botHalfW } = trackGeom();
    const prog = Math.max(0, Math.min(1.06, r.progress));
    const clampedProg = Math.max(0, Math.min(1, prog));
    const y = startY + (finishY - startY) * prog;
    const curHalfW = botHalfW + (topHalfW - botHalfW) * clampedProg;
    const laneOffset = (r.lane - 1.5) * ((curHalfW * 2) / 4.15);
    const x = w * 0.5 + laneOffset + r.blastX;
    const skidOffY = r.skidTimer > 0 ? r.skidLagPx * Math.pow(r.skidTimer / 0.10, 2) : 0;
    const baseScale = Math.min(1.08, Math.max(0.88, Math.min(w / 390, h / 760)));
    return { x, y: y + r.blastY + skidOffY, scale: (1 - clampedProg * 0.18) * baseScale };
  }

  function buildRacers() {
    const others = EGGY_IDS.filter((id) => id !== selectedEggy);
    // Pick 3 AI buddies cleanly
    const shuffled = [...others].sort(() => Math.random() - 0.5).slice(0, 3);
    const lanes = [
      { id: shuffled[0], isPlayer: false, lane: 0 },
      { id: selectedEggy, isPlayer: true, lane: 1 },
      { id: shuffled[1], isPlayer: false, lane: 2 },
      { id: shuffled[2], isPlayer: false, lane: 3 },
    ];
    const aiLanes = [0, 2, 3];
    const clumsyFirstLane = aiLanes[Math.floor(Math.random() * aiLanes.length)];
    racers = lanes.map((spec) => ({
      ...spec,
      progress: 0,
      // +18% Brisker Sprint (0.235 * 1.18 = 0.2773) so every green light surges forward excitingly!
      speed: spec.isPlayer ? 0.2773 : 0.168 + Math.random() * 0.06,
      running: false,
      stride: Math.random() * 10,
      alive: true,
      finished: false,
      frozen: false,
      freezePose: spec.id === 'green' ? 'sleep' : (Math.random() < 0.5 ? 'sit' : 'std'),
      skidTimer: 0,
      skidLagPx: 0,
      skidTilt: 0,
      sx: 1,
      sy: 1,
      blastX: 0,
      blastY: 0,
      blastVx: 0,
      blastVy: 0,
      blastRot: 0,
      blastSpin: 14,
      blastGrav: 1100,
      aiReactDelay: 0.14 + Math.random() * 0.34,
      aiClumsyCycle: spec.lane === clumsyFirstLane ? 1 : (Math.random() < 0.45 ? 2 : 0),
      aiStopCountdown: 0,
      dustTimer: 0,
    }));
    sortedRacersBuf = racers.slice();
  }

  function playerRacer() {
    return racers.find((r) => r.isPlayer);
  }

  function computeDots() {
    const safe = bridge.getSafeRect();
    const cy = Math.min(h - 32, safe.bottom - 14);
    const step = Math.min(46, (w - 50) / EGGY_IDS.length);
    const x0 = w / 2 - ((EGGY_IDS.length - 1) * step) / 2;
    skinDots = EGGY_IDS.map((id, i) => ({
      id,
      cx: x0 + i * step,
      cy,
      r: 15,
      rect: { x: x0 + i * step - 20, y: cy - 20, w: 40, h: 40 },
    }));
  }

  function currentScore() {
    const pr = playerRacer();
    const raw = lapBounty + Math.round(Math.max(0, Math.min(1, pr?.progress || 0)) * 250) + clutchScore;
    if (raw > maxRunScore) maxRunScore = raw;
    return maxRunScore;
  }

  function syncEndlessGoal() {
    const sc = currentScore();
    const gRes = endlessGoal.updateScore(sc);
    if (gRes.leveledUp) {
      const pr = playerRacer();
      const sp = pr ? racerScreenPos(pr) : { x: w * 0.5, y: h * 0.6 };
      audio.play('coin', 0.80, 1.18);
      juice.ring(sp.x, sp.y - 20, 98, '#FFD43B');
      juice.floatText(w * 0.5, Math.max(120, sp.y - 68), `🎖️ 晋升 ${gRes.unlockedTitle}!`, '#FEF08A', 22);
    }
  }

  function scheduleGreen() {
    light = 'green';
    redShieldGrace = false;
    const pr = playerRacer();
    const prog = pr?.progress || 0;
    const lapTighten = Math.min(0.32, (lap - 1) * 0.05);
    lightTimer = Math.max(1.08, 1.55 + Math.random() * 1.45 - prog * 0.42 - lapTighten);
    isFakeoutWarn = false;
    if (nitroQueued && pr && pr.alive && !pr.finished) {
      nitroQueued = false;
      nitroTimer = 1.1;
      const sp = racerScreenPos(pr);
      audio.play('rocket', 0.65, 1.24);
      juice.ring(sp.x, sp.y - 18, 76, '#FFD43B');
      juice.burst(sp.x, sp.y - 8, 16, ['#FFD43B', '#FEF08A', '#FFFFFF'], 240, 6);
      juice.floatText(sp.x, sp.y - 62, '🔥 1.45x 金光氮气起跑!', '#FFD43B', 23);
    }
  }

  function resetGame() {
    lap = 1;
    lapsCompleted = 0;
    lapBounty = 0;
    maxRunScore = 0;
    decoyShield = 1;
    redShieldGrace = false;
    decoyDollFx = null;
    lapBanner = { text: '', timer: 0 };
    cashOutRect = null;
    endlessGoal.reset();

    curHunterId = FEATURED_HUNTER_IDS[0];
    phase = 'ready';
    lapTimeBudget = 30.0;
    timeLeft = 30.0;
    elapsed = 0;
    resultDelay = 0;
    sprintZoom = 0;
    clutchScore = 0;
    clutchCount = 0;
    clutchTagTimer = 0;
    warnClutchClaimed = false;
    nitroQueued = false;
    nitroTimer = 0;
    redCycleCount = 0;
    holding = false;
    activePtr = null;
    sprintTime = 0;
    skidPuffs = [];
    fishBonks = [];
    light = 'green';
    lightTimer = 1.9;
    redElapsed = 0;
    isFakeoutWarn = false;
    hunterFlipAnim = 0;
    laserZap = null;
    fakeoutBanner = 0;
    juice.clear();
    buildRacers();
  }

  function advanceToNextLap(r) {
    const finishedLap = lap;
    const sp = racerScreenPos(r);
    lapsCompleted++;
    lap = lapsCompleted + 1;
    lapBounty += 250 + 500; // Lock in full lap distance (250) + +500 Finish-Line Bounty!
    progress.bestRedLightLaps = Math.max(progress.bestRedLightLaps || 0, lapsCompleted);

    // Rotate Hunter: 斯黛拉 -> 惊魂小丑 -> 猫女 -> 魔警艾琳
    curHunterId = FEATURED_HUNTER_IDS[(lap - 1) % FEATURED_HUNTER_IDS.length];
    const nextH = HUNTER_MAP[curHunterId] || HUNTERS[0];

    // Grant 1x `🛡️装睡替身娃娃` shield every 2 laps completed!
    let shieldBonusTag = '';
    if (lapsCompleted % 2 === 0) {
      decoyShield = Math.min(3, decoyShield + 1);
      shieldBonusTag = ' · 🛡️替身娃娃+1';
    }

    syncEndlessGoal();
    audio.play('win', 0.90, 1.04);
    audio.play('firework', 0.88, 1.02);
    juice.hitStop(0.042);
    juice.punch(12, 0, -1, 0.026);
    juice.flash('#FEF08A', 0.24, 0.10);
    juice.slash(sp.x, sp.y - 20, Math.PI * 0.25, 98, '#FFD43B', 8);
    juice.ring(sp.x, sp.y - 16, 132, '#FFD43B');
    juice.burst(sp.x, sp.y - 20, 38, ['#FFD43B', '#FF7EB6', '#4CC9F0', '#8CE99A', '#FFFFFF'], 380, 8);
    juice.floatText(w * 0.5, sp.y + 28, `🏁 冲破第${finishedLap}轮! 赏金+500${shieldBonusTag}!`, '#FFD43B', 23);

    lapBanner = {
      text: `🏁 冲破第 ${finishedLap} 轮终点! 赏金+500 · 换${nextH.short}杀入第 ${lap} 轮!`,
      timer: 2.6,
    };

    // Seamlessly reset player & new funny NPC rivals to start line with 1.45x Golden Nitro Launch!
    const keepHolding = holding;
    buildRacers();
    for (const rc of racers) {
      if (!rc.isPlayer) {
        rc.speed = Math.min(0.255, rc.speed + Math.min(0.045, lapsCompleted * 0.008));
      }
    }
    const newPr = playerRacer();
    if (newPr) {
      newPr.running = keepHolding;
      newPr.frozen = !keepHolding;
    }

    elapsed = 0;
    lapTimeBudget = Math.max(22.0, 30.0 - Math.min(8.0, lapsCompleted * 0.9));
    timeLeft = lapTimeBudget;
    light = 'green';
    lightTimer = Math.max(1.55, 2.05 - Math.min(0.42, lapsCompleted * 0.05));
    redElapsed = 0;
    redShieldGrace = false;
    isFakeoutWarn = false;
    warnClutchClaimed = false;
    hunterFlipAnim = 0;
    nitroQueued = false;
    nitroTimer = 1.45; // 1.45x Golden Nitro Launch right off the new start line!
    redCycleCount = 0;
    fishBonks = [];

    const startSp = newPr ? racerScreenPos(newPr) : { x: w * 0.5, y: h * 0.76 };
    audio.play('rocket', 0.72, 1.24);
    juice.ring(startSp.x, startSp.y - 18, 88, '#FFD43B');
    juice.burst(startSp.x, startSp.y - 10, 18, ['#FFD43B', '#FEF08A', '#4ADE80', '#FFFFFF'], 250, 6.5);
  }

  function zapRacer(r) {
    if (!r.alive) return;
    const sp = racerScreenPos(r);
    const dirX = r.lane < 1.5 ? -1 : 1;

    if (r.isPlayer) {
      if (redShieldGrace) return;
      // `🛡️装睡替身娃娃` absorbs 1 red-light slip!
      if (decoyShield > 0) {
        decoyShield--;
        redShieldGrace = true;
        holding = false;
        activePtr = null;
        sprintTime = 0;
        r.running = false;
        r.frozen = true;
        r.freezePose = 'sleep';
        r.sx = 1.28;
        r.sy = 0.74;
        decoyDollFx = {
          x: sp.x,
          y: sp.y - 20,
          vx: dirX * 290,
          vy: -420,
          rot: 0,
          spin: dirX * 15,
          timer: 0.88,
        };
        laserZap = { targetX: sp.x, targetY: sp.y - 22, timer: 0.36 };
        audio.play('boing', 0.90, 1.16);
        audio.play('giggle', 0.84, 1.08);
        juice.hitStop(0.038);
        juice.punch(9, 0, -1, 0.02);
        juice.flash('#86EFAC', 0.18, 0.08);
        juice.ring(sp.x, sp.y - 20, 102, '#4ADE80');
        juice.burst(sp.x, sp.y - 20, 22, ['#8CE99A', '#FEF08A', '#38BDF8', '#FFFFFF'], 285, 7);
        juice.floatText(sp.x, sp.y - 58, '🛡️ 替身娃娃挡刀! 装睡逃过一劫!', '#8CE99A', 23);
        return;
      }

      r.alive = false;
      r.running = false;
      r.blastVx = dirX * (320 + Math.random() * 180);
      r.blastVy = -440;
      r.blastSpin = 14 * dirX;
      r.blastGrav = 1100;
      laserZap = { targetX: sp.x, targetY: sp.y - 22, timer: 0.48 };
      phase = 'caught';
      resultDelay = 0.88;
      holding = false;
      nitroQueued = false;
      nitroTimer = 0;
      sprintTime = 0;
      sprintZoom = 0;
      progress.score = Math.max(progress.score || 0, currentScore());
      audio.play('fish_slap', 0.9);
      audio.play('fail', 0.88);
      juice.hitStop(0.055);
      juice.punch(14, 0, 1, 0.028);
      juice.flash('#FF595E', 0.24, 0.09);
      juice.slash(sp.x, sp.y - 20, Math.PI * 0.25, 96, '#FF595E', 8);
      juice.addShake(18);
      juice.ring(sp.x, sp.y - 20, 115, '#FF595E');
      juice.burst(sp.x, sp.y - 20, 28, ['#FF595E', '#FFD43B', '#FFFFFF'], 360, 8);
      juice.floatText(sp.x, sp.y - 56, '抓现行啦!! 💥', '#FF595E', 30);
    } else {
      r.alive = false;
      r.running = false;
      // Hilarious Salted-Fish Rival Bonk: giant spinning golden Salted Fish smacks NPC rival diagonally off-screen!
      r.blastVx = dirX * (560 + Math.random() * 140);
      r.blastVy = -580;
      r.blastSpin = 22 * dirX;
      r.blastGrav = 260;
      fishBonks.push({
        startX: sp.x - dirX * 96,
        startY: sp.y - 72,
        hitX: sp.x,
        hitY: sp.y - 24,
        dirX,
        timer: 0,
        dur: 0.72,
      });
      audio.play('fish_slap', 0.82, 1.08);
      audio.play('pop', 0.84, 1.22);
      audio.play('boing', 0.56, 1.26);
      juice.punch(6, dirX * 0.6, -0.8, 0.014);
      juice.slash(sp.x, sp.y - 24, dirX * 0.42, 84, '#FFD43B', 7);
      juice.ring(sp.x, sp.y - 24, 82, '#FFD43B');
      juice.burst(sp.x, sp.y - 22, 20, ['#FFD43B', '#FEF08A', '#FF595E', '#FFFFFF'], 280, 6.5);
      juice.floatText(sp.x, sp.y - 52, '🐟 咸鱼拍飞! 啪!!', '#FFD43B', 21);
    }
  }

  function handlePlayerStart() {
    holding = true;
    const pr = playerRacer();
    if (pr && pr.alive && !pr.finished) {
      pr.running = true;
      pr.frozen = false;
      pr.sx = 0.85;
      pr.sy = 1.22;
      pr.skidTimer = 0;
      pr.skidLagPx = 0;
      pr.skidTilt = 0;
      audio.play('jump', 0.34, nitroTimer > 0 ? 1.42 : 1.28);
    }
  }

  function handlePlayerStop() {
    if (!holding && sprintTime <= 0) return;
    const wasHolding = holding;
    holding = false;
    const wasSprint = sprintTime;
    sprintTime = 0;
    const pr = playerRacer();
    if (phase === 'playing' && pr && pr.alive && !pr.finished) {
      pr.running = false;
      pr.frozen = true;
      const oldSp = racerScreenPos(pr);
      const isClutchWarn = light === 'warn' && wasHolding && !warnClutchClaimed;
      const isSlipstreamFever = isClutchWarn && lightTimer <= 0.42;

      if (isClutchWarn || wasSprint >= 0.45) {
        // Purely visual/comedic 0.1s brake-skid micro-slide (never penalizes running=false freeze state!)
        const { finishY, startY } = trackGeom();
        const trackLen = Math.max(220, startY - finishY);
        const slidePx = 11;
        if (pr.progress < 0.97) {
          pr.progress = Math.min(0.992, pr.progress + slidePx / trackLen);
          pr.skidLagPx = slidePx;
        } else {
          pr.skidLagPx = 6;
        }
        pr.skidTimer = 0.10;
        pr.freezePose = pr.id === 'green' ? 'sleep' : 'sit';
        pr.skidTilt = -0.21;
        pr.sx = 1.32;
        pr.sy = 0.72;
        audio.play('squish', 0.56, 1.28);

        // Spawn 5 white smoke puffs right at Eggy's shoes!
        for (let k = 0; k < 5; k++) {
          const spread = (k - 2) * 8.5 + (Math.random() - 0.5) * 3;
          skidPuffs.push({
            x: oldSp.x + spread,
            y: oldSp.y + 4 + (k % 2) * 2,
            vx: spread * 2.5,
            vy: 14 + Math.random() * 24,
            r: 6.5 + (k % 2) * 2.2,
            life: 0.36 + (k % 3) * 0.04,
            maxLife: 0.44,
          });
        }
      } else {
        pr.sx = 1.26;
        pr.sy = 0.76;
        pr.skidTilt = 0;
        audio.play('squish', 0.45, 1.15);
      }

      if (isSlipstreamFever) {
        // Near-Miss Slipstream Fever (<= 0.42s before Red Light): +180 极限急刹! + 1.45x 金光氮气起跑 on next Green Light!
        warnClutchClaimed = true;
        nitroQueued = true;
        clutchCount++;
        clutchScore += 180;
        clutchTagTimer = 1.35;
        const px = oldSp.x;
        const py = oldSp.y - 14;
        juice.hitStop(0.036);
        juice.flash('#FEF08A', 0.16, 0.07);
        juice.slash(px, py + 18, 0, 84, '#FFD43B', 7, false);
        juice.punch(9, 0, -1, 0.020);
        audio.playCombo('combo', clutchCount, 0.88);
        audio.play('coin', 0.82, 1.18);
        juice.ring(px, oldSp.y - 14, 88, '#FFD43B');
        juice.burst(px, oldSp.y + 4, 20, ['#FFD43B', '#FEF08A', '#FFFFFF', '#FB923C'], 260, 6.5);
        juice.floatText(px, oldSp.y - 58, '+180 极限急刹!', '#FFD43B', 26);
      } else if (isClutchWarn) {
        // Early yellow-warning stop reward (+88)
        warnClutchClaimed = true;
        clutchCount++;
        clutchScore += 88;
        clutchTagTimer = 1.15;
        const px = oldSp.x;
        const py = oldSp.y - 14;
        juice.hitStop(0.028);
        juice.slash(px, py + 18, 0, 68, '#38BDF8', 6, false);
        juice.punch(6, 0, -1, 0.015);
        audio.play('pop', 0.65, 1.32);
        juice.ring(px, oldSp.y - 14, 62, '#38BDF8');
        juice.burst(px, oldSp.y + 4, 12, ['#38BDF8', '#FEF08A', '#FFFFFF'], 210, 5.5);
        juice.floatText(px, oldSp.y - 56, '⚡ 极限急刹 +88!', '#38BDF8', 24);
      } else if (light === 'red') {
        juice.ring(oldSp.x, oldSp.y - 16, 48, '#4CC9F0');
        juice.floatText(oldSp.x, oldSp.y - 52, '🧊 完美定身!', '#4CC9F0', 20);
      }
    }
  }

  function getEndlessRank(doneLaps, totalPts) {
    if (doneLaps >= 4 || totalPts >= 3000) return { badge: '👑 无尽破界溜鬼王', sub: '四位追捕者轮番上阵 · 统统抓不到你!' };
    if (doneLaps >= 2 || totalPts >= 1500) return { badge: '🔥 急刹连闯战神', sub: '黄灯急刹氮气冲线 · 连破多轮终点!' };
    if (doneLaps >= 1 || totalPts >= 750) return { badge: '⚡ 极速影帝蛋', sub: '成功冲破终点线 · 换新追捕者继续狂飙!' };
    return { badge: '🌱 木头人萌新', sub: '绿灯果断按住冲 · 变黄急刹蓄满金光氮气!' };
  }

  return {
    playable() { return true; },
    layout(width, height) {
      const first = racers.length === 0;
      w = width;
      h = height;
      computeDots();
      if (first) resetGame();
    },
    restart() {
      audio.play('click', 0.6);
      resetGame();
    },
    cancel() {
      holding = false;
      activePtr = null;
      sprintTime = 0;
      sprintZoom = 0;
    },
    pointer(type, pt) {
      if (type === 'pointerdown') {
        audio.unlock();
        if (hitRect(pt, soundRect)) {
          audio.toggleMute();
          audio.play('click', 0.5);
          return;
        }
        // Result card click
        if ((phase === 'caught' || phase === 'timeout' || phase === 'cashout') && resultDelay <= 0) {
          if (hitRect(pt, resultBtns.btnRect)) {
            audio.play('click', 0.7);
            resetGame();
          }
          return;
        }
        // Voluntary Cash-Out Chip during endless sprinting
        if (phase === 'playing' && cashOutRect && hitRect(pt, cashOutRect)) {
          holding = false;
          activePtr = null;
          sprintTime = 0;
          sprintZoom = 0;
          nitroQueued = false;
          nitroTimer = 0;
          phase = 'cashout';
          resultDelay = 0;
          progress.score = Math.max(progress.score || 0, currentScore());
          audio.play('win', 0.88);
          audio.play('firework', 0.82);
          return;
        }
        // Eggy color switcher dots while still at 0% start line
        if (phase === 'ready') {
          for (const d of skinDots) {
            if (hitRect(pt, d.rect)) {
              selectedEggy = d.id;
              progress.selectedEggy = d.id;
              buildRacers();
              audio.play('pop', 0.72, 1.08);
              juice.ring(d.cx, d.cy, 30, EGGY_INFO[d.id].color);
              return;
            }
          }
          phase = 'playing';
        }
        if (phase === 'playing') {
          activePtr = pt.id;
          handlePlayerStart();
        }
      } else if ((type === 'pointerup' || type === 'pointercancel') && pt.id === activePtr) {
        activePtr = null;
        handlePlayerStop();
      }
    },
    update(dt) {
      t += dt;
      juice.update(dt);
      const simDt = juice.consumeDt(dt);

      if (clutchTagTimer > 0) clutchTagTimer = Math.max(0, clutchTagTimer - dt);
      if (lapBanner.timer > 0) lapBanner.timer = Math.max(0, lapBanner.timer - dt);
      if (decoyDollFx) {
        decoyDollFx.timer -= dt;
        decoyDollFx.vy += 980 * dt;
        decoyDollFx.x += decoyDollFx.vx * dt;
        decoyDollFx.y += decoyDollFx.vy * dt;
        decoyDollFx.rot += decoyDollFx.spin * dt;
        if (decoyDollFx.timer <= 0) decoyDollFx = null;
      }

      // Update comedic shoe brake-smoke & footstep puffs
      for (let i = skidPuffs.length - 1; i >= 0; i--) {
        const p = skidPuffs[i];
        p.life -= simDt;
        p.x += p.vx * simDt;
        p.y += p.vy * simDt;
        p.r += simDt * 18;
        if (p.life <= 0) skidPuffs.splice(i, 1);
      }

      if (resultDelay > 0) resultDelay = Math.max(0, resultDelay - dt);
      if (laserZap) {
        laserZap.timer -= dt;
        if (laserZap.timer <= 0) laserZap = null;
      }
      for (let i = fishBonks.length - 1; i >= 0; i--) {
        fishBonks[i].timer += dt;
        if (fishBonks[i].timer >= fishBonks[i].dur) fishBonks.splice(i, 1);
      }
      if (fakeoutBanner > 0) fakeoutBanner = Math.max(0, fakeoutBanner - dt);

      const pr = playerRacer();
      // Subtle forward camera sprint-zoom (1.0 -> 1.032 with nitro!) while holding & sprinting during green/warn!
      const sprintingNow = phase === 'playing' && holding && pr && pr.alive && !pr.finished && (light === 'green' || light === 'warn');
      const zoomCap = nitroTimer > 0 ? 0.034 : 0.025;
      const targetSprintZoom = sprintingNow ? Math.min(zoomCap, 0.008 + sprintTime * 0.028) : 0;
      sprintZoom += (targetSprintZoom - sprintZoom) * Math.min(1, dt * (sprintingNow ? 5.5 : 14));

      // Smooth hunter turn animation (keep full shoulder silhouette during warn, snap fast on red!)
      const targetFlip = light === 'red' ? 1 : light === 'warn' ? 0.12 : 0;
      const flipRate = light === 'red' ? 24 : 18;
      hunterFlipAnim += (targetFlip - hunterFlipAnim) * Math.min(1, simDt * flipRate);

      // Update blasted racers & visual brake-skid timer
      for (const r of racers) {
        r.sx += (1 - r.sx) * Math.min(1, simDt * 12);
        r.sy += (1 - r.sy) * Math.min(1, simDt * 12);
        if (r.skidTimer > 0) r.skidTimer = Math.max(0, r.skidTimer - simDt);
        if (!r.alive) {
          r.blastVy += (r.blastGrav || 1100) * simDt;
          r.blastX += r.blastVx * simDt;
          r.blastY += r.blastVy * simDt;
          r.blastRot += simDt * (r.blastSpin || 14);
        }
      }

      if (phase !== 'playing') return;

      // Tick 1.45x 金光氮气起跑 window during Green Light!
      if (nitroTimer > 0) {
        if (light === 'green') {
          nitroTimer = Math.max(0, nitroTimer - simDt);
        } else {
          nitroTimer = 0;
        }
      }

      // Per-lap countdown clock (resets cleanly on every lap breakthrough!)
      elapsed += simDt;
      timeLeft = Math.max(0, lapTimeBudget - elapsed);
      if (timeLeft <= 0) {
        phase = 'timeout';
        holding = false;
        nitroQueued = false;
        nitroTimer = 0;
        sprintTime = 0;
        sprintZoom = 0;
        resultDelay = 0.25;
        progress.score = Math.max(progress.score || 0, currentScore());
        audio.play('alarm', 0.7);
        audio.play('fail', 0.85);
        return;
      }

      // Hunter Red-Light / Green-Light State Machine
      lightTimer -= simDt;
      if (light === 'green') {
        noteTimer -= simDt;
        if (noteTimer <= 0) {
          noteTimer = 0.56;
          audio.play('click', 0.22, 0.95 + Math.random() * 0.18);
        }
        if (lightTimer <= 0) {
          // Enter Yellow Warning (shorter as progress approaches 100%!)
          light = 'warn';
          warnClutchClaimed = false;
          const prog = pr ? pr.progress : 0;
          // Devious late-stage fakeout after 45% progress!
          isFakeoutWarn = prog >= 0.45 && Math.random() < 0.28;
          warnDur = isFakeoutWarn ? 0.28 : Math.max(0.38, 0.68 - prog * 0.26);
          lightTimer = warnDur;
          if (!isFakeoutWarn) redCycleCount++;
          audio.play('alarm', 0.72, 1.0 + prog * 0.25);
          for (const r of racers) {
            if (!r.isPlayer && r.alive) {
              const panicThisCycle = !isFakeoutWarn && (
                (r.aiClumsyCycle > 0 && r.aiClumsyCycle === redCycleCount) ||
                (redCycleCount >= 3 && Math.random() < 0.25)
              );
              r.aiStopCountdown = panicThisCycle ? warnDur + 0.22 + Math.random() * 0.16 : r.aiReactDelay * warnDur;
            }
          }
        }
      } else if (light === 'warn') {
        if (lightTimer <= 0) {
          if (isFakeoutWarn) {
            scheduleGreen();
            fakeoutBanner = 0.95;
            audio.play('pop', 0.8, 1.25);
            const { stageTop } = trackGeom();
            juice.floatText(w * 0.5, stageTop + 72, '😜 哈哈假回头!', '#FFD43B', 24);
          } else {
            light = 'red';
            redElapsed = 0;
            lightTimer = 1.35 + Math.random() * 0.95;
            audio.play('slam', 0.68, 1.12);
            audio.play('heartbeat', 0.68, 1.04);
            juice.punch(5, 0, 1, 0.012);
          }
        }
      } else if (light === 'red') {
        const prevBeat = Math.floor(redElapsed / 0.62);
        redElapsed += simDt;
        const curBeat = Math.floor(redElapsed / 0.62);
        if (curBeat > prevBeat && lightTimer > 0.25) {
          audio.play('heartbeat', 0.64, 1.06 + Math.min(0.18, redElapsed * 0.06));
        }
        if (lightTimer <= 0) {
          scheduleGreen();
          audio.play('pop', 0.65, 1.15);
        }
      }

      // Update Player & AI Racers
      let lapAdvanced = false;
      for (const r of racers) {
        if (!r.alive || r.finished) continue;

        if (r.isPlayer) {
          r.running = holding && !redShieldGrace;
          if (r.running) {
            sprintTime += simDt;
            r.skidTilt = 0;
          }
        } else {
          if (light === 'green') {
            r.running = true;
          } else if (light === 'warn' || light === 'red') {
            if (r.aiStopCountdown > 0) {
              r.aiStopCountdown -= simDt;
              r.running = true;
            } else {
              r.running = false;
            }
          }
        }

        r.frozen = !r.running;

        if (r.running) {
          const boostMult = (r.isPlayer && nitroTimer > 0 && light === 'green') ? 1.45 : 1.0;
          r.progress += r.speed * boostMult * simDt;
          r.stride += simDt * (boostMult > 1 ? 26 : 21);
          r.dustTimer -= simDt;
          if (r.dustTimer <= 0) {
            r.dustTimer = r.isPlayer ? (boostMult > 1 ? 0.065 : 0.095) : 0.14;
            const sp = racerScreenPos(r);
            if (r.isPlayer) {
              const footSide = Math.sin(r.stride) >= 0 ? 7 : -7;
              const sparkCols = boostMult > 1
                ? ['#FFD43B', '#FEF08A', '#FB923C', '#FFFFFF']
                : light === 'warn'
                  ? ['#FDE047', '#38BDF8', '#FFFFFF']
                  : ['#86EFAC', '#FEF08A', '#FFFFFF'];
              juice.burst(sp.x + footSide, sp.y + 5, boostMult > 1 ? 5 : 3, sparkCols, boostMult > 1 ? 155 : 108, 5.0);
              skidPuffs.push({
                x: sp.x + footSide,
                y: sp.y + 5,
                vx: -footSide * 1.6 + (Math.random() - 0.5) * 14,
                vy: 24 + Math.random() * 18,
                r: 4.0 + Math.random() * 1.5,
                life: 0.22,
                maxLife: 0.26,
              });
            } else {
              juice.burst(sp.x, sp.y + 4, 2, ['#E2E8F0', '#FFFFFF'], 85, 4.0);
            }
          }

          // Caught moving during RED LIGHT (with fair 0.13s human reaction grace window!)
          if (light === 'red' && redElapsed > 0.13) {
            zapRacer(r);
            continue;
          }

          // Finish line check: Player seamlessly breaks into Lap N+1 with +500 Bounty & New Hunter!
          if (r.progress >= 1.0) {
            if (r.isPlayer) {
              advanceToNextLap(r);
              lapAdvanced = true;
              break;
            } else {
              r.progress = 1.0;
              r.finished = true;
              r.running = false;
            }
          }
        }
      }

      if (!lapAdvanced) {
        syncEndlessGoal();
      }
    },
    draw(ctx, width, height) {
      const safe = bridge.getSafeRect();
      const { stageTop, balconyH, finishY, startY, topHalfW, botHalfW } = trackGeom();
      const hunterInfo = HUNTER_MAP[curHunterId] || HUNTERS[0];
      const pr = playerRacer();

      ctx.save();
      juice.applyShake(ctx, width, height);
      if (sprintZoom > 0.0005) {
        const z = 1 + sprintZoom;
        const fx = width * 0.5;
        const fy = finishY + (startY - finishY) * 0.32;
        ctx.translate(fx, fy);
        ctx.scale(z, z);
        ctx.translate(-fx, -fy);
      }

      // 1. Dramatic Theater & Track Backdrop (offscreen-baked — 100% immune to C2D-06 & Android cross-frame gradient bugs!)
      if (light === 'red') {
        drawCachedBg(ctx, width, height, '#450A0A', '#1E1B2E', '#2A0A18');
      } else if (light === 'warn') {
        drawCachedBg(ctx, width, height, '#451A03', '#1E1B2E', '#2E1810');
      } else {
        drawCachedBg(ctx, width, height, '#064E3B', '#1E1B4B', '#132A2E');
      }

      // 2. Perspective Race Track + Bold Traffic-Light Track-Border Signal Glow!
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.moveTo(width / 2 - topHalfW, finishY);
      ctx.lineTo(width / 2 + topHalfW, finishY);
      ctx.lineTo(width / 2 + botHalfW, startY + 26);
      ctx.lineTo(width / 2 - botHalfW, startY + 26);
      ctx.closePath();
      ctx.fill();

      const warnFlash = 0.55 + 0.45 * Math.abs(Math.sin(t * 24));
      const nitroActive = nitroTimer > 0 && light === 'green';
      const borderCol = light === 'red'
        ? 'rgba(239, 68, 68, 0.86)'
        : light === 'warn'
          ? `rgba(250, 204, 21, ${warnFlash})`
          : nitroActive
            ? 'rgba(253, 224, 71, 0.96)'
            : (pr?.running ? 'rgba(74, 222, 128, 0.90)' : 'rgba(52, 211, 153, 0.42)');
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = (light === 'warn' || nitroActive) ? 4.6 : (light === 'red' || pr?.running ? 3.8 : 2.2);
      ctx.stroke();

      // Exciting kinetic sprint speed lines streaking along track while Player Eggy sprints!
      if (phase === 'playing' && pr && pr.alive && pr.running) {
        ctx.strokeStyle = nitroActive
          ? 'rgba(253, 224, 71, 0.72)'
          : light === 'warn'
            ? 'rgba(253, 224, 71, 0.45)'
            : 'rgba(134, 239, 172, 0.42)';
        ctx.lineWidth = nitroActive ? 3.0 : 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const laneFrac = 0.72 + (i % 3) * 0.11;
          const cycle = ((t * (nitroActive ? 5.6 : 3.8)) + i * 0.19) % 1;
          const y0 = finishY + cycle * (startY - finishY);
          const y1 = Math.min(startY + 22, y0 + 28 + cycle * 22);
          const hw0 = topHalfW + (botHalfW - topHalfW) * cycle;
          const hw1 = topHalfW + (botHalfW - topHalfW) * Math.min(1, cycle + 0.12);
          ctx.moveTo(width / 2 + side * hw0 * laneFrac, y0);
          ctx.lineTo(width / 2 + side * hw1 * laneFrac, y1);
        }
        ctx.stroke();
      }

      // Lane divider lines
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.setLineDash([8, 8]);
      for (let i = 1; i <= 3; i++) {
        const f = i / 4;
        const tx = width / 2 - topHalfW + topHalfW * 2 * f;
        const bx = width / 2 - botHalfW + botHalfW * 2 * f;
        ctx.beginPath();
        ctx.moveTo(tx, finishY);
        ctx.lineTo(bx, startY + 26);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Distance markers (25%, 50%, 75%)
      ctx.font = '800 12px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      for (const pct of [0.25, 0.5, 0.75]) {
        const my = startY + (finishY - startY) * pct;
        const hw = botHalfW + (topHalfW - botHalfW) * pct;
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.beginPath();
        ctx.moveTo(width / 2 - hw, my);
        ctx.lineTo(width / 2 + hw, my);
        ctx.stroke();
        ctx.fillText(`${Math.round(pct * 100)}%`, width / 2 + hw - 6, my - 4);
      }

      // Checkered Neon FINISH LINE!
      const cols = 12;
      const cellW = (topHalfW * 2) / cols;
      for (let c = 0; c < cols; c++) {
        for (let row = 0; row < 2; row++) {
          ctx.fillStyle = (c + row) % 2 === 0 ? '#FFFFFF' : '#0F172A';
          ctx.fillRect(width / 2 - topHalfW + c * cellW, finishY - 8 + row * 8, cellW, 8);
        }
      }
      ctx.restore();

      // 3. Top Spotlight Balcony + Giant High-Res Hunter!
      const hunterCx = width / 2;
      const hunterSize = Math.min(138, balconyH * 0.80);
      const hunterCy = stageTop + hunterSize * 0.48 + 2;

      // Sweeping red laser eyes cones when RED LIGHT is active! (layered rgba — zero CanvasGradient!)
      if (light === 'red') {
        const sweep = Math.sin(t * 7.5) * (width * 0.34);
        ctx.save();
        ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
        ctx.beginPath();
        ctx.moveTo(hunterCx, hunterCy - 18);
        ctx.lineTo(hunterCx + sweep - 95, startY + 20);
        ctx.lineTo(hunterCx + sweep + 95, startY + 20);
        ctx.closePath();
        ctx.fill();

        const midY = hunterCy - 18 + (startY + 20 - (hunterCy - 18)) * 0.56;
        ctx.fillStyle = 'rgba(248, 113, 113, 0.28)';
        ctx.beginPath();
        ctx.moveTo(hunterCx, hunterCy - 18);
        ctx.lineTo(hunterCx + sweep * 0.56 - 54, midY);
        ctx.lineTo(hunterCx + sweep * 0.56 + 54, midY);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Spotlight glow behind Hunter (concentric circles — zero CanvasGradient!)
      ctx.save();
      ctx.fillStyle = light === 'red' ? 'rgba(239,68,68,0.20)' : light === 'warn' ? 'rgba(249,115,22,0.22)' : 'rgba(52,211,153,0.14)';
      ctx.beginPath();
      ctx.arc(hunterCx, hunterCy, hunterSize * 0.76, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = light === 'red' ? 'rgba(239,68,68,0.26)' : light === 'warn' ? 'rgba(249,115,22,0.28)' : 'rgba(52,211,153,0.18)';
      ctx.beginPath();
      ctx.arc(hunterCx, hunterCy, hunterSize * 0.46, 0, Math.PI * 2);
      ctx.fill();

      // Physical Hunter Shoulder-Shudder Telegraph & Pulsing Yellow-Orange Warning Ring!
      const warnProg = light === 'warn' ? (1 - Math.max(0, lightTimer) / Math.max(0.18, warnDur)) : 0;
      if (light === 'warn') {
        const wave = (t * 4.2) % 1;
        ctx.save();
        ctx.strokeStyle = `rgba(249, 115, 22, ${0.85 * (1 - wave)})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(hunterCx, hunterCy, hunterSize * (0.44 + wave * 0.24), 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.arc(hunterCx, hunterCy, hunterSize * (0.48 + Math.sin(t * 28) * 0.035 + warnProg * 0.04), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Hunter sprite
      const shakeX = light === 'warn' ? Math.sin(t * 60) * (7 + warnProg * 5) : 0;
      const warnTilt = light === 'warn' ? Math.sin(t * 42) * (0.14 + warnProg * 0.09) : 0;
      const warnSwell = light === 'warn' ? (1.06 + warnProg * 0.09 + Math.sin(t * 32) * 0.03) : 1.0;
      const flipScaleX = Math.cos((1 - hunterFlipAnim) * Math.PI);
      const safeSX = Math.abs(flipScaleX) < 0.14 ? 0.14 : flipScaleX;
      const hImg = assets.getHunter(curHunterId);
      drawSprite(ctx, hImg, hunterCx + shakeX, hunterCy, hunterSize, hunterSize, {
        scaleX: safeSX * warnSwell,
        scaleY: warnSwell,
        rot: warnTilt,
        alpha: light === 'green' ? 0.45 : light === 'warn' ? (0.88 + warnProg * 0.12) : 1.0,
      });

      // Crisp glowing red eyes overlay during RED LIGHT (zero shadowBlur for 60fps mobile GPU!)
      if (light === 'red') {
        const eyeY = hunterCy - hunterSize * 0.14;
        ctx.fillStyle = 'rgba(255, 42, 75, 0.34)';
        ctx.beginPath();
        ctx.arc(hunterCx - 10, eyeY, 9, 0, Math.PI * 2);
        ctx.arc(hunterCx + 10, eyeY, 9, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FF2A4B';
        ctx.strokeStyle = '#FECDD3';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(hunterCx - 10, eyeY, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(hunterCx + 10, eyeY, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Pulsing "!" Warning icon beside Hunter's upper shoulder (never overlaps Top HUD!)
      if (light === 'warn') {
        ctx.font = '900 38px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#7F1D1D';
        const bangX = hunterCx + shakeX + hunterSize * 0.42;
        const bangY = Math.max(stageTop + 18, hunterCy - hunterSize * 0.28);
        ctx.strokeText('!', bangX, bangY);
        ctx.fillStyle = '#FACC15';
        ctx.fillText('!', bangX, bangY);
      }
      ctx.restore();

      // Traffic Light Status Pill cleanly seated between Hunter base and checkered finish line
      const statusText = light === 'red'
        ? `🔴 ${hunterInfo.short}回头了! 别动!`
        : light === 'warn'
          ? '🟡 要回头了!! 快松手!'
          : nitroActive
            ? '🔥 1.45x 金光氮气起跑!! 按住狂飙!'
            : `🟢 ${hunterInfo.short}背过身 · 按住狂奔!`;
      const statusBg = light === 'red'
        ? 'rgba(220,38,38,0.92)'
        : light === 'warn'
          ? 'rgba(234,179,8,0.94)'
          : nitroActive
            ? 'rgba(245,158,11,0.95)'
            : 'rgba(16,185,129,0.88)';
      drawBadge(ctx, width / 2, finishY - 24, statusText, {
        bg: statusBg,
        color: (light === 'warn' || nitroActive) ? '#111827' : '#FFFFFF',
        fontSize: 14, h: 29, padX: 14,
      });

      // Comedic white brake-skid smoke puffs at Eggy's shoes!
      for (const p of skidPuffs) {
        const a = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = a * 0.85;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.arc(p.x + p.r * 0.25, p.y + p.r * 0.18, p.r * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. Draw All 4 Racers (sorted top-to-bottom by y in-place for zero per-frame array allocation!)
      sortedRacersBuf.sort((a, b) => b.progress - a.progress);
      for (const r of sortedRacersBuf) {
        const sp = racerScreenPos(r);
        const bounce = r.running ? Math.abs(Math.sin(r.stride)) * 10 : 0;
        const tilt = !r.alive
          ? r.blastRot
          : r.running
            ? Math.sin(r.stride) * 0.14
            : (r.skidTilt || 0);

        // Unmistakable Eye-Focus Traffic-Light Signal Aura Right Around Player Eggy!
        if (r.isPlayer && r.alive) {
          const bodyCy = sp.y - 28 * sp.scale - bounce * 0.5;
          const auraR = 38 * sp.scale;
          ctx.save();

          if (light === 'warn') {
            // Flashing Amber Warning Ring right around Player Eggy!
            const wPulse = 1 + Math.sin(t * 28) * 0.10;
            ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
            ctx.beginPath();
            ctx.arc(sp.x, bodyCy, auraR * wPulse, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FACC15';
            ctx.lineWidth = 4;
            ctx.stroke();

            ctx.strokeStyle = '#F97316';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.arc(sp.x, bodyCy, (auraR + 7) * wPulse, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          } else if (light === 'red') {
            // Crisp Ice-Shield Ring when safely frozen during Red Light!
            ctx.fillStyle = nitroQueued ? 'rgba(253, 224, 71, 0.24)' : 'rgba(56, 189, 248, 0.20)';
            ctx.beginPath();
            ctx.arc(sp.x, bodyCy, auraR, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = nitroQueued ? '#FFD43B' : '#38BDF8';
            ctx.lineWidth = 3.5;
            ctx.stroke();

            ctx.strokeStyle = nitroQueued ? '#FEF08A' : '#BAE6FD';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.arc(sp.x, bodyCy, auraR + 5, t * 1.6, t * 1.6 + Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          } else if (nitroActive) {
            // 1.45x Golden Nitro Slipstream Aura!
            const nPulse = 1 + Math.sin(t * 28) * 0.10;
            ctx.fillStyle = 'rgba(253, 224, 71, 0.34)';
            ctx.beginPath();
            ctx.arc(sp.x, bodyCy, (auraR + 4) * nPulse, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FFD43B';
            ctx.lineWidth = 4.2;
            ctx.stroke();

            if (r.running) {
              ctx.strokeStyle = '#FEF08A';
              ctx.lineWidth = 3;
              for (const side of [-1, 1]) {
                const lx = sp.x + side * (36 * sp.scale);
                const off = ((t * 180 + (side > 0 ? 18 : 0)) % 24);
                ctx.beginPath();
                ctx.moveTo(lx, bodyCy - 20 + off);
                ctx.lineTo(lx, bodyCy + 8 + off);
                ctx.stroke();
              }
            }
          } else {
            // Emerald Green Sprint Aura while Green!
            const gPulse = r.running ? 1 + Math.sin(t * 18) * 0.06 : 1;
            ctx.fillStyle = r.running ? 'rgba(74, 222, 128, 0.24)' : 'rgba(74, 222, 128, 0.12)';
            ctx.beginPath();
            ctx.arc(sp.x, bodyCy, auraR * gPulse, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#4ADE80';
            ctx.lineWidth = r.running ? 3.6 : 2.4;
            ctx.stroke();

            // Local wind speed lines right around sprinting Player Eggy!
            if (r.running) {
              ctx.strokeStyle = 'rgba(187, 247, 208, 0.8)';
              ctx.lineWidth = 2.2;
              for (const side of [-1, 1]) {
                const lx = sp.x + side * (34 * sp.scale);
                const off = ((t * 120 + (side > 0 ? 18 : 0)) % 24);
                ctx.beginPath();
                ctx.moveTo(lx, bodyCy - 18 + off);
                ctx.lineTo(lx, bodyCy + 4 + off);
                ctx.stroke();
              }
            }
          }

          // Foot ground ring
          ctx.strokeStyle = light === 'warn' ? '#FACC15' : light === 'red' ? (nitroQueued ? '#FFD43B' : '#38BDF8') : (nitroActive ? '#FFD43B' : '#4ADE80');
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(sp.x, sp.y + 4, 25 * sp.scale, 10 * sp.scale, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Choose sprite pose: running alternates walk/pose; frozen switches to sit/green_sleep/std!
        let img;
        if (!r.alive) {
          img = assets.getEggy(r.id, 'sit');
        } else if (r.finished) {
          img = assets.getEggy(r.id, 'pose');
        } else if (r.running) {
          img = assets.getEggy(r.id, Math.sin(r.stride) > 0 ? 'walk' : 'pose');
        } else if (r.frozen && phase === 'playing') {
          img = r.freezePose === 'sleep' ? assets.get('eggies', 'green_sleep') : assets.getEggy(r.id, r.freezePose);
        } else {
          img = assets.getEggy(r.id, 'std');
        }

        drawSprite(ctx, img, sp.x, sp.y - bounce, 68 * sp.scale, 68 * sp.scale, {
          scaleX: r.sx,
          scaleY: r.sy,
          rot: tilt,
          anchorY: 0.92,
          shadow: r.alive,
        });

        // Eye-Focus Floating Tag Right Above Player Eggy (drawn AFTER sprite so it's always 100% legible!)
        if (r.isPlayer && r.alive) {
          ctx.save();
          const tagX = Math.max(64, Math.min(width - 64, sp.x));
          const tagY = sp.y - 76 * sp.scale;
          if (phase === 'playing' && nitroActive) {
            const pop = 1 + Math.sin(t * 26) * 0.07;
            ctx.translate(tagX, tagY);
            ctx.scale(pop, pop);
            drawBadge(ctx, 0, 0, r.running ? '🔥 1.45x 金光氮气!' : '🔥 氮气就绪·按住!', {
              bg: 'rgba(245, 158, 11, 0.96)',
              color: '#111827',
              border: '#FEF08A',
              fontSize: 13.5,
              h: 26,
              padX: 10,
            });
          } else if (phase === 'playing' && !r.running && clutchTagTimer > 0 && (light === 'warn' || light === 'red')) {
            const pop = 1 + Math.sin(t * 24) * 0.06;
            ctx.translate(tagX, tagY);
            ctx.scale(pop, pop);
            drawBadge(ctx, 0, 0, nitroQueued ? '⚡ 极限急刹暴击!' : '⚡ 极限急刹!', {
              bg: nitroQueued ? 'rgba(245, 158, 11, 0.96)' : 'rgba(14, 165, 233, 0.96)',
              color: nitroQueued ? '#111827' : '#FEF08A',
              border: nitroQueued ? '#FEF08A' : '#38BDF8',
              fontSize: 13.5,
              h: 26,
              padX: 10,
            });
          } else if (phase === 'playing' && light === 'warn') {
            const pop = 1 + Math.sin(t * 28) * 0.08;
            ctx.translate(tagX, tagY);
            ctx.scale(pop, pop);
            drawBadge(ctx, 0, 0, r.running ? '⚠️ 快松手!' : '⚡ 极限急刹!', {
              bg: r.running ? '#FACC15' : 'rgba(14, 165, 233, 0.94)',
              color: r.running ? '#111827' : '#FEF08A',
              border: r.running ? '#EF4444' : '#38BDF8',
              fontSize: 13.5,
              h: 26,
              padX: 10,
            });
          } else if (phase === 'playing' && light === 'red' && r.frozen) {
            drawBadge(ctx, tagX, tagY, nitroQueued ? '🔥 蓄满金光氮气' : '🧊 安全定身', {
              bg: nitroQueued ? 'rgba(180, 83, 9, 0.92)' : 'rgba(14, 116, 144, 0.9)',
              color: nitroQueued ? '#FEF08A' : '#E0F2FE',
              border: nitroQueued ? '#FFD43B' : '#7DD3FC',
              fontSize: 12.5,
              h: 24,
              padX: 9,
            });
          } else if (phase === 'playing' && light === 'green' && !r.running) {
            drawBadge(ctx, tagX, tagY, '🟢 按住冲!', {
              bg: 'rgba(22, 163, 74, 0.92)',
              color: '#FFFFFF',
              border: '#86EFAC',
              fontSize: 12.5,
              h: 24,
              padX: 9,
            });
          } else {
            ctx.fillStyle = light === 'green' && r.running ? '#4ADE80' : '#FFD43B';
            ctx.font = '900 13px "PingFang SC", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.strokeStyle = 'rgba(15,23,42,0.85)';
            ctx.lineWidth = 3.5;
            ctx.strokeText('▼ 你', sp.x, sp.y - 68 * sp.scale);
            ctx.fillText('▼ 你', sp.x, sp.y - 68 * sp.scale);
          }
          ctx.restore();
        }

        // Cute Zzz / frozen sparkle on AI buddies when stopped during Red Light!
        if (!r.isPlayer && r.alive && r.frozen && phase === 'playing' && light === 'red') {
          ctx.save();
          ctx.font = '800 13px system-ui, sans-serif';
          ctx.fillStyle = '#BAE6FD';
          ctx.textAlign = 'center';
          ctx.fillText(r.freezePose === 'sleep' ? 'Zzz' : '❄️', sp.x + 20, sp.y - 54 * sp.scale);
          ctx.restore();
        }
      }

      // 4a. Hilarious Spinning Golden Salted-Fish Rival Bonk FX!
      for (const fb of fishBonks) {
        const p = fb.timer / fb.dur;
        const swingIn = Math.min(1, fb.timer / 0.13);
        const followP = Math.max(0, (fb.timer - 0.13) / (fb.dur - 0.13));
        const fx = swingIn < 1
          ? fb.startX + (fb.hitX - fb.startX) * swingIn
          : fb.hitX + fb.dirX * followP * 115;
        const fy = swingIn < 1
          ? fb.startY + (fb.hitY - fb.startY) * swingIn
          : fb.hitY - Math.sin(followP * Math.PI) * 58;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - followP * 0.85);
        // Comic impact star pop at bonk point!
        if (fb.timer >= 0.08 && fb.timer <= 0.42) {
          const popP = (fb.timer - 0.08) / 0.34;
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 3.5 * (1 - popP);
          ctx.beginPath();
          ctx.arc(fb.hitX, fb.hitY, 18 + popP * 38, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Golden aura behind spinning Salted Fish
        ctx.fillStyle = 'rgba(253, 224, 71, 0.32)';
        ctx.beginPath();
        ctx.arc(fx, fy, 34, 0, Math.PI * 2);
        ctx.fill();
        drawSprite(ctx, assets.getProp('prop_fish'), fx, fy, 84, 84, {
          rot: fb.timer * 24 * fb.dirX,
          scaleX: 1 + (1 - p) * 0.18,
          scaleY: 1 + (1 - p) * 0.18,
        });
        ctx.restore();
      }

      // 4b. Frame-1 Bold Animated Press-and-Hold Finger Emblem in Center of Track (phase === 'ready')!
      if (phase === 'ready') {
        const cueCx = width * 0.5;
        const cueCy = Math.round(finishY + (startY - finishY) * 0.44);
        const holdCycle = (t * 1.05) % 1;
        const isPressing = holdCycle < 0.66;
        const pressDepth = isPressing ? Math.min(1, holdCycle / 0.25) : Math.max(0, 1 - (holdCycle - 0.66) / 0.25);

        ctx.save();
        // Upward animated sprint chevrons pointing toward Finish Line
        for (let k = 0; k < 3; k++) {
          const cp = ((t * 2.0) + k / 3) % 1;
          const cyChev = cueCy - 44 - cp * 42;
          ctx.strokeStyle = `rgba(74, 222, 128, ${Math.sin(cp * Math.PI) * 0.92})`;
          ctx.lineWidth = 3.5;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(cueCx - 11, cyChev + 7);
          ctx.lineTo(cueCx, cyChev - 3);
          ctx.lineTo(cueCx + 11, cyChev + 7);
          ctx.stroke();
        }

        // Pulsing concentric hold ripples
        for (let k = 0; k < 2; k++) {
          const rp = (t * 1.5 + k * 0.5) % 1;
          ctx.strokeStyle = `rgba(74, 222, 128, ${(1 - rp) * 0.85})`;
          ctx.lineWidth = 3.2 - rp * 1.5;
          ctx.beginPath();
          ctx.arc(cueCx, cueCy, 28 + rp * 30, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Glowing central press-and-hold pad
        const padR = 32 - pressDepth * 4;
        ctx.fillStyle = isPressing ? 'rgba(34, 197, 94, 0.38)' : 'rgba(15, 23, 42, 0.68)';
        ctx.beginPath();
        ctx.arc(cueCx, cueCy, padR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isPressing ? '#4ADE80' : '#FFD43B';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        // Animated pressing 👆 finger icon
        ctx.font = '900 36px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('👆', cueCx, cueCy + 6 - pressDepth * 5);

        drawBadge(ctx, cueCx, cueCy + 50, '👆 按住不放 = 往前狂奔!', {
          bg: 'rgba(15, 23, 42, 0.90)',
          color: '#4ADE80',
          border: '#4ADE80',
          fontSize: 14,
          h: 30,
          padX: 14,
        });
        ctx.restore();
      }

      // Flying Sleeping Decoy Doll FX when `🛡️装睡替身娃娃` absorbs a Red-Light zap!
      if (decoyDollFx) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, decoyDollFx.timer * 1.8));
        drawSprite(ctx, assets.get('eggies', 'green_sleep'), decoyDollFx.x, decoyDollFx.y, 64, 64, {
          rot: decoyDollFx.rot,
        });
        ctx.restore();
      }

      // Hunter cartoon laser shockwave bolt when someone gets caught!
      if (laserZap) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, laserZap.timer * 3);
        ctx.strokeStyle = '#FF2A4B';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(hunterCx, hunterCy - 14);
        ctx.lineTo(laserZap.targetX, laserZap.targetY);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

      if (lapBanner.timer > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, lapBanner.timer * 2.5);
        drawBadge(ctx, width * 0.5, finishY + 24, lapBanner.text, {
          bg: 'rgba(180, 83, 9, 0.95)',
          color: '#FFFBEB',
          border: '#FDE047',
          fontSize: 12.5,
          h: 28,
          padX: 12,
          maxWidth: Math.min(width - 20, bridge.getSymSafeWidth(finishY + 24, 12)),
        });
        ctx.restore();
      }

      juice.draw(ctx);
      ctx.restore();

      // 5. Clean 2-Row Safe-Area Top HUD: Lap/Timer + Progress/Shield + CashOut + Sound, plus Zeigarnik Bar!
      const topHudY = safe.top + 19;
      const soundX = Math.min(width - 32, safe.right - 22);
      const leftEdge = Math.max(12, safe.left);
      const liveScore = currentScore();

      const timerColor = timeLeft <= 8 ? '#FF595E' : '#FFD43B';
      const timerStr = `🏁${lap}轮·${timeLeft.toFixed(0)}s`;
      ctx.save();
      ctx.font = '800 13.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      const timerW = ctx.measureText(timerStr).width + 20;
      ctx.restore();
      const timerCx = leftEdge + timerW * 0.5;
      drawBadge(ctx, timerCx, topHudY, timerStr, {
        bg: 'rgba(15,23,42,0.78)', color: timerColor, border: 'rgba(255,212,59,0.45)', fontSize: 13.5, h: 30, padX: 10,
      });

      if (phase === 'playing') {
        cashOutRect = drawCashOutChip(ctx, soundX - 70, topHudY, '🏆结算', { w: 68, h: 27 });
      } else {
        cashOutRect = null;
      }

      const pct = Math.min(100, Math.round((pr?.progress || 0) * 100));
      const barAvailLeft = leftEdge + timerW + 6;
      const barAvailRight = cashOutRect ? (soundX - 70 - 38) : (soundX - 32);
      const pBarW = Math.min(176, Math.max(76, barAvailRight - barAvailLeft));
      const pBarX = Math.round((barAvailLeft + barAvailRight) * 0.5 - pBarW * 0.5);
      const pBarH = 24;
      const pBarY = topHudY - pBarH * 0.5;
      ctx.fillStyle = 'rgba(15,23,42,0.72)';
      roundRectPath(ctx, pBarX, pBarY, pBarW, pBarH, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.24)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (pct > 0) {
        ctx.save();
        ctx.fillStyle = '#4ADE80';
        const innerH = pBarH - 4;
        const innerW = Math.min(pBarW - 4, Math.max(innerH, (pBarW - 4) * (pct / 100)));
        roundRectPath(ctx, pBarX + 2, pBarY + 2, innerW, innerH, innerH * 0.5);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 11px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const shieldPart = decoyShield > 0 ? ` · 🛡️×${decoyShield}` : '';
      const barLabel = `💰${liveScore} · ${pct}%${shieldPart}`;
      ctx.fillText(barLabel, pBarX + pBarW * 0.5, topHudY + 0.5, pBarW - 8);

      soundRect = drawSoundButton(ctx, soundX, topHudY, audio.muted);

      const zeigY = safe.top + 46;
      drawZeigarnikBar(ctx, width * 0.5, zeigY, endlessGoal, liveScore, {
        w: Math.min(278, bridge.getSymSafeWidth(zeigY, 12)),
        h: 20,
      });

      // 6. Bottom Interactive Cue + Ready Eggy Color Selector Dots
      if (phase === 'ready') {
        drawBadge(ctx, width / 2, skinDots[0].cy - 34, '🟡 变黄急刹冲线不结束 · 连闯多轮换新追捕者!', {
          bg: 'rgba(15,23,42,0.82)', color: '#FFD43B', fontSize: 13, h: 30,
          maxWidth: Math.min(width - 20, bridge.getSymSafeWidth(skinDots[0].cy - 34, 12)),
        });
        for (const d of skinDots) {
          const act = d.id === selectedEggy;
          ctx.fillStyle = EGGY_INFO[d.id].color;
          ctx.beginPath();
          ctx.arc(d.cx, d.cy, act ? d.r + 2 : d.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = act ? '#FFFFFF' : 'rgba(255,255,255,0.4)';
          ctx.lineWidth = act ? 3 : 1.5;
          ctx.stroke();
        }
      } else if (phase === 'playing') {
        const nitroLive = nitroTimer > 0 && light === 'green';
        const cueText = light === 'warn'
          ? (holding ? '⚠️ 要回头了!! 快松手!!' : (nitroQueued ? '⚡ 极限急刹暴击 +180! 下轮氮气起跑!' : '⚡ 极限急刹 +88! 等追捕者转回!'))
          : light === 'red'
            ? (nitroQueued ? '🔴 金光氮气已就绪 · 绿灯立刻按住!' : '🔴 追捕者扫视中 · 千万别按!')
            : nitroLive
              ? '🔥 1.45x 金光氮气狂飙中!! 变黄快松手!'
              : (holding ? `🏃 第${lap}轮极速冲线中!! 变黄就松手!` : `🟢 第${lap}轮安全绿灯 · 按住狂奔!`);
        const cueBg = light === 'warn'
          ? 'rgba(234,179,8,0.94)'
          : light === 'red'
            ? 'rgba(220,38,38,0.88)'
            : nitroLive
              ? 'rgba(245,158,11,0.95)'
              : (holding ? 'rgba(34,197,94,0.90)' : 'rgba(16,185,129,0.84)');
        drawBadge(ctx, width / 2, Math.min(height - 32, safe.bottom - 14), cueText, {
          bg: cueBg,
          color: (light === 'warn' || nitroLive) ? '#111827' : '#FFFFFF',
          fontSize: 14,
          h: 35,
          padX: 16,
          maxWidth: Math.min(width - 20, bridge.getSymSafeWidth(Math.min(height - 32, safe.bottom - 14), 12)),
        });
      }

      // 7. Result Card (Caught / Timeout / Voluntary Cash-Out)
      if ((phase === 'caught' || phase === 'timeout' || phase === 'cashout') && resultDelay <= 0) {
        const rk = getEndlessRank(lapsCompleted, liveScore);
        const lapSummary = lapsCompleted > 0
          ? `连破 ${lapsCompleted} 轮终点 · 第 ${lap} 轮推进 ${pct}%`
          : `第 1 轮推进 ${pct}%${clutchCount > 0 ? ` · 急刹×${clutchCount}` : ''}`;
        if (phase === 'cashout') {
          resultBtns = drawResultCard(ctx, width, height, {
            title: '🏆 木头人无尽战报',
            scoreText: `${liveScore} 分`,
            badge: rk.badge,
            subtitle: `${lapSummary} · ${rk.sub}`,
            img: assets.getEggy(selectedEggy, 'pose'),
            accent: '#4ADE80',
            btnLabel: '继续冲更高轮!',
          });
        } else if (phase === 'caught') {
          resultBtns = drawResultCard(ctx, width, height, {
            title: '🚨 被抓现行啦!',
            scoreText: `${liveScore} 分`,
            badge: `${rk.badge} · 被${hunterInfo.short}抓获`,
            subtitle: `${lapSummary} · 每闯2轮送🛡️替身娃娃!`,
            img: assets.getHunter(curHunterId),
            accent: '#FF595E',
            btnLabel: '不服再来!',
          });
        } else {
          resultBtns = drawResultCard(ctx, width, height, {
            title: `⏱ 第 ${lap} 轮时间到!`,
            scoreText: `${liveScore} 分`,
            badge: rk.badge,
            subtitle: `${lapSummary} · 变黄急刹拿1.45x氮气冲更快!`,
            img: assets.getEggy(selectedEggy, 'sit'),
            accent: '#FFD43B',
            btnLabel: '再来一局',
          });
        }
      }
    },
  };
}
