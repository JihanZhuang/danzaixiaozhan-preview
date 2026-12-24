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

// Map all 12 Hunters into 4 crisp visual archetype families with signature orbiting gimmicks
const HUNTER_META = {
  heather:  { family: 'medical', propIcon: '💉', gimmick: '巨型针筒', fx: 'heal' },
  peggy:    { family: 'medical', propIcon: '🕯️', gimmick: '暗黑毒烛', fx: 'heal' },
  liwen:    { family: 'medical', propIcon: '☠️', gimmick: '诡谲毒雾', fx: 'heal' },
  belinda:  { family: 'arcane',  propIcon: '🖼️', gimmick: '浮空画框', fx: 'magic' },
  stella:   { family: 'arcane',  propIcon: '🎭', gimmick: '幻影假面', fx: 'magic' },
  dorothy:  { family: 'arcane',  propIcon: '🌹', gimmick: '暗红幻境', fx: 'magic' },
  clown:    { family: 'heavy',   propIcon: '🪚', gimmick: '旋转电锯', fx: 'boom' },
  eileen:   { family: 'heavy',   propIcon: '⚡', gimmick: '高压警鞭', fx: 'boom' },
  shenzhao: { family: 'heavy',   propIcon: '🔥', gimmick: '烈焰重锤', fx: 'boom' },
  catgirl:  { family: 'wild',    propIcon: '🐈‍⬛', gimmick: '影爪黑猫', fx: 'chase' },
  elephant: { family: 'wild',    propIcon: '🎪', gimmick: '马戏巨球', fx: 'chase' },
  raymond:  { family: 'wild',    propIcon: '🌀', gimmick: '发光长袖', fx: 'chase' },
};

// Map all 24 official Chibi Survivors cleanly across the 4 families (6 each)
const FAMILY_SURVIVORS = {
  medical: ['doctor', 'scientist', 'alchemist', 'butler', 'noble', 'yila'],
  arcane:  ['medium', 'magician', 'lanci', 'singer', 'dancer', 'coachman'],
  heavy:   ['bomber', 'boxer', 'hunter_s', 'soldier', 'miner', 'binus'],
  wild:    ['tamer', 'waterghost', 'captain', 'newsboy', 'gambler', 'beggar'],
};

const FAMILY_STYLE = {
  medical: { color: '#10B981', name: '解毒救治' },
  arcane:  { color: '#A855F7', name: '灵异破幻' },
  heavy:   { color: '#F59E0B', name: '硬核爆破' },
  wild:    { color: '#38BDF8', name: '驯兽控场' },
};

const TRAPPED_EGGIES = ['yellow', 'pink', 'blue', 'red'];

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function survivorById(id) {
  return SURVIVORS.find((s) => s.id === id) || SURVIVORS[0];
}

function hunterById(id) {
  return HUNTERS.find((h) => h.id === id) || HUNTERS[0];
}

