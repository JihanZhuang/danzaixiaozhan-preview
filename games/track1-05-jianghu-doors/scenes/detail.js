import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, EGGY_IDS, HUNTERS } from '../../../shared/assets.js';
import {
  roundRectPath,
  hitRect,
  drawSprite,
  drawBadge,
  drawSoundButton,
  createJuice,
  drawResultCard,
} from '../../../shared/canvas-ui.js';

// Precomputed 16-Eggy golden-angle Phyllotaxis cluster formation (sorted back-to-front by oy)
const FORMATION_SLOTS = Array.from({ length: 16 }, (_, i) => {
  const r = i === 0 ? 0 : Math.sqrt(i) * 11.4;
  const theta = i * 2.399963;
  return {
    idx: i,
    eggyId: EGGY_IDS[i % EGGY_IDS.length],
    ox: Math.cos(theta) * r,
    oy: Math.sin(theta) * r * 0.58,
    phase: i * 0.85,
  };
}).sort((a, b) => a.oy - b.oy);

// Reusable zero-allocation z-ordered draw pool (1: item, 2: gate, 3: boss)
const DRAW_POOL = Array.from({ length: 48 }, () => ({ type: 0, ref: null, relZ: 0, sortZ: 0 }));
const DRAW_ORDER = new Array(48);