export function createDetail(progress, bridge) {
  const audio = progress._audio || (progress._audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  const juice = createJuice();

  // Preload all 12 Hunters, all 24 Survivors, and Eggy rescue poses
  const preloadSpecs = [
    ...HUNTERS.map((h) => ['hunters', h.id]),
    ...SURVIVORS.map((s) => ['survivors', s.id]),
    ['eggies', 'yellow_look'], ['eggies', 'yellow_pose'], ['eggies', 'yellow_sit'],
    ['eggies', 'pink_look'], ['eggies', 'pink_pose'], ['eggies', 'pink_sit'],
    ['eggies', 'blue_look'], ['eggies', 'blue_pose'],
    ['eggies', 'red_std'], ['eggies', 'red_cheer'],
  ];
  assets.preload(preloadSpecs);

  let W = 390;
  let H = 844;
  let t = 0;

  let rounds = [];
  let roundIdx = 0;
  const TOTAL_ROUNDS = 4;
  const PICK_DURATION = 5.5;
  const DUEL_DURATION = 1.65;

  let phase = 'pick'; // 'pick' | 'duel' | 'result'
  let phaseTimer = 0;
  let timeLeft = PICK_DURATION;

  let score = 0;
  let rescuedCount = 0;
  let selectedIdx = -1;
  let selectedSurv = null;
  let duelWon = false;
  let clashTriggered = false;
  let freezeTimer = 0;
  let lastWinSurvId = 'bomber';
  let lastHunterId = 'heather';

  // Layout hitboxes
  let soundRect = null;
  let badgeCircles = []; // { cx, cy, r, rect }
  let resultBtnRect = null;

  function buildRun() {
    const pickedHunters = shuffle(HUNTERS).slice(0, TOTAL_ROUNDS);
    const usedSurvivors = new Set();

    rounds = pickedHunters.map((h, i) => {
      const meta = HUNTER_META[h.id];
      const family = meta.family;
      const samePool = shuffle(FAMILY_SURVIVORS[family]);
      const winId = samePool.find((id) => !usedSurvivors.has(id)) || samePool[0];
      usedSurvivors.add(winId);

      // Build 3 crisp cue icons from this family ALWAYS including winId's icon
      const extraCueIds = samePool.filter((id) => id !== winId).slice(0, 2);
      const cueIcons = shuffle([winId, ...extraCueIds]).map((id) => survivorById(id).icon);

      // Pick 2 wrong distractors from other families
      const otherFamilies = Object.keys(FAMILY_SURVIVORS).filter((f) => f !== family);
      const otherPool = shuffle(otherFamilies.flatMap((f) => FAMILY_SURVIVORS[f]));
      const wrong1 = otherPool.find((id) => !usedSurvivors.has(id)) || otherPool[0];
      usedSurvivors.add(wrong1);
      const wrong2 = otherPool.find((id) => !usedSurvivors.has(id) && id !== wrong1) || otherPool[1];
      usedSurvivors.add(wrong2);

      const options = shuffle([
        { id: winId, isCounter: true },
        { id: wrong1, isCounter: false },
        { id: wrong2, isCounter: false },
      ]).map((o) => ({ ...o, info: survivorById(o.id) }));

      return {
        hunter: h,
        meta,
        family,
        eggyId: TRAPPED_EGGIES[i % TRAPPED_EGGIES.length],
        cueIcons,
        options,
      };
    });

    roundIdx = 0;
    score = 0;
    rescuedCount = 0;
    selectedIdx = -1;
    selectedSurv = null;
    duelWon = false;
    clashTriggered = false;
    freezeTimer = 0;
    lastWinSurvId = 'bomber';
    lastHunterId = rounds[0].hunter.id;
    juice.clear();
    startRound();
  }

  function startRound() {
    phase = 'pick';
    phaseTimer = 0;
    timeLeft = roundIdx === 0 ? PICK_DURATION + 1.5 : PICK_DURATION;
    selectedIdx = -1;
    selectedSurv = null;
    duelWon = false;
    clashTriggered = false;
    lastHunterId = rounds[roundIdx].hunter.id;
    audio.play('alarm', 0.45, 1.0 + roundIdx * 0.05);
  }

  function launchSurvivor(idx) {
    if (phase !== 'pick') return;
    const rd = rounds[roundIdx];
    const opt = idx >= 0 ? rd.options[idx] : null;
    selectedIdx = idx;
    selectedSurv = opt;
    duelWon = !!(opt && opt.isCounter);
    phase = 'duel';
    phaseTimer = 0;
    clashTriggered = false;
    audio.play('jump', 0.75, 1.15);

    if (duelWon) {
      rescuedCount++;
      lastWinSurvId = opt.id;
      const pts = 260 + Math.round(timeLeft * 35);
      score += pts;
    }
  }

  function computeEnding() {
    if (rescuedCount === TOTAL_ROUNDS) {
      return {
        title: '神级救场小队',
        badge: '🏆 4/4 全员完美克制救出',
        subtitle: '24只逃生者听你调遣 · 追捕者集体破防!',
        img: assets.getSurvivor(lastWinSurvId),
        accent: '#FFD43B',
      };
    }
    if (rescuedCount >= 3) {
      return {
        title: '惊魂夜金牌指挥',
        badge: `✨ 成功救出 ${rescuedCount}/4 只蛋仔`,
        subtitle: '克制搭配超丝滑 · 差一步大满贯!',
        img: assets.getEggy('red', 'pose'),
        accent: '#4CC9F0',
      };
    }
    if (rescuedCount >= 1) {
      return {
        title: '反向带飞',
        badge: `🤣 救出 ${rescuedCount}/4 · 队友先飞了`,
        subtitle: '派错逃生者现场爆笑翻车!',
        img: assets.getEggy('pink', 'sit'),
        accent: '#FF7EB6',
      };
    }
    return {
      title: '全员变玩偶',
      badge: '🧸 0/4 救场失败 · 集体打包',
      subtitle: '记得看追捕者头上的克星图标哦!',
      img: assets.getHunter(lastHunterId),
      accent: '#FF595E',
    };
  }

  function layout(w, h) {
    W = w;
    H = h;
    const safe = bridge.getSafeRect();
    const gap = safe.width >= 340 ? 14 : 8;
    const diameter = Math.max(92, Math.min(112, Math.floor((safe.width - gap * 2) / 3)));
    const r = diameter / 2;
    const totalW = diameter * 3 + gap * 2;
    const startX = (w - totalW) / 2 + r;
    const cy = safe.bottom - r - 42;

    badgeCircles = [0, 1, 2].map((i) => {
      const cx = startX + i * (diameter + gap);
      return {
        cx,
        cy,
        r,
        rect: { x: cx - r - 4, y: cy - r - 4, w: diameter + 8, h: diameter + 38 },
      };
    });
  }

  function update(dt) {
    t += dt;
    juice.update(dt);

    if (freezeTimer > 0) {
      freezeTimer -= dt;
      return;
    }

    if (phase === 'pick') {
      phaseTimer += dt;
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        launchSurvivor(-1);
      }
    } else if (phase === 'duel') {
      phaseTimer += dt;
      const p = Math.min(1, phaseTimer / DUEL_DURATION);
      const rd = rounds[roundIdx];

      if (!clashTriggered && p >= 0.34) {
        clashTriggered = true;
        const hx = W * 0.60;
        const hy = H * 0.36;
        if (duelWon) {
          const fx = rd.meta.fx;
          freezeTimer = 0.07;
          juice.addShake(20);
          if (fx === 'boom') {
            audio.play('slam', 0.82, 1.0);
            audio.play('firework', 0.85, 1.0);
            audio.play('giggle', 0.55, 1.08);
            juice.burst(hx, hy, 34, ['#F59E0B', '#EF4444', '#FFD43B', '#FFFFFF'], 380, 9);
            juice.ring(hx, hy, 145, '#F59E0B');
            juice.floatText(W * 0.5, hy - 55, '💥 爆破救场!', '#FFD43B', 30);
          } else if (fx === 'heal') {
            audio.play('combo', 0.85, 1.15);
            audio.play('giggle', 0.65, 1.1);
            juice.burst(hx, hy, 30, ['#10B981', '#34D399', '#FEF08A', '#FFFFFF'], 320, 8);
            juice.ring(hx, hy, 140, '#10B981');
            juice.floatText(W * 0.5, hy - 55, '💉 毒雾净化!', '#34D399', 30);
          } else if (fx === 'magic') {
            audio.play('combo', 0.85, 1.25);
            audio.play('firework', 0.65, 1.2);
            audio.play('giggle', 0.55, 1.15);
            juice.burst(hx, hy, 32, ['#A855F7', '#F472B6', '#FFD43B', '#FFFFFF'], 340, 8);
            juice.ring(hx, hy, 145, '#C084FC');
            juice.floatText(W * 0.5, hy - 55, '🎩 魔术变没啦!', '#E879F9', 30);
          } else {
            audio.play('boing', 0.85, 1.15);
            audio.play('combo', 0.8, 1.1);
            audio.play('giggle', 0.55, 1.06);
            juice.burst(hx, hy, 30, ['#38BDF8', '#FFD43B', '#FFFFFF', '#FB7185'], 340, 8);
            juice.ring(hx, hy, 140, '#38BDF8');
            juice.floatText(W * 0.5, hy - 55, '🦁 追着赶跑!', '#38BDF8', 30);
          }
        } else {
          // Slapstick bounce-off fail!
          freezeTimer = 0.06;
          audio.play('slam', 0.72, 0.82);
          audio.play('boing', 0.82, 0.72);
          audio.play('fail', 0.78, 0.95);
          juice.addShake(18);
          juice.burst(hx, hy, 22, ['#FF595E', '#FCA5A5', '#FFFFFF'], 300, 7);
          juice.ring(hx, hy, 110, '#FF595E');
          juice.floatText(W * 0.5, hy - 50, selectedSurv ? '克制失败! 弹飞!' : '超时没救到!', '#FF595E', 28);
        }
      }

      if (phaseTimer >= DUEL_DURATION) {
        if (roundIdx >= TOTAL_ROUNDS - 1) {
          phase = 'result';
          phaseTimer = 0;
          if (rescuedCount >= 3) {
            audio.play('win', 0.85);
            audio.play('firework', 0.75);
            juice.burst(W * 0.5, H * 0.3, 38, ['#FFD43B', '#FF7EB6', '#4CC9F0', '#8CE99A'], 350, 8);
          } else {
            audio.play('fail', 0.8, 0.95);
          }
        } else {
          roundIdx++;
          startRound();
        }
      }
    }
  }

  function pointer(type, pt) {
    if (type !== 'pointerdown') return;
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
    if (phase === 'pick') {
      for (let i = 0; i < badgeCircles.length; i++) {
        if (hitRect(pt, badgeCircles[i].rect)) {
          launchSurvivor(i);
          return;
        }
      }
    }
  }

  function drawArena(ctx, w, h, rd) {
    const famStyle = FAMILY_STYLE[rd.family];
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0f0a21');
    grad.addColorStop(0.48, '#221342');
    grad.addColorStop(1, '#100b1e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Comic-book rotating radial spotlight rays in top arena
    ctx.save();
    ctx.translate(w * 0.5, h * 0.35);
    ctx.rotate(t * 0.18);
    for (let i = 0; i < 10; i++) {
      ctx.rotate((Math.PI * 2) / 10);
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-22, -h * 0.55);
      ctx.lineTo(22, -h * 0.55);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Spotlight stage floor ellipse
    ctx.save();
    const stageY = h * 0.49;
    const floorGrad = ctx.createRadialGradient(w * 0.5, stageY, 20, w * 0.5, stageY, w * 0.48);
    floorGrad.addColorStop(0, `${famStyle.color}44`);
    floorGrad.addColorStop(1, 'rgba(15,23,42,0)');
    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, stageY, w * 0.46, 48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawTopStage(ctx, w, h, rd) {
    const safe = bridge.getSafeRect();
    const stageY = h * 0.38;
    const p = phase === 'duel' ? Math.min(1, phaseTimer / DUEL_DURATION) : 0;
    const hitP = Math.max(0, (p - 0.34) / 0.66);

    // --- 1. Trapped Eggy in floating purple danger bubble (left side) ---
    let eggyX = w * 0.23;
    let eggyY = stageY - 12 + Math.sin(t * 3.8) * 10;
    let eggyPose = 'look';
    let showBubble = true;
    if (phase === 'duel' && duelWon && hitP > 0) {
      showBubble = false;
      eggyPose = 'pose';
      eggyY = stageY + 14 - Math.abs(Math.sin(hitP * Math.PI * 3)) * 34;
    }

    drawSprite(ctx, assets.getEggy(rd.eggyId, eggyPose), eggyX, eggyY, 108, 108, {
      rot: showBubble ? Math.sin(t * 5) * 0.14 : 0,
      shadow: !showBubble,
    });

    if (showBubble) {
      ctx.save();
      const bGrad = ctx.createRadialGradient(eggyX - 18, eggyY - 18, 10, eggyX, eggyY, 64);
      bGrad.addColorStop(0, 'rgba(255,255,255,0.34)');
      bGrad.addColorStop(0.7, 'rgba(168,85,247,0.22)');
      bGrad.addColorStop(1, 'rgba(244,63,94,0.52)');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.arc(eggyX, eggyY, 62 + Math.sin(t * 6) * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Tiny SOS bubble icon
      ctx.fillStyle = '#FEF08A';
      ctx.font = '900 15px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('救命!', eggyX, eggyY - 72);
      ctx.restore();
    }

    // --- 2. Big Animated Hunter (right-center) ---
    let hunterX = w * 0.66;
    let hunterY = stageY + Math.sin(t * 3.2) * 8;
    let hunterRot = Math.sin(t * 2.8) * 0.05;
    let hunterScale = 1;
    let hunterAlpha = 1;

    if (phase === 'duel' && hitP > 0) {
      if (duelWon) {
        if (rd.meta.fx === 'boom') {
          hunterX = w * 0.66 + hitP * w * 0.8;
          hunterY = stageY - hitP * 280;
          hunterRot = hitP * 16;
          hunterScale = Math.max(0.2, 1 - hitP * 0.7);
        } else if (rd.meta.fx === 'heal') {
          hunterScale = Math.max(0.25, 1 - hitP * 0.75);
          hunterRot = Math.sin(hitP * 26) * 0.35;
          hunterAlpha = Math.max(0.15, 1 - hitP * 0.85);
        } else if (rd.meta.fx === 'magic') {
          hunterRot = hitP * 18;
          hunterScale = Math.max(0.05, 1 - hitP * 0.95);
          hunterAlpha = Math.max(0, 1 - hitP);
        } else {
          // Comical chase-out
          hunterX = w * 0.66 + hitP * w * 0.95;
          hunterY = stageY - Math.abs(Math.sin(hitP * Math.PI * 6)) * 24;
          hunterRot = 0.2;
        }
      } else {
        // Hunter laughs victoriously!
        hunterScale = 1.08 + Math.sin(hitP * Math.PI * 4) * 0.08;
      }
    }

    drawSprite(ctx, assets.getHunter(rd.hunter.id), hunterX, hunterY, 215, 235, {
      rot: hunterRot,
      scaleX: hunterScale,
      scaleY: hunterScale,
      alpha: hunterAlpha,
      shadow: true,
    });

    // Orbiting Hunter Gimmick Icon (syringe / frame / saw / cat / etc.)
    if (phase === 'pick' || !duelWon) {
      const gx = hunterX + Math.cos(t * 3.6) * 76;
      const gy = hunterY - 46 + Math.sin(t * 3.6) * 26;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(Math.sin(t * 7) * 0.35);
      ctx.font = '900 40px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(rd.meta.propIcon, 0, 0);
      ctx.restore();
    }

    // Visual Matchup Cue Pill (clear tactical hint without spoiling the exact button emoji!)
    const famStyle = FAMILY_STYLE[rd.family];
    const cueY = Math.max(safe.top + 78, stageY - 126);
    drawBadge(ctx, w * 0.5, cueY, `${rd.hunter.short} · ${rd.meta.propIcon}${rd.meta.gimmick} · 需【${famStyle.name}】`, {
      bg: 'rgba(15,23,42,0.88)',
      color: '#FFFFFF',
      border: famStyle.color,
      fontSize: 15,
      h: 36,
      padX: 14,
    });

    // --- 3. Launching Chibi Survivor Clash Animation ---
    if (phase === 'duel' && selectedSurv && selectedIdx >= 0) {
      const startCircle = badgeCircles[selectedIdx];
      const sx0 = startCircle.cx;
      const sy0 = startCircle.cy;
      const targetX = w * 0.60;
      const targetY = stageY + 6;
      let sx = targetX;
      let sy = targetY;
      let sRot = 0;
      let sScale = 1.2;

      if (p < 0.34) {
        const fp = p / 0.34;
        sx = sx0 + (targetX - sx0) * fp;
        sy = sy0 + (targetY - sy0) * fp - Math.sin(fp * Math.PI) * 90;
        sRot = fp * 12;
        sScale = 0.9 + fp * 0.45;
      } else if (duelWon) {
        if (rd.meta.fx === 'chase') {
          sx = targetX + hitP * w * 0.85 - 50;
          sy = stageY - Math.abs(Math.sin(hitP * Math.PI * 5)) * 22;
        } else {
          sx = w * 0.44;
          sy = stageY + 12 - Math.abs(Math.sin(hitP * Math.PI * 2)) * 24;
          sScale = 1.25;
        }
        // Healing beam visual
        if (rd.meta.fx === 'heal') {
          ctx.save();
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
          ctx.lineWidth = 18 * (1 - hitP * 0.6);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sx + 20, sy);
          ctx.lineTo(hunterX, hunterY);
          ctx.stroke();
          ctx.restore();
        }
        // Magic ring burst
        if (rd.meta.fx === 'magic') {
          ctx.save();
          ctx.strokeStyle = '#E879F9';
          ctx.lineWidth = 5;
          ctx.setLineDash([12, 8]);
          ctx.beginPath();
          ctx.arc(hunterX, hunterY, 45 + hitP * 60, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      } else {
        // Bounced comically backward!
        sx = targetX - hitP * w * 0.65;
        sy = targetY + hitP * 170 - Math.sin(hitP * Math.PI) * 140;
        sRot = -hitP * 14;
      }

      drawSprite(ctx, assets.getSurvivor(selectedSurv.id), sx, sy, 112, 112, {
        rot: sRot,
        scaleX: sScale,
        scaleY: sScale,
        shadow: true,
      });
    }
  }

  function drawSurvivorBadges(ctx, w, h, rd) {
    if (phase === 'result') return;
    const topY = badgeCircles[0].cy - badgeCircles[0].r;

    // Timer bar & ultra-short prompt above circular badges
    const barW = Math.min(w - 40, 332);
    const barX = (w - barW) / 2;
    const barY = topY - 38;
    const ratio = phase === 'pick' ? Math.max(0, Math.min(1, timeLeft / (roundIdx === 0 ? PICK_DURATION + 1.5 : PICK_DURATION))) : 0;

    drawBadge(ctx, w / 2, barY - 22, phase === 'pick' ? `👇 派谁克制?  ${timeLeft.toFixed(1)}s` : (duelWon ? '✨ 克制成功!' : '💥 翻车啦!'), {
      bg: 'rgba(15,23,42,0.86)',
      color: phase === 'pick' && timeLeft < 1.8 ? '#FF595E' : '#FFD43B',
      border: phase === 'pick' && timeLeft < 1.8 ? '#FF595E' : 'rgba(255,212,59,0.55)',
      fontSize: 16,
      h: 32,
    });

    ctx.save();
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    roundRectPath(ctx, barX, barY, barW, 14, 7);
    ctx.fill();
    if (ratio > 0.01) {
      ctx.fillStyle = ratio > 0.4 ? '#22C55E' : (ratio > 0.2 ? '#FACC15' : '#EF4444');
      roundRectPath(ctx, barX + 2, barY + 2, (barW - 4) * ratio, 10, 5);
      ctx.fill();
    }
    ctx.restore();

    // 3 Huge Circular Chibi Survivor Badges
    rd.options.forEach((opt, i) => {
      const c = badgeCircles[i];
      const isSelected = selectedIdx === i;
      const isInteractive = phase === 'pick';
      const bob = isInteractive ? Math.sin(t * 6 + i * 1.6) * 3 : 0;

      ctx.save();
      ctx.globalAlpha = isInteractive || isSelected ? 1 : 0.35;

      // Drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.arc(c.cx, c.cy + 6 + bob, c.r, 0, Math.PI * 2);
      ctx.fill();

      // Glowing circular medallion
      const bg = ctx.createRadialGradient(c.cx, c.cy - c.r * 0.3 + bob, 8, c.cx, c.cy + bob, c.r);
      if (isSelected) {
        bg.addColorStop(0, duelWon ? '#FEF08A' : '#FCA5A5');
        bg.addColorStop(1, duelWon ? '#F59E0B' : '#DC2626');
      } else {
        bg.addColorStop(0, '#3B2869');
        bg.addColorStop(1, '#1A1335');
      }
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(c.cx, c.cy + bob, c.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isSelected ? '#FFFFFF' : '#FFD43B';
      ctx.lineWidth = isSelected ? 4.5 : 3;
      ctx.stroke();

      // Official Chibi Survivor Sprite clipped inside medallion
      ctx.save();
      ctx.beginPath();
      ctx.arc(c.cx, c.cy + bob, c.r - 4, 0, Math.PI * 2);
      ctx.clip();
      drawSprite(ctx, assets.getSurvivor(opt.id), c.cx, c.cy + 4 + bob, c.r * 1.85, c.r * 1.85);
      ctx.restore();

      // Crisp role icon pill pinned neatly at bottom of circle
      drawBadge(ctx, c.cx, c.cy + c.r + 12 + bob * 0.4, `${opt.info.icon}${opt.info.name}`, {
        bg: 'rgba(15,23,42,0.92)',
        color: '#FFFFFF',
        border: isSelected ? '#FFD43B' : 'rgba(255,255,255,0.35)',
        fontSize: 15,
        h: 30,
        padX: 10,
      });
      ctx.restore();
    });
  }

  function drawHud(ctx, w) {
    const safe = bridge.getSafeRect();
    const y = safe.top + 24;

    drawBadge(ctx, safe.left + 44, y, `第${roundIdx + 1}/4波`, {
      bg: 'rgba(15,23,42,0.8)',
      color: '#FFD43B',
      border: 'rgba(255,212,59,0.5)',
      fontSize: 15,
      h: 32,
      padX: 12,
    });

    drawBadge(ctx, w * 0.5, y, `救出 ${rescuedCount}/${TOTAL_ROUNDS}  ·  ${score}分`, {
      bg: 'rgba(15,23,42,0.8)',
      color: '#FFFFFF',
      border: 'rgba(255,255,255,0.22)',
      fontSize: 15,
      h: 32,
      padX: 14,
    });

    soundRect = drawSoundButton(ctx, safe.right - 26, y, audio.muted);
  }

  function draw(ctx, w, h) {
    const rd = rounds[roundIdx] || rounds[0];
    ctx.save();
    juice.applyShake(ctx);
    drawArena(ctx, w, h, rd);
    drawTopStage(ctx, w, h, rd);
    juice.draw(ctx);
    ctx.restore();

    drawSurvivorBadges(ctx, w, h, rd);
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

  function cancel() {}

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