function pushDrawSlot(count, type, ref, relZ, sortZ) {
  if (count >= DRAW_POOL.length) return count;
  const slot = DRAW_POOL[count];
  slot.type = type;
  slot.ref = ref;
  slot.relZ = relZ;
  slot.sortZ = sortZ;
  let pos = count;
  while (pos > 0 && DRAW_ORDER[pos - 1].sortZ > sortZ) {
    DRAW_ORDER[pos] = DRAW_ORDER[pos - 1];
    pos--;
  }
  DRAW_ORDER[pos] = slot;
  return count + 1;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function hunterById(id) {
  return HUNTERS.find((h) => h.id === id) || HUNTERS[0];
}

export function createDetail(progress, bridge) {
  const audio = progress._audio || (progress._audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_walk'], ['eggies', 'yellow_pose'], ['eggies', 'yellow_sit'],
    ['eggies', 'pink_walk'], ['eggies', 'pink_pose'], ['eggies', 'pink_sit'],
    ['eggies', 'blue_walk'], ['eggies', 'blue_pose'], ['eggies', 'blue_sit'],
    ['eggies', 'green_happy'], ['eggies', 'green_pose'], ['eggies', 'green_sleep'],
    ['eggies', 'red_run1'], ['eggies', 'red_cheer'], ['eggies', 'red_angry'],
    ['eggies', 'black_walk'], ['eggies', 'black_pose'], ['eggies', 'black_sit'],
    ['props', 'prop_fish'], ['props', 'prop_headphones'],
    ['hunters', 'clown'], ['hunters', 'elephant'], ['hunters', 'shenzhao'],
  ]);

  let W = 390;
  let H = 844;
  let t = 0;

  const VIEW_DIST = 4.2;
  const RUN_SPEED = 1.76;

  // Game phases: 'run' | 'clash' | 'victory' | 'wipeout' | 'result'
  let phase = 'run';
  let phaseTimer = 0;
  let worldZ = 0;
  let currentWave = 1; // 1..8

  // Squad state
  let squadCount = 3;
  let badgePop = 0;
  let squadLaneX = 0; // -0.82 .. +0.82
  let targetLaneX = 0;
  let hasSteered = false;
  let score = 0;
  let fishGates = 0;
  let discoGates = 0;
  let wonRun = false;
  let failReasonText = '';
  let lastBossId = 'clown';

  // World entities along z
  let gates = []; // [{ z, wave, laneX, halfSpan, movingAmp, movingFreq, movingPhase, label, sub, icon, sprite, op, val, good, tag, triggered }]
  let items = []; // [{ z, laneX, moveAmp, movePhase, kind: 'eggy'|'coin'|'barrel'|'poison', eggyId, val, taken }]
  let bosses = []; // [{ z, wave, hunterId, req, triggered, defeated }]
  let activeBoss = null;
  let clashTickTimer = 0;
  let clashHitStep = 0;
  let bossJoltY = 0;
  let bossSquash = 0;
  let bossFlash = 0;
  let bossFly = null; // { hunterId, x, y, vx, vy, rot }
  let flyingEggies = []; // [{ eggyId, x, y, vx, vy, rot, life }]

  // Touch & Keyboard steering
  let dragging = false;
  let dragPid = null;
  let dragStartX = 0;
  let dragLastX = 0;
  let dragMoved = 0;
  const keys = { left: false, right: false };

  let soundRect = null;
  let resultBtnRect = null;

  function onKeyDown(e) {
    if (!bridge.isDetailActive?.()) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
  }

  function onKeyUp(e) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
  }

  function roadGeometry(relZ) {
    const safe = bridge.getSafeRect();
    const horizonY = safe.top + 86;
    const squadY = safe.bottom - 108;
    const clamped = Math.max(0, relZ);
    const pz = clamped * clamped * 0.36 + clamped * 0.64;
    const y = horizonY + (squadY - horizonY) * pz;
    const halfW = W * 0.19 + W * 0.26 * pz;
    const scale = Math.max(0.25, 0.38 + 0.62 * pz);
    return { y, halfW, scale, horizonY, squadY };
  }

  function addDualPair(z, wave, optA, optB) {
    const swap = Math.random() < 0.5;
    const leftOpt = swap ? optB : optA;
    const rightOpt = swap ? optA : optB;
    gates.push({
      ...leftOpt,
      z,
      wave,
      baseLaneX: -0.48,
      laneX: -0.48,
      halfSpan: 0.45,
      movingAmp: 0,
      triggered: false,
      pairId: `w${wave}`,
    });
    gates.push({
      ...rightOpt,
      z,
      wave,
      baseLaneX: 0.48,
      laneX: 0.48,
      halfSpan: 0.45,
      movingAmp: 0,
      triggered: false,
      pairId: `w${wave}`,
    });
  }

  function addGapItems(zStart, zEnd, seed) {
    const mid = (zStart + zEnd) * 0.5;
    const side = seed % 2 === 0 ? -0.45 : 0.45;
    items.push({
      z: zStart + 0.42,
      baseLaneX: side,
      laneX: side,
      moveAmp: 0,
      movePhase: 0,
      kind: 'eggy',
      eggyId: EGGY_IDS[seed % EGGY_IDS.length],
      val: 1,
      taken: false,
    });
    items.push({
      z: mid,
      baseLaneX: 0,
      laneX: 0,
      moveAmp: seed >= 3 ? 0.52 : 0,
      movePhase: seed * 1.3,
      kind: seed % 2 === 0 ? 'barrel' : 'poison',
      val: 2,
      taken: false,
    });
    items.push({
      z: zEnd - 0.42,
      baseLaneX: -side * 0.85,
      laneX: -side * 0.85,
      moveAmp: 0,
      movePhase: 0,
      kind: seed % 3 === 0 ? 'coin' : 'eggy',
      eggyId: EGGY_IDS[(seed + 2) % EGGY_IDS.length],
      val: seed % 3 === 0 ? 40 : 1,
      taken: false,
    });
  }

  function buildWorld() {
    gates = [];
    items = [];
    bosses = [];

    // Starter +1 Eggies right ahead (z = 0.85 & z = 1.42) + Wave 1 dual gates at z = 2.05 (zero empty stretch!)
    items.push({
      z: 0.85,
      baseLaneX: 0,
      laneX: 0,
      moveAmp: 0,
      movePhase: 0,
      kind: 'eggy',
      eggyId: EGGY_IDS[0],
      val: 1,
      taken: false,
    });
    items.push({
      z: 1.42,
      baseLaneX: 0.36,
      laneX: 0.36,
      moveAmp: 0,
      movePhase: 0,
      kind: 'eggy',
      eggyId: EGGY_IDS[1],
      val: 1,
      taken: false,
    });

    // Wave 1: +5 江湖虾米 vs ×2 分身神功
    addDualPair(
      2.05,
      1,
      { label: '+5', sub: '江湖虾米', icon: '🥚', op: 'add', val: 5, good: true, tag: 'recruit' },
      { label: '×2', sub: '分身神功', icon: '✨', op: 'mul', val: 2, good: true, tag: 'clone' },
    );

    // Wave 2: 🐟 咸鱼神兵 (+12) vs ⚡ 天雷陷阱 (÷2)
    addGapItems(2.65, 4.55, 1);
    addDualPair(
      5.15,
      2,
      { label: '+12', sub: '咸鱼神兵', icon: '🐟', sprite: 'prop_fish', op: 'add', val: 12, good: true, tag: 'fish' },
      { label: '÷2', sub: '天雷陷阱', icon: '⚡', op: 'div', val: 2, good: false, tag: 'trap' },
    );

    // Wave 3: 🎧 电音狂暴 (×2) vs 🕳️ 独木断桥 (-8)
    addGapItems(5.75, 7.65, 2);
    addDualPair(
      8.25,
      3,
      { label: '×2', sub: '电音狂暴', icon: '🎧', sprite: 'prop_headphones', op: 'mul', val: 2, good: true, tag: 'disco' },
      { label: '-8', sub: '独木断桥', icon: '🕳️', op: 'sub', val: 8, good: false, tag: 'trap' },
    );

    // Wave 4: MID-BOSS CLASH — 惊魂小丑 战力 18
    addGapItems(8.85, 10.75, 3);
    bosses.push({
      z: 11.45,
      wave: 4,
      hunterId: 'clown',
      req: 18,
      isFinal: false,
      triggered: false,
      defeated: false,
    });

    // Wave 5: MOVING HORIZONTAL GATES — +15 绿蛋援军 vs ☠️ 迷魂毒雾 (-40%)
    addGapItems(12.25, 14.15, 4);
    gates.push({
      z: 14.80,
      wave: 5,
      baseLaneX: 0,
      laneX: 0,
      halfSpan: 0.42,
      movingAmp: 0.48,
      movingFreq: 2.3,
      movingPhase: 0,
      label: '+15',
      sub: '绿蛋援军',
      icon: '🥚',
      op: 'add',
      val: 15,
      good: true,
      tag: 'green',
      triggered: false,
      pairId: 'w5a',
    });
    gates.push({
      z: 15.55,
      wave: 5,
      baseLaneX: 0,
      laneX: 0,
      halfSpan: 0.38,
      movingAmp: 0.48,
      movingFreq: 2.3,
      movingPhase: Math.PI,
      label: '-40%',
      sub: '迷魂毒雾',
      icon: '☠️',
      op: 'pct40',
      val: 0.4,
      good: false,
      tag: 'trap',
      triggered: false,
      pairId: 'w5b',
    });

    // Wave 6: Dual Gate — ×2 分身神功 vs 🪵 滚木机关 (-10)
    addGapItems(16.20, 18.10, 5);
    addDualPair(
      18.70,
      6,
      { label: '×2', sub: '分身神功', icon: '🔥', op: 'mul', val: 2, good: true, tag: 'clone' },
      { label: '-10', sub: '滚木机关', icon: '🪵', op: 'sub', val: 10, good: false, tag: 'trap' },
    );

    // Wave 7: MOVING HORIZONTAL GATES — 🐟 万剑咸鱼 (+18) vs ⚡ 天雷劫阵 (÷2)
    addGapItems(19.30, 21.20, 6);
    gates.push({
      z: 21.85,
      wave: 7,
      baseLaneX: 0,
      laneX: 0,
      halfSpan: 0.42,
      movingAmp: 0.50,
      movingFreq: 2.6,
      movingPhase: 0.7,
      label: '+18',
      sub: '万剑咸鱼',
      icon: '🐟',
      sprite: 'prop_fish',
      op: 'add',
      val: 18,
      good: true,
      tag: 'fish',
      triggered: false,
      pairId: 'w7a',
    });
    gates.push({
      z: 22.60,
      wave: 7,
      baseLaneX: 0,
      laneX: 0,
      halfSpan: 0.38,
      movingAmp: 0.50,
      movingFreq: 2.6,
      movingPhase: 0.7 + Math.PI,
      label: '÷2',
      sub: '天雷劫阵',
      icon: '⚡',
      op: 'div',
      val: 2,
      good: false,
      tag: 'trap',
      triggered: false,
      pairId: 'w7b',
    });

    // Wave 8: FINAL BOSS CLASH — 疯象·莫比 or 沈昭 战力 65
    addGapItems(23.25, 25.15, 7);
    const finalBossId = Math.random() < 0.5 ? 'elephant' : 'shenzhao';
    bosses.push({
      z: 25.90,
      wave: 8,
      hunterId: finalBossId,
      req: 65,
      isFinal: true,
      triggered: false,
      defeated: false,
    });
  }

  function buildRun() {
    phase = 'run';
    phaseTimer = 0;
    worldZ = 0;
    currentWave = 1;

    squadCount = 3;
    badgePop = 0;
    squadLaneX = 0;
    targetLaneX = 0;
    hasSteered = false;
    score = 0;
    fishGates = 0;
    discoGates = 0;
    wonRun = false;
    failReasonText = '';
    lastBossId = 'clown';

    activeBoss = null;
    clashTickTimer = 0;
    clashHitStep = 0;
    bossJoltY = 0;
    bossSquash = 0;
    bossFlash = 0;
    bossFly = null;
    flyingEggies = [];

    dragging = false;
    dragPid = null;
    keys.left = false;
    keys.right = false;
    juice.clear();

    buildWorld();
  }

  function scatterLostEggies(count) {
    const geo = roadGeometry(1.0);
    const sx = W * 0.5 + squadLaneX * (geo.halfW - 22);
    const sy = geo.squadY;
    const n = Math.min(12, Math.max(2, count));
    for (let i = 0; i < n; i++) {
      const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      const sp = 180 + Math.random() * 190;
      flyingEggies.push({
        eggyId: EGGY_IDS[i % EGGY_IDS.length],
        x: sx + (Math.random() - 0.5) * 30,
        y: sy,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 90,
        rot: 0,
        life: 0.9,
      });
    }
  }

  function triggerWipeout(reason, bossId = 'clown') {
    phase = 'wipeout';
    phaseTimer = 0;
    wonRun = false;
    failReasonText = reason;
    lastBossId = bossId;
    scatterLostEggies(Math.max(6, squadCount));
    squadCount = 0;
    audio.play('fail', 0.88, 0.92);
    audio.play('boing', 0.82, 0.75);
    juice.hitStop(0.05);
    juice.flash('#EF4444', 0.25, 0.09);
    juice.punch(16, 0, 1, 0.030);
    juice.floatText(W * 0.5, H * 0.44, `💥 ${reason}`, '#FF595E', 26);
  }

  function applyGate(g) {
    // Mark sibling gate in a dual pair as triggered so only 1 of a side-by-side pair fires
    for (const other of gates) {
      if (other.pairId === g.pairId) other.triggered = true;
    }

    const prev = squadCount;
    if (g.op === 'add') {
      squadCount += g.val;
    } else if (g.op === 'mul') {
      squadCount *= g.val;
    } else if (g.op === 'sub') {
      squadCount -= g.val;
    } else if (g.op === 'div') {
      squadCount = Math.floor(squadCount / g.val);
    } else if (g.op === 'pct40') {
      squadCount = Math.floor(squadCount * 0.6);
    }

    badgePop = 1.0;
    const geo = roadGeometry(1.0);
    const sx = W * 0.5 + squadLaneX * (geo.halfW - 22);
    const sy = geo.squadY;

    if (g.good) {
      const gained = Math.max(0, squadCount - prev);
      score += 120 + gained * 10;
      if (g.tag === 'fish') {
        fishGates++;
        audio.play('fish_slap', 0.85, 1.08);
      }
      audio.playCombo('combo', Math.min(9, currentWave), 0.84);
      audio.play('pop', 0.75, 1.2);
      if (g.op === 'mul') {
        juice.hitStop(0.035);
        juice.punch(8, 0, -1, 0.02);
        juice.flash('#38BDF8', 0.16, 0.07);
        juice.slash(sx, sy - 24, 0.35, 92, '#38BDF8', 7);
      } else {
        juice.hitStop(0.026);
        juice.punch(6, 0, -1, 0.015);
        juice.slash(sx, sy - 22, -0.35, 76, '#FFD43B', 6);
      }
      juice.burst(sx, sy - 20, 24, ['#38BDF8', '#FFD43B', '#8CE99A', '#FFFFFF'], 280, 7);
      juice.ring(sx, sy - 10, 96, '#FFD43B');
      juice.floatText(sx, sy - 58, `${g.sub} ${g.label}! (+${gained}蛋)`, '#FFD43B', 24);
      if (g.tag === 'disco') discoGates++;
    } else {
      const lost = Math.max(1, prev - Math.max(0, squadCount));
      scatterLostEggies(Math.min(8, lost));
      audio.play('crack', 0.82, 0.95);
      audio.play('squish', 0.75, 0.85);
      juice.hitStop(0.035);
      juice.punch(11, 0, 1, 0.022);
      juice.flash('#EF4444', 0.18, 0.07);
      juice.slash(sx, sy - 18, 0.45, 76, '#FF595E', 6);
      juice.burst(sx, sy - 16, 20, ['#EF4444', '#A855F7', '#FFFFFF'], 260, 7);
      juice.floatText(sx, sy - 56, `${g.sub} ${g.label}! (-${lost}蛋)`, '#FF595E', 24);
      if (squadCount <= 0) {
        triggerWipeout(`误闯${g.sub}全军覆没!`, currentWave <= 4 ? 'clown' : 'elephant');
      }
    }
  }

  function computeEnding() {
    if (!wonRun) {
      return {
        title: '鼻青脸肿小虾米',
        badge: `💥 ${failReasonText || '被Boss一脚踢飞!'}`,
        subtitle: '瞄准青金色倍增门 · 躲开红紫陷阱再来一局!',
        img: assets.getHunter(lastBossId),
        accent: '#FF595E',
      };
    }
    if (squadCount >= 90) {
      return {
        title: '👑 百蛋武林盟主',
        badge: `🥚 终局 ${squadCount} 只蛋仔大军碾压终极Boss!`,
        subtitle: '算无遗策选对每道倍增门 · 惊魂江湖第一人!',
        img: assets.getEggy('yellow', 'pose'),
        accent: '#FFD43B',
      };
    }
    if (fishGates >= 1) {
      return {
        title: '🐟 咸鱼江湖霸主',
        badge: `🐟 率 ${squadCount} 只咸鱼大军拍飞终极Boss!`,
        subtitle: '咸鱼神兵加成拉满 · Boss连夜逃出江湖!',
        img: assets.getProp('prop_fish'),
        accent: '#FFD43B',
      };
    }
    return {
      title: '⚔️ 险胜过江龙',
      badge: `🔥 率 ${squadCount} 只蛋仔惊险撞飞终极Boss!`,
      subtitle: '再攒满 90 只蛋仔即可加冕【百蛋武林盟主】!',
      img: assets.getEggy('red', 'pose'),
      accent: '#38BDF8',
    };
  }

  function layout(w, h) {
    W = w;
    H = h;
  }

  function update(dt) {
    t += dt;
    badgePop = Math.max(0, badgePop - dt * 3.8);
    bossJoltY *= Math.exp(-16 * dt);
    bossSquash = Math.max(0, bossSquash - dt * 8.5);
    bossFlash = Math.max(0, bossFlash - dt * 8.5);
    juice.update(dt);

    const simDt = juice.consumeDt(dt);

    // Update flying scattered Eggies & blasted Boss
    for (let i = flyingEggies.length - 1; i >= 0; i--) {
      const fe = flyingEggies[i];
      fe.life -= simDt;
      if (fe.life <= 0) { flyingEggies.splice(i, 1); continue; }
      fe.x += fe.vx * simDt;
      fe.y += fe.vy * simDt;
      fe.vy += 460 * simDt;
      fe.rot += 12 * simDt;
    }

    if (bossFly) {
      bossFly.x += bossFly.vx * simDt;
      bossFly.y += bossFly.vy * simDt;
      bossFly.rot += 14 * simDt;
      if (bossFly.y < -260) bossFly = null;
    }

    // Update moving gates & rolling barrels
    for (const g of gates) {
      if (g.movingAmp > 0) {
        g.laneX = Math.sin(t * g.movingFreq + g.movingPhase) * g.movingAmp;
      }
    }
    for (const it of items) {
      if (it.moveAmp > 0) {
        it.laneX = Math.sin(t * 2.5 + it.movePhase) * it.moveAmp;
      }
    }

    if (phase === 'wipeout') {
      phaseTimer += dt;
      if (phaseTimer >= 1.15) {
        phase = 'result';
        phaseTimer = 0;
      }
      return;
    }

    if (phase === 'victory') {
      phaseTimer += dt;
      if (phaseTimer >= 1.15) {
        phase = 'result';
        phaseTimer = 0;
      }
      return;
    }

    if (phase === 'clash' && activeBoss) {
      phaseTimer += simDt;
      clashTickTimer -= simDt;
      const geo = roadGeometry(0.92);
      const bx = W * 0.5;
      const by = geo.y - 34;

      // Rapid multi-hit dogpile impacts with razor slash crosses & Boss knockback jolts!
      if (clashTickTimer <= 0 && phaseTimer < 0.85) {
        clashTickTimer = 0.13;
        clashHitStep++;
        bossJoltY = -16;
        bossSquash = 1.0;
        bossFlash = 1.0;

        audio.playCombo(clashHitStep % 2 === 0 ? 'fish_slap' : 'slam', clashHitStep, 0.84);
        const hitX = bx + (Math.random() - 0.5) * 54;
        const hitY = by - 14 + (Math.random() - 0.5) * 34;
        juice.punch(8, (Math.random() - 0.5) * 0.6, -1, 0.017);
        juice.slash(hitX, hitY, (Math.random() - 0.5) * 2.4, 86, '#FEF08A', 7);
        juice.burst(hitX, hitY, 10, ['#FFD43B', '#FF7EB6', '#38BDF8', '#FFFFFF'], 240, 6);
        const hitDmg = Math.max(3, Math.round(squadCount * 0.18));
        juice.floatText(bx + (Math.random() - 0.5) * 76, by - 40, `-${hitDmg}!`, '#FEF08A', 22);
      }

      if (phaseTimer >= 0.92) {
        const bInfo = hunterById(activeBoss.hunterId);
        if (squadCount >= activeBoss.req) {
          // BOSS BLASTED INTO THE SKY!
          activeBoss.defeated = true;
          bossFly = {
            hunterId: activeBoss.hunterId,
            x: bx,
            y: by,
            vx: (Math.random() < 0.5 ? -1 : 1) * 190,
            vy: -760,
            rot: 0,
          };
          const bonus = activeBoss.isFinal ? 800 : 500;
          score += bonus + squadCount * (activeBoss.isFinal ? 12 : 5);
          if (!activeBoss.isFinal) {
            squadCount = Math.max(10, squadCount - 5);
          }
          audio.play('rocket', 0.9, 1.05);
          audio.play('firework', 0.88, 1.0);
          audio.play('win', 0.85, 1.08);
          juice.hitStop(0.06);
          juice.flash('#FEF08A', 0.25, 0.09);
          juice.punch(16, 0, -1, 0.034);
          juice.slash(bx, by, 0.38, 122, '#FFD43B', 9);
          juice.burst(bx, by, 38, ['#FFD43B', '#4CC9F0', '#FF7EB6', '#8CE99A'], 380, 9);
          juice.ring(bx, by, 150, '#FFD43B');
          juice.floatText(W * 0.5, by - 48, `🚀 撞飞${bInfo.short}! +${bonus}`, '#FFD43B', 27);

          if (activeBoss.isFinal) {
            wonRun = true;
            phase = 'victory';
            phaseTimer = 0;
          } else {
            activeBoss = null;
            phase = 'run';
            phaseTimer = 0;
          }
        } else {
          // Squad count < Boss requirement -> hilarious wipeout!
          const lackMsg = `仅${squadCount}蛋(需${activeBoss.req}) · 被${bInfo.short}一脚踢飞!`;
          activeBoss = null;
          triggerWipeout(lackMsg, bosses[bosses.length - 1]?.triggered ? bosses[bosses.length - 1].hunterId : 'clown');
        }
      }
      return;
    }

    if (phase !== 'run') return;

    // Keyboard horizontal steering
    if (keys.left) {
      targetLaneX = clamp(targetLaneX - simDt * 2.2, -0.82, 0.82);
      hasSteered = true;
    }
    if (keys.right) {
      targetLaneX = clamp(targetLaneX + simDt * 2.2, -0.82, 0.82);
      hasSteered = true;
    }
    squadLaneX += (targetLaneX - squadLaneX) * (1 - Math.exp(-24 * simDt));

    // Scroll forward up the Jianghu bridge!
    worldZ += RUN_SPEED * simDt;

    // Track current wave (1..8) for HUD
    if (worldZ < 2.35) currentWave = 1;
    else if (worldZ < 5.45) currentWave = 2;
    else if (worldZ < 8.55) currentWave = 3;
    else if (worldZ < 11.85) currentWave = 4;
    else if (worldZ < 15.90) currentWave = 5;
    else if (worldZ < 19.00) currentWave = 6;
    else if (worldZ < 22.95) currentWave = 7;
    else currentWave = 8;

    // Check road collectibles & obstacles
    const geoSquad = roadGeometry(1.0);
    const sx = W * 0.5 + squadLaneX * (geoSquad.halfW - 22);
    const sy = geoSquad.squadY;

    for (const it of items) {
      if (it.taken) continue;
      if (worldZ >= it.z - 0.14 && worldZ <= it.z + 0.22) {
        if (Math.abs(squadLaneX - it.laneX) <= 0.34) {
          it.taken = true;
          if (it.kind === 'eggy') {
            squadCount += it.val;
            score += 30;
            badgePop = 0.7;
            audio.playCombo('pop', Math.min(9, Math.max(0, squadCount - 3)), 0.76);
            juice.slash(sx, sy - 14, 0.4, 44, '#8CE99A', 4);
            juice.burst(sx, sy - 10, 10, ['#FFD43B', '#8CE99A', '#FFFFFF'], 190, 5);
            juice.floatText(sx, sy - 44, `+${it.val} 援军!`, '#8CE99A', 20);
          } else if (it.kind === 'coin') {
            score += it.val;
            audio.play('coin', 0.8, 1.2);
            juice.burst(sx, sy - 12, 12, ['#FFD43B', '#FEF08A'], 200, 5);
            juice.floatText(sx, sy - 44, `🪙 +${it.val}分`, '#FFD43B', 20);
          } else {
            // Rolling barrel or poison puddle!
            squadCount -= it.val;
            badgePop = 0.7;
            scatterLostEggies(2);
            audio.play(it.kind === 'barrel' ? 'crack' : 'squish', 0.78, 0.95);
            juice.punch(8, 0, 1, 0.016);
            juice.slash(sx, sy - 14, 0.4, 54, '#FF595E', 5);
            juice.floatText(sx, sy - 44, `-${it.val} 踩中机关!`, '#FF595E', 20);
            if (squadCount <= 0) {
              triggerWipeout('踩中机关全军覆没!', currentWave <= 4 ? 'clown' : 'elephant');
              return;
            }
          }
        }
      }
    }

    // Check Dual / Moving Multiplier Gates!
    for (const g of gates) {
      if (g.triggered) continue;
      if (worldZ >= g.z) {
        if (g.movingAmp > 0) {
          // Moving single gate: hits only if squad intersects its sliding span!
          if (Math.abs(squadLaneX - g.laneX) <= g.halfSpan + 0.12) {
            applyGate(g);
            if (phase !== 'run') return;
          } else {
            g.triggered = true;
          }
        } else {
          // Side-by-side dual gate: pick whichever gate is closer to squadLaneX
          const pickLeft = squadLaneX <= 0;
          if ((pickLeft && g.baseLaneX < 0) || (!pickLeft && g.baseLaneX > 0)) {
            applyGate(g);
            if (phase !== 'run') return;
          }
        }
      }
    }

    // Check Boss Clashes (Wave 4 Mid-Boss & Wave 8 Final Boss)
    for (const b of bosses) {
      if (b.triggered) continue;
      if (worldZ >= b.z - 0.18) {
        b.triggered = true;
        lastBossId = b.hunterId;
        activeBoss = b;
        phase = 'clash';
        phaseTimer = 0;
        clashTickTimer = 0.04;
        clashHitStep = 0;
        bossJoltY = 0;
        bossSquash = 0;
        bossFlash = 0;
        targetLaneX = 0;
        audio.play('alarm', 0.72, 1.08);
        return;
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
      if (phase === 'run') {
        dragging = true;
        dragPid = pt.id;
        dragStartX = pt.x;
        dragLastX = pt.x;
        dragMoved = 0;
      }
    } else if (type === 'pointermove') {
      if (dragging && (dragPid === null || pt.id === dragPid) && phase === 'run') {
        const dx = pt.x - dragLastX;
        dragLastX = pt.x;
        dragMoved += Math.abs(dx);
        if (dragMoved > 4) hasSteered = true;
        // 1:1 responsive horizontal drag across screen width
        targetLaneX = clamp(targetLaneX + dx / (W * 0.42), -0.82, 0.82);
      }
    } else if (type === 'pointerup' || type === 'pointercancel') {
      if (dragging && (dragPid === null || pt.id === dragPid)) {
        // Quick tap left/right of the squad steers smoothly toward that lane!
        if (type === 'pointerup' && dragMoved < 10 && phase === 'run') {
          const geo = roadGeometry(1.0);
          const laneSpan = Math.max(60, geo.halfW - 22);
          const squadSx = W * 0.5 + squadLaneX * laneSpan;
          if (Math.abs(pt.x - squadSx) > 8) {
            const rawLane = clamp((pt.x - W * 0.5) / laneSpan, -0.82, 0.82);
            targetLaneX = pt.x < squadSx
              ? (rawLane < -0.25 ? rawLane : -0.48)
              : (rawLane > 0.25 ? rawLane : 0.48);
            hasSteered = true;
            audio.play('click', 0.35, 1.15);
          }
        }
        dragging = false;
        dragPid = null;
      }
    }
  }

  let bgCacheKey = '';
  let cachedSkyGrad = null;
  let cachedSunGrad = null;
  let cachedRiverGrad = null;
  let cachedRoadGrad = null;

  function drawJianghuBridge(ctx, w, h) {
    const safe = bridge.getSafeRect();
    const horizonY = safe.top + 86;
    const squadY = safe.bottom - 108;

    const key = `${w}|${h}|${horizonY}`;
    if (key !== bgCacheKey) {
      bgCacheKey = key;
      cachedSkyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 90);
      cachedSkyGrad.addColorStop(0, '#1a0e0a');
      cachedSkyGrad.addColorStop(0.55, '#592616');
      cachedSkyGrad.addColorStop(1, '#d98236');

      cachedSunGrad = ctx.createRadialGradient(w * 0.5, horizonY - 4, 8, w * 0.5, horizonY - 4, 84);
      cachedSunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
      cachedSunGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');

      cachedRiverGrad = ctx.createLinearGradient(0, horizonY, 0, h);
      cachedRiverGrad.addColorStop(0, '#1e1b38');
      cachedRiverGrad.addColorStop(1, '#0b0a18');

      cachedRoadGrad = ctx.createLinearGradient(0, horizonY, 0, h);
      cachedRoadGrad.addColorStop(0, '#3e271b');
      cachedRoadGrad.addColorStop(0.5, '#2b1b12');
      cachedRoadGrad.addColorStop(1, '#1c110b');
    }

    // Sunset Jianghu sky + misty ink mountains
    ctx.fillStyle = cachedSkyGrad;
    ctx.fillRect(0, 0, w, h);

    // Golden sun disc at horizon
    ctx.save();
    ctx.fillStyle = cachedSunGrad;
    ctx.beginPath();
    ctx.arc(w * 0.5, horizonY - 4, 84, 0, Math.PI * 2);
    ctx.fill();

    // River / abyss below bridge
    ctx.fillStyle = cachedRiverGrad;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // 2.5D Wooden & Stone Jianghu Bridge Deck
    const topGeo = roadGeometry(0);
    const botGeo = roadGeometry(1.22);

    ctx.fillStyle = cachedRoadGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - topGeo.halfW, horizonY);
    ctx.lineTo(w * 0.5 + topGeo.halfW, horizonY);
    ctx.lineTo(w * 0.5 + botGeo.halfW, botGeo.y);
    ctx.lineTo(w * 0.5 - botGeo.halfW, botGeo.y);
    ctx.closePath();
    ctx.fill();

    // Vermilion & Gold Bridge Guardrails
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - topGeo.halfW, horizonY);
    ctx.lineTo(w * 0.5 - botGeo.halfW, botGeo.y);
    ctx.moveTo(w * 0.5 + topGeo.halfW, horizonY);
    ctx.lineTo(w * 0.5 + botGeo.halfW, botGeo.y);
    ctx.stroke();

    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Scrolling bridge planks!
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.16)';
    ctx.lineWidth = 2;
    const scrollFrac = (worldZ * 2.4) % 1;
    for (let i = 0; i < 10; i++) {
      const rz = (i + 1 - scrollFrac) / 8.5;
      const g = roadGeometry(rz);
      if (g.y > h) continue;
      ctx.beginPath();
      ctx.moveTo(w * 0.5 - g.halfW + 3, g.y);
      ctx.lineTo(w * 0.5 + g.halfW - 3, g.y);
      ctx.stroke();
    }

    // Center dashed lane guide
    ctx.strokeStyle = 'rgba(255, 212, 59, 0.22)';
    ctx.setLineDash([10, 12]);
    ctx.beginPath();
    ctx.moveTo(w * 0.5, horizonY);
    ctx.lineTo(w * 0.5, squadY + 90);
    ctx.stroke();
    ctx.setLineDash([]);

    // Subtle forward perspective speed lines when squadCount >= 10!
    if (squadCount >= 10 && phase === 'run') {
      const spdAlpha = clamp(0.14 + (squadCount - 10) * 0.003, 0.14, 0.34);
      ctx.strokeStyle = `rgba(254, 240, 138, ${spdAlpha.toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (let s = 0; s < 8; s++) {
        const side = s % 2 === 0 ? -1 : 1;
        const laneNorm = 0.88 + (s >> 1) * 0.09;
        const p0 = ((worldZ * 1.9 + s * 0.23) % 0.86) + 0.08;
        const p1 = Math.min(1.18, p0 + 0.16);
        const g0 = roadGeometry(p0);
        const g1 = roadGeometry(p1);
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + side * g0.halfW * laneNorm, g0.y);
        ctx.lineTo(w * 0.5 + side * g1.halfW * laneNorm, g1.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawGateEntity(ctx, g, relZ) {
    const geo = roadGeometry(relZ);
    const cx = W * 0.5 + g.laneX * geo.halfW;
    const gw = Math.max(46, geo.halfW * g.halfSpan * 2.02);
    const gh = 98 * geo.scale;
    const gx = cx - gw * 0.5;
    const gy = geo.y - gh;

    ctx.save();
    if (relZ < 0.10) {
      ctx.globalAlpha = clamp((relZ - 0.02) / 0.08, 0, 1);
    }
    // Vermilion / Purple side pillars
    ctx.fillStyle = g.good ? '#0E7490' : '#7F1D1D';
    ctx.fillRect(gx, gy + 8 * geo.scale, 8 * geo.scale, gh - 8 * geo.scale);
    ctx.fillRect(gx + gw - 8 * geo.scale, gy + 8 * geo.scale, 8 * geo.scale, gh - 8 * geo.scale);

    // Translucent glowing energy gate shield (crisp two-tone solid + top-gloss fill, zero gradient alloc!)
    const sx = gx + 4 * geo.scale;
    const sy = gy + 10 * geo.scale;
    const sw = gw - 8 * geo.scale;
    const sh = gh - 12 * geo.scale;
    const sr = 10 * geo.scale;

    ctx.fillStyle = g.good ? 'rgba(14, 165, 196, 0.66)' : 'rgba(190, 24, 93, 0.66)';
    roundRectPath(ctx, sx, sy, sw, sh, sr);
    ctx.fill();

    // Lower warm/violet energy band
    ctx.fillStyle = g.good ? 'rgba(250, 204, 21, 0.24)' : 'rgba(126, 34, 206, 0.34)';
    roundRectPath(ctx, sx + 2 * geo.scale, sy + sh * 0.54, sw - 4 * geo.scale, sh * 0.44, sr * 0.8);
    ctx.fill();

    // Top-gloss highlight band
    ctx.fillStyle = g.good ? 'rgba(103, 232, 249, 0.36)' : 'rgba(252, 165, 165, 0.26)';
    roundRectPath(ctx, sx + 2 * geo.scale, sy + 2 * geo.scale, sw - 4 * geo.scale, sh * 0.42, sr * 0.8);
    ctx.fill();

    ctx.strokeStyle = g.good ? '#FEF08A' : '#FCA5A5';
    ctx.lineWidth = Math.max(1.5, 3 * geo.scale);
    roundRectPath(ctx, sx, sy, sw, sh, sr);
    ctx.stroke();

    // Upturned Jianghu roof bar
    ctx.fillStyle = g.good ? '#F59E0B' : '#991B1B';
    roundRectPath(ctx, gx - 4 * geo.scale, gy, gw + 8 * geo.scale, 15 * geo.scale, 7 * geo.scale);
    ctx.fill();

    // Moving gate chevron cue
    if (g.movingAmp > 0 && geo.scale > 0.48) {
      ctx.fillStyle = '#FEF08A';
      ctx.font = `900 ${Math.round(11 * geo.scale)}px "PingFang SC", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⇄ 移动门', cx, gy + 7.5 * geo.scale);
    }

    // Prop sprite / Icon + Bold Math Multiplier Text!
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const midY = gy + gh * 0.45;
    if (g.sprite) {
      drawSprite(ctx, assets.getProp(g.sprite), cx - gw * 0.22, midY, 38 * geo.scale, 38 * geo.scale);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${Math.max(13, Math.round(27 * geo.scale))}px "PingFang SC", system-ui, sans-serif`;
      ctx.fillText(g.label, cx + gw * 0.14, midY);
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${Math.max(13, Math.round(28 * geo.scale))}px "PingFang SC", system-ui, sans-serif`;
      ctx.fillText(`${g.icon}${g.label}`, cx, midY);
    }

    ctx.fillStyle = g.good ? '#FEF9C3' : '#FECACA';
    ctx.font = `800 ${Math.max(10, Math.round(14 * geo.scale))}px "PingFang SC", system-ui, sans-serif`;
    ctx.fillText(g.sub, cx, gy + gh * 0.80);
    ctx.restore();
  }

  function drawItemEntity(ctx, it, relZ) {
    const geo = roadGeometry(relZ);
    const ix = W * 0.5 + it.laneX * (geo.halfW - 22);
    const iy = geo.y;
    const s = geo.scale;

    ctx.save();
    if (relZ < 0.10) {
      ctx.globalAlpha = clamp((relZ - 0.02) / 0.08, 0, 1);
    }
    if (it.kind === 'eggy') {
      const hop = Math.abs(Math.sin(t * 10 + it.z * 3)) * 8 * s;
      drawSprite(ctx, assets.getEggy(it.eggyId, 'pose'), ix, iy - 16 * s - hop, 44 * s, 44 * s, { shadow: true });
      if (s > 0.55) {
        drawBadge(ctx, ix, iy - 42 * s - hop, '+1🥚', {
          bg: 'rgba(20,83,45,0.9)',
          color: '#8CE99A',
          border: '#22C55E',
          fontSize: Math.max(10, Math.round(11 * s)),
          h: Math.round(20 * s),
          padX: 5,
        });
      }
    } else if (it.kind === 'coin') {
      const bob = Math.sin(t * 8 + it.z) * 5 * s;
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(ix, iy - 16 * s + bob, 14 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 2 * s;
      ctx.stroke();
      ctx.fillStyle = '#713F12';
      ctx.font = `900 ${Math.max(10, Math.round(14 * s))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', ix, iy - 15 * s + bob);
    } else if (it.kind === 'barrel') {
      // Rolling wooden barrel hazard (-2)
      ctx.translate(ix, iy - 16 * s);
      ctx.rotate(t * 6);
      ctx.fillStyle = '#92400E';
      roundRectPath(ctx, -18 * s, -15 * s, 36 * s, 30 * s, 8 * s);
      ctx.fill();
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2.5 * s;
      ctx.stroke();
      ctx.rotate(-t * 6);
      if (s > 0.55) {
        ctx.fillStyle = '#FCA5A5';
        ctx.font = `900 ${Math.round(12 * s)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('-2', 0, -24 * s);
      }
    } else {
      // Bubbling purple poison puddle (-2)
      ctx.fillStyle = 'rgba(147, 51, 234, 0.72)';
      ctx.beginPath();
      ctx.ellipse(ix, iy - 4 * s, 26 * s, 10 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#E879F9';
      ctx.lineWidth = 2 * s;
      ctx.stroke();
      if (s > 0.55) {
        ctx.fillStyle = '#F5D0FE';
        ctx.font = `900 ${Math.round(12 * s)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('☠️-2', ix, iy - 20 * s);
      }
    }
    ctx.restore();
  }

  function drawBossEntity(ctx, b, relZ) {
    if (b.defeated) return;
    const isClashing = phase === 'clash' && activeBoss === b;
    const clampedZ = isClashing ? 0.90 : relZ;
    const geo = roadGeometry(clampedZ);
    const bx = W * 0.5 + (isClashing ? Math.sin(t * 54) * 8 : 0);
    const by = geo.y + (isClashing ? bossJoltY : 0);
    const s = geo.scale;
    const hInfo = hunterById(b.hunterId);

    ctx.save();
    if (!isClashing && relZ < 0.10) {
      ctx.globalAlpha = clamp((relZ - 0.02) / 0.08, 0, 1);
    }
    // Boss danger floor ring
    ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
    ctx.beginPath();
    ctx.ellipse(W * 0.5, geo.y - 4 * s, 66 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2.5 * s;
    ctx.stroke();

    const size = (b.isFinal ? 182 : 158) * s;
    const sq = isClashing ? bossSquash : 0;
    drawSprite(ctx, assets.getHunter(b.hunterId), bx, by - size * 0.44, size, size * 1.1, {
      rot: isClashing ? Math.sin(t * 46) * 0.11 : Math.sin(t * 5) * 0.05,
      scaleX: 1 + sq * 0.24,
      scaleY: 1 - sq * 0.19,
      shadow: true,
    });

    if (isClashing && bossFlash > 0.05) {
      ctx.save();
      ctx.globalAlpha = bossFlash * 0.55;
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(bx, by - size * 0.44, size * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (s > 0.42) {
      const enough = squadCount >= b.req;
      const tagTitle = b.isFinal ? '👹 终极Boss' : '👹 守关Boss';
      drawBadge(ctx, bx, by - size * 0.96, `${tagTitle} ${hInfo.short} · 需 ${b.req} 只蛋仔!`, {
        bg: enough ? 'rgba(20, 83, 45, 0.94)' : 'rgba(127, 29, 29, 0.94)',
        color: enough ? '#8CE99A' : '#FEF08A',
        border: enough ? '#22C55E' : '#EF4444',
        fontSize: Math.max(11, Math.round(14 * Math.min(1.05, s + 0.15))),
        h: Math.max(24, Math.round(30 * Math.min(1.05, s + 0.15))),
        padX: 10,
      });
    }
    ctx.restore();
  }

  function drawEggySquad(ctx) {
    if (squadCount <= 0) return;
    const geo = roadGeometry(1.0);
    const centerX = W * 0.5 + squadLaneX * (geo.halfW - 22);
    const centerY = geo.squadY;
    const visible = Math.min(16, squadCount);
    const spriteSize = visible >= 13 ? 40 : (visible >= 8 ? 43 : 46);
    const spreadScale = visible >= 13 ? 1.04 : 0.92;

    // Single shared soft ground shadow ellipse beneath the cluster instead of 16 individual shadows!
    const shadowRx = 18 + Math.sqrt(visible) * 12.2 * spreadScale;
    const shadowRy = 9 + Math.sqrt(visible) * 6.4 * spreadScale;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(centerX, centerY + 12, shadowRx, shadowRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    for (let i = 0; i < FORMATION_SLOTS.length; i++) {
      const sl = FORMATION_SLOTS[i];
      if (sl.idx >= visible) continue;

      let mx = centerX + sl.ox * spreadScale;
      let my = centerY + sl.oy * spreadScale;
      let hop = Math.abs(Math.sin(t * 14 + sl.phase)) * 7;
      let pose = 'walk';

      // During Boss Clash, mini Eggies lunge rapidly into a dogpile on the Boss!
      if (phase === 'clash') {
        const lunge = Math.abs(Math.sin(t * 18 + sl.phase));
        mx = mx + (W * 0.5 - mx) * (0.35 + lunge * 0.45);
        my = my - lunge * 46 - 14;
        pose = 'pose';
      } else if (phase === 'victory') {
        hop = Math.abs(Math.sin(t * 14 + sl.phase)) * 22;
        pose = 'pose';
      }

      drawSprite(ctx, assets.getEggy(sl.eggyId, pose), mx, my - hop, spriteSize, spriteSize, {
        rot: Math.sin(t * 13 + sl.phase) * 0.08,
        shadow: false,
      });
    }

    // Orbiting Salted Fish aura when player picked a Fish Gate!
    if (fishGates > 0) {
      const fAng = t * 8;
      drawSprite(
        ctx,
        assets.getProp('prop_fish'),
        centerX + Math.cos(fAng) * 44,
        centerY - 18 + Math.sin(fAng) * 20,
        36,
        36,
        { rot: fAng },
      );
    }

    // Live floating Squad Count Badge right above the crowd!
    const popScale = 1 + badgePop * 0.28;
    const clusterRadiusY = Math.sqrt(visible) * 6.8;
    ctx.save();
    ctx.translate(centerX, centerY - clusterRadiusY - 34);
    ctx.scale(popScale, popScale);
    drawBadge(ctx, 0, 0, `🥚 ×${squadCount} 蛋仔团`, {
      bg: 'rgba(15, 23, 42, 0.92)',
      color: '#FFD43B',
      border: '#FFD43B',
      fontSize: 15,
      h: 30,
      padX: 11,
    });
    ctx.restore();

    // First-Glance Animated Horizontal Slider Track & Gliding Finger right below the Eggy squad before first steer!
    if (phase === 'run' && !hasSteered) {
      const safe = bridge.getSafeRect();
      const trackY = Math.min(safe.bottom - 52, centerY + 38);
      const trackHalfW = Math.min(114, W * 0.30);
      const glideX = W * 0.5 + Math.sin(t * 3.8) * (trackHalfW - 14);

      ctx.save();
      // Glowing horizontal slider track pill
      ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
      roundRectPath(ctx, W * 0.5 - trackHalfW, trackY - 7, trackHalfW * 2, 14, 7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 212, 59, 0.60)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Gliding golden thumb ring + 👆
      ctx.fillStyle = 'rgba(255, 212, 59, 0.32)';
      ctx.beginPath();
      ctx.arc(glideX, trackY, 17 + Math.sin(t * 9) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.font = '700 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('👆', glideX, trackY + 4);

      drawBadge(ctx, W * 0.5, Math.min(safe.bottom - 20, trackY + 30), '◀ 👆 左右滑动冲倍增门 ▶', {
        bg: 'rgba(15, 23, 42, 0.90)',
        color: '#FEF08A',
        border: 'rgba(255, 212, 59, 0.65)',
        fontSize: 13,
        h: 27,
        padX: 12,
      });
      ctx.restore();
    }
  }

  function drawHud(ctx, w) {
    const safe = bridge.getSafeRect();
    const y = safe.top + 24;

    drawBadge(ctx, safe.left + 46, y, `第${currentWave}/8关`, {
      bg: 'rgba(28,18,13,0.88)',
      color: '#FFD43B',
      border: '#FFD43B',
      fontSize: 14,
      h: 32,
      padX: 11,
    });

    const nextReq = currentWave <= 4 ? '小丑需18蛋' : '终极Boss需65蛋';
    drawBadge(ctx, w * 0.5, y, `${nextReq} · ${score}分`, {
      bg: 'rgba(28,18,13,0.88)',
      color: '#FFFFFF',
      border: 'rgba(255,212,59,0.35)',
      fontSize: 13,
      h: 32,
      padX: 11,
    });

    soundRect = drawSoundButton(ctx, safe.right - 26, y, audio.muted);
  }

  function draw(ctx, w, h) {
    ctx.save();
    juice.applyShake(ctx, w, h);
    drawJianghuBridge(ctx, w, h);

    // Collect visible world objects into pre-allocated pool & strictly cull relZ < 0.02 || relZ > 1.18 (zero floating horizon sprites!)
    let drawCount = 0;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.taken) continue;
      const relZ = 1 - (it.z - worldZ) / VIEW_DIST;
      if (relZ >= 0.02 && relZ <= 1.18) {
        drawCount = pushDrawSlot(drawCount, 1, it, relZ, relZ);
      }
    }

    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g.triggered) continue;
      const relZ = 1 - (g.z - worldZ) / VIEW_DIST;
      if (relZ >= 0.02 && relZ <= 1.18) {
        drawCount = pushDrawSlot(drawCount, 2, g, relZ, relZ);
      }
    }

    for (let i = 0; i < bosses.length; i++) {
      const b = bosses[i];
      if (b.defeated) continue;
      const relZ = 1 - (b.z - worldZ) / VIEW_DIST;
      if ((phase === 'clash' && activeBoss === b) || (relZ >= 0.02 && relZ <= 1.18)) {
        drawCount = pushDrawSlot(drawCount, 3, b, relZ, Math.min(0.95, relZ));
      }
    }

    for (let i = 0; i < drawCount; i++) {
      const d = DRAW_ORDER[i];
      if (d.type === 1) drawItemEntity(ctx, d.ref, d.relZ);
      else if (d.type === 2) drawGateEntity(ctx, d.ref, d.relZ);
      else drawBossEntity(ctx, d.ref, d.relZ);
    }

    drawEggySquad(ctx);

    // Scattered flying Eggies & sky-blasted Boss!
    for (const fe of flyingEggies) {
      drawSprite(ctx, assets.getEggy(fe.eggyId, 'sit'), fe.x, fe.y, 38, 38, {
        rot: fe.rot,
        alpha: Math.max(0, fe.life / 0.9),
      });
    }
    if (bossFly) {
      drawSprite(ctx, assets.getHunter(bossFly.hunterId), bossFly.x, bossFly.y, 148, 162, {
        rot: bossFly.rot,
      });
    }

    juice.draw(ctx);
    ctx.restore();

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
    dragging = false;
    dragPid = null;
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
