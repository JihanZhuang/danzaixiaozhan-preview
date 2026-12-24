import { createAssetBank } from '../../../shared/assets.js';
import { createAudio } from '../../../shared/audio.js';
import {
  createJuice,
  drawBadge,
  drawResultCard,
  drawSoundButton,
  drawSprite,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';

const GAME_DURATION = 35;

const RELATIVE_LINES = [
  { q: '考几分?', counter: '蛋事别管!' },
  { q: '有对象?', counter: '明年一定!' },
  { q: '妈帮存!', counter: '压岁归蛋!' },
  { q: '工资呢?', counter: '赚亿点点!' },
  { q: '胖了点?', counter: '这叫福气!' },
  { q: '表演个?', counter: '咸鱼翻身!' },
  { q: '买房没?', counter: '蛋岛豪宅!' },
  { q: '几岁啦?', counter: '永远十八!' },
];

const BOSS_LINES = [
  { q: '终极催婚!', counter: '本蛋独美!' },
  { q: '年终奖呢!', counter: '暴富自由!' },
  { q: '啥时候生!', counter: '先宠自己!' },
];

const TITLES = [
  { min: 8500, badge: '🏆 双持咸鱼嘴替战神' },
  { min: 5200, badge: '🐟 咸鱼反杀王' },
  { min: 2600, badge: '🧧 压岁钱守护神' },
  { min: 0, badge: '🐣 礼貌微笑蛋' },
];

function drawStarburst(ctx, cx, cy, rOuter, rInner, points, fill, stroke) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = (Math.PI * i) / points;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
}

export function createDetail(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());
  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'pink_pose'],
    ['eggies', 'green_sleep'],
    ['eggies', 'red_cheer'],
    ['props', 'prop_fish'],
  ]);

  const juice = createJuice();

  let width = 390;
  let height = 844;
  let time = 0;

  let phase = 'play'; // 'play' | 'over'
  let timeLeft = GAME_DURATION;
  let money = 0;
  let combo = 0;
  let maxCombo = 0;
  let slappedCount = 0;
  let bossesDefeated = 0;

  let soundRect = null;
  let resultBtns = { btnRect: null, extraRect: null };
  let holes = [];

  let spawnTimer = 0.18;
  let bossTimer = 6.2; // Spawns ~every 9-10s (first at ~6.2s so 3 bosses appear in 35s!)
  let bossLineIdx = 0;
  let fishSwats = []; // { x, y, life, maxLife, impactText, twin }
  let flyingSigns = []; // { x, y, vx, vy, rot, vrot, q, life, isBoss }
  let heroState = { action: 'idle', timer: 0, dir: 1, reaction: '咸鱼就绪!' };

  function getComboMultiplier() {
    if (combo >= 10) return 2.5;
    if (combo >= 5) return 1.5;
    return 1.0;
  }

  function buildGrid() {
    const safe = bridge.getSafeRect();
    const topHudH = 112;
    const bottomHeroH = 114;
    const availH = Math.max(264, safe.height - topHudH - bottomHeroH);
    const availW = Math.min(safe.width - 12, 376);
    const cellW = Math.floor(availW / 3);
    const cellH = Math.min(118, Math.floor(availH / 3));
    const gridW = cellW * 3;
    const gridH = cellH * 3;
    const startX = (width - gridW) / 2;
    const startY = safe.top + topHudH + (availH - gridH) * 0.42;

    const prevHoles = holes;
    holes = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const idx = r * 3 + c;
        const prev = prevHoles[idx];
        const cx = startX + c * cellW + cellW / 2;
        const cy = startY + r * cellH + cellH * 0.66;
        holes.push({
          idx,
          cx,
          cy,
          cellW,
          cellH,
          hitBox: {
            x: startX + c * cellW + 4,
            y: startY + r * cellH + 4,
            w: cellW - 8,
            h: cellH - 8,
          },
          actor: prev ? prev.actor : null,
        });
      }
    }
  }

  function hasActiveBoss() {
    return holes.some((h) => h.actor && h.actor.kind === 'boss_relative');
  }

  function spawnBossRelative() {
    if (hasActiveBoss()) return false;
    const empty = holes.filter((h) => !h.actor);
    if (empty.length === 0) return false;

    // Prefer center/mid holes (4, then cross 1/3/5/7)
    const preferredOrder = [4, 1, 3, 5, 7, 0, 2, 6, 8];
    let targetHole = null;
    for (const idx of preferredOrder) {
      const candidate = empty.find((h) => h.idx === idx);
      if (candidate) {
        targetHole = candidate;
        break;
      }
    }
    if (!targetHole) targetHole = empty[0];

    const qa = BOSS_LINES[bossLineIdx % BOSS_LINES.length];
    bossLineIdx++;

    targetHole.actor = {
      kind: 'boss_relative',
      qa,
      hp: 3,
      maxHp: 3,
      dent: 0,
      hitFlash: 0,
      pop: 0,
      age: 0,
      stay: 2.4,
      hit: false,
    };

    audio.play('alarm', 0.65, 1.15);
    juice.ring(targetHole.cx, targetHole.cy - 28, 92, '#FFD43B');
    juice.floatText(targetHole.cx, targetHole.cy - 78, '👵 七大姑终极连环炮 · 连拍3下!', '#FFD43B', 18);
    return true;
  }

  function spawnActor() {
    const empty = holes.filter((h) => !h.actor);
    if (empty.length === 0) return;
    const hole = empty[Math.floor(Math.random() * empty.length)];
    const elapsed = GAME_DURATION - timeLeft;
    const progressRatio = elapsed / GAME_DURATION;

    const roll = Math.random();
    let kind = 'relative';
    if (roll < 0.18) kind = 'gold_eggy';
    else if (roll < 0.30 && elapsed > 2.2) kind = 'sleep_green';

    const stay = kind === 'gold_eggy'
      ? Math.max(0.85, 1.25 - progressRatio * 0.32)
      : Math.max(0.74, 1.32 - progressRatio * 0.48);

    const qa = RELATIVE_LINES[Math.floor(Math.random() * RELATIVE_LINES.length)];
    hole.actor = {
      kind, // 'relative' | 'gold_eggy' | 'sleep_green' | 'boss_relative'
      qa,
      eggyId: Math.random() < 0.5 ? 'yellow' : 'pink',
      pop: 0,
      age: 0,
      stay,
      hit: false,
    };
  }

  function resetGame() {
    phase = 'play';
    timeLeft = GAME_DURATION;
    money = 0;
    combo = 0;
    maxCombo = 0;
    slappedCount = 0;
    bossesDefeated = 0;
    spawnTimer = 0.15;
    bossTimer = 6.2;
    bossLineIdx = 0;
    fishSwats = [];
    flyingSigns = [];
    heroState = { action: 'idle', timer: 0, dir: 1, reaction: '咸鱼就绪!' };
    for (const h of holes) h.actor = null;
    juice.clear();
  }

  function maybeAnnounceDualFish(prevCombo) {
    if (prevCombo < 10 && combo >= 10) {
      audio.play('firework', 0.85);
      audio.play('combo', 0.85, 1.24);
      juice.addShake(12);
      juice.floatText(width * 0.5, height * 0.24, '🔥🔥 双持咸鱼狂暴! 收益×2.5!', '#FFD43B', 25);
    }
  }

  function handleHoleTap(hole) {
    const act = hole.actor;
    if (!act || act.hit) {
      heroState = { action: 'whack', timer: 0.22, dir: hole.cx < width * 0.5 ? -1 : 1, reaction: '挥空啦~' };
      audio.play('click', 0.35, 0.85);
      return;
    }

    const ax = hole.cx;
    const ay = hole.cy - 36;

    // 3-HP Boss Relative Mega-Card!
    if (act.kind === 'boss_relative') {
      const prevCombo = combo;
      combo++;
      maxCombo = Math.max(maxCombo, combo);
      maybeAnnounceDualFish(prevCombo);

      const dual = combo >= 10;
      const mult = getComboMultiplier();
      act.hp = Math.max(0, act.hp - 1);
      act.dent = act.maxHp - act.hp;
      act.hitFlash = 1.0;

      // Ensure rapid combo slapping never loses the boss mid-3rd-tap
      const inDur = 0.14;
      act.age = Math.min(act.age, inDur + act.stay - 0.52);

      if (act.hp > 0) {
        const gain = Math.round(120 * mult);
        money += gain;
        heroState = {
          action: 'whack',
          timer: 0.38,
          dir: ax < width * 0.5 ? -1 : 1,
          reaction: `再拍${act.hp}下!`,
        };
        audio.play('fish_slap', 0.88, 1.0 + act.dent * 0.12);
        audio.play('slam', 0.76, 0.96 + act.dent * 0.12);
        juice.addShake(12);
        juice.burst(ax, ay, 18, ['#FFD43B', '#FF595E', '#FFF3BF'], 280, 6.5);
        juice.ring(ax, ay, 78, '#FFD43B');
        juice.floatText(ax, ay - 34, `破防! +¥${gain}`, '#FFD43B', 22);
        fishSwats.push({
          x: ax,
          y: ay,
          life: 0.30,
          maxLife: 0.30,
          impactText: `还差${act.hp}!`,
          twin: dual,
        });
      } else {
        // 3rd slap -> OBLITERATE Boss Plaque off-screen!
        act.hit = true;
        slappedCount++;
        bossesDefeated++;
        const megaGain = Math.round(688 * (dual ? 2.5 : 1));
        money += megaGain;

        heroState = {
          action: 'cheer',
          timer: 0.65,
          dir: ax < width * 0.5 ? -1 : 1,
          reaction: act.qa.counter,
        };
        audio.play('fish_slap', 0.92, 1.18);
        audio.play('firework', 0.88);
        audio.play('combo', 0.85, 1.22);
        audio.play('giggle', 0.78, 1.08);
        juice.addShake(20);
        // Red-packet & gold explosion!
        juice.burst(ax, ay, 36, ['#EF233C', '#FFD43B', '#FFF3BF', '#FF4D6D', '#F59E0B'], 390, 8.5);
        juice.ring(ax, ay, 135, '#FFD43B');
        juice.ring(ax, ay, 95, '#EF233C');
        juice.floatText(ax, ay - 40, `💥 嘴替绝杀 +¥${megaGain}!`, '#FFD43B', 26);

        fishSwats.push({
          x: ax,
          y: ay,
          life: 0.38,
          maxLife: 0.38,
          impactText: '绝杀!',
          twin: dual,
        });
        flyingSigns.push({
          x: ax,
          y: ay,
          vx: (ax < width * 0.5 ? -1 : 1) * 320,
          vy: -480,
          rot: 0,
          vrot: (Math.random() < 0.5 ? -1 : 1) * 18,
          q: act.qa.q,
          life: 0.95,
          isBoss: true,
        });
        hole.actor = null;
      }
      return;
    }

    act.hit = true;

    if (act.kind === 'relative') {
      const prevCombo = combo;
      combo++;
      maxCombo = Math.max(maxCombo, combo);
      slappedCount++;
      maybeAnnounceDualFish(prevCombo);

      const dual = combo >= 10;
      const mult = getComboMultiplier();
      const gain = Math.round(188 * mult);
      money += gain;

      heroState = { action: 'whack', timer: 0.42, dir: ax < width * 0.5 ? -1 : 1, reaction: act.qa.counter };
      audio.play('fish_slap', 0.88, 0.94 + Math.min(0.32, combo * 0.02));
      audio.play('coin', 0.72, 1.0 + Math.min(0.28, combo * 0.02));
      juice.addShake(dual ? 14 : 11);
      juice.burst(ax, ay, dual ? 24 : 18, ['#FFD43B', '#FF595E', '#FFF3BF', '#4CC9F0'], 300, 7);
      juice.ring(ax, ay, dual ? 92 : 72, '#FFD43B');
      juice.floatText(ax, ay - 26, `${act.qa.counter} +¥${gain}`, '#FFD43B', 22);

      fishSwats.push({
        x: ax,
        y: ay,
        life: 0.32,
        maxLife: 0.32,
        impactText: dual ? '双鱼暴击!' : (combo >= 5 ? '暴击!' : '啪!'),
        twin: dual,
      });
      flyingSigns.push({
        x: ax,
        y: ay,
        vx: (ax < width * 0.5 ? -1 : 1) * (240 + Math.random() * 140),
        vy: -360 - Math.random() * 120,
        rot: 0,
        vrot: (Math.random() < 0.5 ? -1 : 1) * 14,
        q: act.qa.q,
        life: 0.75,
        isBoss: false,
      });
      hole.actor = null;
    } else if (act.kind === 'gold_eggy') {
      const prevCombo = combo;
      combo++;
      maxCombo = Math.max(maxCombo, combo);
      maybeAnnounceDualFish(prevCombo);

      const mult = getComboMultiplier();
      const gain = Math.round(288 * mult);
      money += gain;
      heroState = { action: 'cheer', timer: 0.55, dir: ax < width * 0.5 ? -1 : 1, reaction: '谢谢红包!' };
      audio.play('giggle', 0.75, 1.06);
      audio.play('combo', 0.72);
      audio.play('coin', 0.8);
      juice.burst(ax, ay, 22, ['#FFD43B', '#FFF3BF', '#FF7EB6'], 280, 7);
      juice.ring(ax, ay, 82, '#FFD43B');
      juice.floatText(ax, ay - 28, `🧧 红包拿来! +¥${gain}`, '#FFD43B', 24);
      hole.actor = null;
    } else if (act.kind === 'sleep_green') {
      combo = 0;
      money = Math.max(0, money - 150);
      heroState = { action: 'oops', timer: 0.55, dir: ax < width * 0.5 ? -1 : 1, reaction: '哎呀误伤!' };
      audio.play('slam', 0.65, 0.85);
      audio.play('fail', 0.8);
      juice.addShake(14);
      juice.burst(ax, ay, 14, ['#8CE99A', '#FFFFFF', '#94A3B8'], 200, 6);
      juice.floatText(ax, ay - 24, '💤 别打睡觉绿蛋! -¥150', '#8CE99A', 21);
      fishSwats.push({ x: ax, y: ay, life: 0.28, maxLife: 0.28, impactText: '误伤!', twin: false });
      hole.actor = null;
    }
  }

  return {
    playable() { return true; },
    layout(w, h) {
      const first = holes.length === 0;
      width = w;
      height = h;
      buildGrid();
      if (first) resetGame();
    },
    restart() {
      resetGame();
    },
    update(dt) {
      time += dt;
      juice.update(dt);
      if (heroState.timer > 0) {
        heroState.timer = Math.max(0, heroState.timer - dt);
        if (heroState.timer === 0) heroState.action = 'idle';
      }

      for (let i = fishSwats.length - 1; i >= 0; i--) {
        fishSwats[i].life -= dt;
        if (fishSwats[i].life <= 0) fishSwats.splice(i, 1);
      }

      for (let i = flyingSigns.length - 1; i >= 0; i--) {
        const fs = flyingSigns[i];
        fs.life -= dt;
        if (fs.life <= 0) { flyingSigns.splice(i, 1); continue; }
        fs.vy += 1100 * dt;
        fs.x += fs.vx * dt;
        fs.y += fs.vy * dt;
        fs.rot += fs.vrot * dt;
      }

      if (phase !== 'play') return;

      timeLeft = Math.max(0, timeLeft - dt);
      if (timeLeft <= 0) {
        phase = 'over';
        progress.score = money;
        audio.play('win', 0.85);
        for (const h of holes) h.actor = null;
        return;
      }

      // Update active hole pop-ups
      for (const h of holes) {
        const a = h.actor;
        if (!a) continue;
        a.age += dt;
        if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt * 6);
        const inDur = 0.13;
        const outDur = 0.13;
        if (a.age < inDur) {
          a.pop = Math.min(1, a.age / inDur);
        } else if (a.age < inDur + a.stay) {
          a.pop = 1;
        } else if (a.age < inDur + a.stay + outDur) {
          a.pop = Math.max(0, 1 - (a.age - inDur - a.stay) / outDur);
        } else {
          h.actor = null;
        }
      }

      // Boss Relative Mega-Card spawning (~every 9-10s!)
      bossTimer -= dt;
      if (bossTimer <= 0 && timeLeft > 2.2) {
        if (spawnBossRelative()) {
          bossTimer = 9.2 + Math.random() * 1.0;
        } else {
          bossTimer = 0.5;
        }
      }

      // Faster early cadence (~32% tighter baseInterval + 3 active holes after 3s, 4 in final 12s!)
      const elapsed = GAME_DURATION - timeLeft;
      const maxActive = timeLeft <= 12 ? 4 : (elapsed > 3 ? 3 : 2);
      const activeCount = holes.reduce((acc, h) => acc + (h.actor ? 1 : 0), 0);

      // Zero dead-air guarantee: if board was cleared completely, spawn next wave almost immediately!
      if (activeCount === 0 && spawnTimer > 0.13) {
        spawnTimer = 0.13;
      }

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        if (activeCount < maxActive) {
          spawnActor();
          const newActive = activeCount + 1;
          if (newActive < maxActive && (activeCount === 0 || timeLeft <= 12) && Math.random() < 0.55) {
            spawnActor();
          }
        }
        const baseInterval = Math.max(0.22, 0.49 - (elapsed / GAME_DURATION) * 0.25);
        spawnTimer = baseInterval * (0.76 + Math.random() * 0.42);
      }
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (soundRect && hitRect(pt, soundRect)) {
        audio.toggleMute();
        audio.play('click', 0.6);
        return;
      }
      if (phase === 'over') {
        if (resultBtns.btnRect && hitRect(pt, resultBtns.btnRect)) {
          audio.play('click', 0.7);
          resetGame();
        }
        return;
      }
      for (const h of holes) {
        if (hitRect(pt, h.hitBox)) {
          handleHoleTap(h);
          return;
        }
      }
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const frenzy = phase === 'play' && timeLeft <= 12;
      const dualFish = phase === 'play' && combo >= 10;

      ctx.save();
      juice.applyShake(ctx);

      // Rich festive red banquet tablecloth background
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, dualFish ? '#6E0916' : '#590711');
      bg.addColorStop(0.5, dualFish ? '#A61224' : '#8F0E1D');
      bg.addColorStop(1, '#4C060E');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Ornate banquet table circular medallion backdrop behind 3x3 grid
      if (holes.length === 9) {
        const mid = holes[4];
        const tableR = Math.min(w * 0.47, (holes[8].cy - holes[0].cy) * 0.78);
        ctx.save();
        const tg = ctx.createRadialGradient(mid.cx, mid.cy - 16, 24, mid.cx, mid.cy - 16, tableR);
        tg.addColorStop(0, '#B91C1C');
        tg.addColorStop(0.82, '#7F0A17');
        tg.addColorStop(1, '#580610');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(mid.cx, mid.cy - 16, tableR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = dualFish || frenzy ? '#FEF08A' : 'rgba(255,212,59,0.72)';
        ctx.lineWidth = dualFish || frenzy ? 5 : 3.5;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255,212,59,0.28)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(mid.cx, mid.cy - 16, tableR - 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw all 9 banquet pop-up holes & popping actors
      for (const hole of holes) {
        const rx = Math.min(46, hole.cellW * 0.4);
        const ry = 17;

        // Back rim of hole
        ctx.save();
        ctx.fillStyle = '#2B0409';
        ctx.beginPath();
        ctx.ellipse(hole.cx, hole.cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 2.6;
        ctx.stroke();

        // Clip actor so it emerges cleanly out of the hole!
        if (hole.actor) {
          const act = hole.actor;
          const ease = 1 - Math.pow(1 - act.pop, 3);
          const isBoss = act.kind === 'boss_relative';
          const lift = ease * (isBoss ? 72 : 64);
          ctx.save();
          ctx.beginPath();
          ctx.rect(hole.cx - rx - 34, hole.cy - 144, (rx + 34) * 2, 144 + ry * 0.45);
          ctx.clip();

          const ay = hole.cy + 34 - lift;

          if (isBoss) {
            // 3-HP Boss Relative Mega-Card (`👵 七大姑终极连环炮`)!
            const bw = Math.min(hole.cellW - 4, 112);
            const bh = 74;
            const dentRot = act.dent > 0 ? Math.sin(time * 28) * 0.08 * act.dent : Math.sin(time * 10) * 0.05;

            ctx.save();
            ctx.translate(hole.cx, ay - 4);
            ctx.rotate(dentRot);

            // Golden boss aura
            const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, bw * 0.72);
            aura.addColorStop(0, 'rgba(255, 236, 153, 0.75)');
            aura.addColorStop(1, 'rgba(255, 212, 59, 0)');
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(0, 0, bw * 0.72, 0, Math.PI * 2);
            ctx.fill();

            // Golden pillar handle
            ctx.fillStyle = '#FFD43B';
            ctx.fillRect(-7, 24, 14, 38);

            // Ornate golden-crimson boss plaque
            const sg = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
            sg.addColorStop(0, '#991B1B');
            sg.addColorStop(0.45, '#DC2626');
            sg.addColorStop(1, '#7F1D1D');
            ctx.fillStyle = sg;
            roundRectPath(ctx, -bw / 2, -bh / 2, bw, bh, 16);
            ctx.fill();
            ctx.strokeStyle = '#FDE047';
            ctx.lineWidth = 4;
            ctx.stroke();

            // Inner imperial trim
            ctx.strokeStyle = 'rgba(255, 243, 191, 0.55)';
            ctx.lineWidth = 1.4;
            roundRectPath(ctx, -bw / 2 + 5, -bh / 2 + 5, bw - 10, bh - 10, 12);
            ctx.stroke();

            // Top crown header ribbon
            ctx.fillStyle = '#FFD43B';
            roundRectPath(ctx, -bw * 0.4, -bh / 2 - 9, bw * 0.8, 18, 9);
            ctx.fill();
            ctx.fillStyle = '#5A0812';
            ctx.font = '900 10.5px "PingFang SC", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('👵 终极连环炮', 0, -bh / 2);

            // Killer Boss Question
            ctx.fillStyle = '#FFFBEB';
            ctx.font = `900 ${bw < 98 ? 16 : 18}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
            ctx.fillText(act.qa.q, 0, -2);

            // 3 visible heart / shield HP pips + 连拍3下!
            for (let k = 0; k < act.maxHp; k++) {
              const px = (k - 1) * 18;
              const py = 18;
              const alive = k < act.hp;
              ctx.fillStyle = alive ? '#FDE047' : 'rgba(15, 23, 42, 0.65)';
              ctx.beginPath();
              ctx.arc(px, py, 6.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = alive ? '#FFFBEB' : 'rgba(255,255,255,0.28)';
              ctx.lineWidth = 1.6;
              ctx.stroke();
            }

            ctx.fillStyle = '#FEF08A';
            ctx.font = '900 10px "PingFang SC", system-ui, sans-serif';
            ctx.fillText(`连拍${act.hp}下!`, 0, 31);

            // Visible dent / crack lines as Boss takes hits!
            if (act.dent >= 1) {
              ctx.strokeStyle = '#FFF9DB';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.moveTo(-bw * 0.36, -bh * 0.25);
              ctx.lineTo(-bw * 0.08, -2);
              ctx.lineTo(-bw * 0.22, bh * 0.22);
              ctx.stroke();
            }
            if (act.dent >= 2) {
              ctx.strokeStyle = '#FFF9DB';
              ctx.lineWidth = 2.8;
              ctx.beginPath();
              ctx.moveTo(bw * 0.38, -bh * 0.28);
              ctx.lineTo(bw * 0.05, 4);
              ctx.lineTo(bw * 0.26, bh * 0.28);
              ctx.stroke();
            }

            if (act.hitFlash > 0) {
              ctx.globalAlpha = act.hitFlash * 0.65;
              ctx.fillStyle = '#FFFFFF';
              roundRectPath(ctx, -bw / 2, -bh / 2, bw, bh, 16);
              ctx.fill();
            }
            ctx.restore();
          } else if (act.kind === 'relative') {
            // Mischievous red relative question bubble sign
            const bw = Math.min(hole.cellW - 14, 96);
            const bh = 64;
            ctx.save();
            ctx.translate(hole.cx, ay);
            ctx.rotate(Math.sin(time * 12 + hole.idx) * 0.06);

            ctx.fillStyle = '#FFD43B';
            ctx.fillRect(-5, 22, 10, 32);

            const sg = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
            sg.addColorStop(0, '#FF4D6D');
            sg.addColorStop(1, '#BE123C');
            ctx.fillStyle = sg;
            roundRectPath(ctx, -bw / 2, -bh / 2, bw, bh, 16);
            ctx.fill();
            ctx.strokeStyle = '#FFD43B';
            ctx.lineWidth = 3;
            ctx.stroke();

            ctx.strokeStyle = '#4A0410';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(-20, -20); ctx.lineTo(-8, -15);
            ctx.moveTo(20, -20); ctx.lineTo(8, -15);
            ctx.stroke();

            ctx.fillStyle = '#FFFFFF';
            ctx.font = `900 ${bw < 84 ? 17 : 19}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(act.qa.q, 0, 2);

            ctx.fillStyle = '#FFD43B';
            ctx.font = '800 11px "PingFang SC", system-ui, sans-serif';
            ctx.fillText('拍飞!', 0, 21);
            ctx.restore();
          } else if (act.kind === 'gold_eggy') {
            const glow = ctx.createRadialGradient(hole.cx, ay, 8, hole.cx, ay, 48);
            glow.addColorStop(0, 'rgba(255,212,59,0.65)');
            glow.addColorStop(1, 'rgba(255,212,59,0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(hole.cx, ay, 48, 0, Math.PI * 2);
            ctx.fill();

            drawSprite(ctx, assets.getEggy(act.eggyId, 'pose'), hole.cx, ay - 2, 78, 78);
            drawBadge(ctx, hole.cx, ay - 38, '🧧 领红包', {
              bg: '#EF233C',
              color: '#FFD43B',
              border: '#FFD43B',
              fontSize: 12,
              padX: 8,
              h: 22,
            });
          } else if (act.kind === 'sleep_green') {
            drawSprite(ctx, assets.getEggy('green', 'sleep'), hole.cx, ay + 4, 76, 76);
            drawBadge(ctx, hole.cx, ay - 34, '💤别打绿蛋', {
              bg: 'rgba(15,23,42,0.82)',
              color: '#8CE99A',
              border: '#8CE99A',
              fontSize: 11,
              padX: 7,
              h: 21,
            });
          }
          ctx.restore();
        }

        // Front lip highlight of hole
        ctx.strokeStyle = 'rgba(255,232,120,0.8)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(hole.cx, hole.cy, rx, ry, 0, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
        ctx.restore();
      }

      // Permanent lively Hero Eggy standing guard at bottom (DUAL-WIELDING 2 Salted Fishes at combo >= 10!)
      const fishImg = assets.getProp('prop_fish');
      const heroX = w * 0.5;
      const heroY = safe.bottom - 52;
      const actFrac = heroState.timer > 0 ? Math.min(1, heroState.timer / 0.42) : 0;
      const heroBounce = heroState.action === 'cheer'
        ? Math.abs(Math.sin(time * 18)) * 12
        : (heroState.action === 'whack' ? actFrac * 9 : Math.sin(time * 4.2) * 3);
      const heroTilt = heroState.action === 'whack'
        ? heroState.dir * actFrac * 0.24
        : (heroState.action === 'oops' ? Math.sin(time * 36) * 0.18 : Math.sin(time * 2.4) * 0.04);
      const heroSx = heroState.action === 'whack' ? 1 + actFrac * 0.16 : 1;
      const heroSy = heroState.action === 'whack' ? 1 - actFrac * 0.1 : 1;
      const heroSprite = dualFish || heroState.action === 'cheer'
        ? assets.getEggy('red', 'cheer')
        : assets.getEggy('yellow', 'pose');

      ctx.save();
      // Warm golden spotlight stage under Hero Eggy
      const spotG = ctx.createRadialGradient(heroX, heroY + 28, 12, heroX, heroY + 28, dualFish ? 155 : 125);
      spotG.addColorStop(0, dualFish ? 'rgba(255, 212, 59, 0.72)' : 'rgba(255,212,59,0.42)');
      spotG.addColorStop(0.55, dualFish ? 'rgba(239, 35, 60, 0.35)' : 'rgba(255,212,59,0.12)');
      spotG.addColorStop(1, 'rgba(255,212,59,0)');
      ctx.fillStyle = spotG;
      ctx.beginPath();
      ctx.ellipse(heroX, heroY + 28, dualFish ? 155 : 125, 36, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fiery Golden Aura around Hero Eggy during 10-Combo Dual-Fish Frenzy!
      if (dualFish) {
        ctx.save();
        const auraR = 56 + Math.sin(time * 16) * 5;
        const fg = ctx.createRadialGradient(heroX, heroY - heroBounce, 12, heroX, heroY - heroBounce, auraR + 18);
        fg.addColorStop(0, 'rgba(255, 249, 219, 0.75)');
        fg.addColorStop(0.5, 'rgba(255, 146, 43, 0.48)');
        fg.addColorStop(1, 'rgba(239, 35, 60, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(heroX, heroY - heroBounce, auraR + 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.arc(heroX, heroY - heroBounce, auraR, time * 5, time * 5 + Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Ground contact shadow
      ctx.fillStyle = 'rgba(24,2,6,0.45)';
      ctx.beginPath();
      ctx.ellipse(heroX, heroY + 34, 42, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Hero Eggy body
      drawSprite(ctx, heroSprite, heroX, heroY - heroBounce, 94, 94, {
        rot: heroTilt,
        scaleX: heroSx,
        scaleY: heroSy,
        flipX: heroState.dir < 0 && heroState.action === 'whack',
      });

      if (dualFish) {
        // TWO official Salted Fishes held proudly in LEFT & RIGHT hands!
        const swing = heroState.action === 'whack' ? (1 - actFrac) * 1.35 : Math.sin(time * 8.5) * 0.22;
        drawSprite(ctx, fishImg, heroX - 48, heroY - 8 - heroBounce, 76, 76, {
          rot: 0.45 - swing,
          flipX: true,
        });
        drawSprite(ctx, fishImg, heroX + 48, heroY - 8 - heroBounce, 76, 76, {
          rot: -0.45 + swing,
        });
      } else {
        // Single official Salted Fish
        const fishSwingAngle = heroState.action === 'whack'
          ? (-0.8 + (1 - actFrac) * 1.45) * heroState.dir
          : Math.sin(time * 5.2) * 0.14 - 0.35;
        drawSprite(
          ctx,
          fishImg,
          heroX + (heroState.action === 'whack' ? heroState.dir * 44 : 44),
          heroY - 6 - heroBounce,
          74,
          74,
          { rot: fishSwingAngle }
        );
      }

      // Reactive banter bubble beside Hero Eggy
      const bubbleText = dualFish
        ? `🔥🔥 双持狂暴 ×2.5`
        : (heroState.timer > 0
          ? `🐟 ${heroState.reaction}`
          : (combo >= 3 ? `🔥 连拍 ×${combo}!` : '🐟 拍飞亲戚红牌!'));
      drawBadge(ctx, heroX - 102, heroY - 2, bubbleText, {
        bg: heroState.action === 'oops' ? 'rgba(15,23,42,0.88)' : (dualFish ? 'rgba(217,119,6,0.95)' : 'rgba(185,28,28,0.9)'),
        color: heroState.action === 'oops' ? '#8CE99A' : (dualFish ? '#FFFBEB' : '#FFD43B'),
        border: heroState.action === 'oops' ? '#8CE99A' : '#FFD43B',
        fontSize: 12.5,
        padX: 9,
        h: 28,
      });
      ctx.restore();

      // Flying slapped question signs spinning off-screen!
      for (const fs of flyingSigns) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, fs.life / (fs.isBoss ? 0.95 : 0.75));
        ctx.translate(fs.x, fs.y);
        ctx.rotate(fs.rot);
        const fw = fs.isBoss ? 104 : 80;
        const fh = fs.isBoss ? 64 : 48;
        ctx.fillStyle = fs.isBoss ? '#991B1B' : '#FF4D6D';
        roundRectPath(ctx, -fw / 2, -fh / 2, fw, fh, 12);
        ctx.fill();
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = fs.isBoss ? 3.5 : 2.5;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 ${fs.isBoss ? 19 : 17}px "PingFang SC", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fs.q, 0, 0);
        ctx.restore();
      }

      // Swinging official Salted Fish (`prop_fish.png`) — TWIN CROSSED FISH SWATS when combo >= 10!
      for (const sw of fishSwats) {
        const p = 1 - sw.life / sw.maxLife;
        ctx.save();
        if (p < 0.68) {
          drawStarburst(
            ctx,
            sw.x,
            sw.y,
            (sw.twin ? 56 : 44) * (0.6 + p * 0.8),
            sw.twin ? 28 : 22,
            sw.twin ? 12 : 9,
            '#FFD43B',
            '#EF233C'
          );
          ctx.fillStyle = '#5A0812';
          ctx.font = `900 ${sw.twin ? 20 : 22}px "PingFang SC", system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(sw.impactText, sw.x, sw.y + 1);
        }
        const alpha = Math.max(0, 1 - p * 0.9);
        if (sw.twin) {
          // Twin crossed fish swats from left & right!
          const rotR = -1.25 + p * 1.9;
          const rotL = 1.25 - p * 1.9;
          drawSprite(ctx, fishImg, sw.x - 36 + p * 18, sw.y - 16 + p * 12, 108, 108, {
            rot: rotL,
            flipX: true,
            alpha,
          });
          drawSprite(ctx, fishImg, sw.x + 36 - p * 18, sw.y - 16 + p * 12, 108, 108, {
            rot: rotR,
            alpha,
          });
        } else {
          const rot = -1.25 + p * 1.9;
          drawSprite(ctx, fishImg, sw.x + 34 - p * 18, sw.y - 16 + p * 12, 108, 108, {
            rot,
            alpha,
          });
        }
        ctx.restore();
      }

      juice.draw(ctx);
      ctx.restore();

      // Top HUD: Defended lucky money + timer + sound + legend
      drawBadge(ctx, safe.left + 88, safe.top + 22, `🧧 ¥${money.toLocaleString()}`, {
        bg: 'rgba(58,5,11,0.78)',
        color: '#FFD43B',
        border: '#FFD43B',
        fontSize: 18,
        h: 36,
      });
      drawBadge(ctx, w / 2 + 26, safe.top + 22, frenzy ? `🔥 ${Math.ceil(timeLeft)}s!` : `⏱ ${Math.ceil(timeLeft)}s`, {
        bg: frenzy ? 'rgba(220,38,38,0.9)' : 'rgba(58,5,11,0.78)',
        color: '#FFF3BF',
        border: frenzy ? '#FFD43B' : 'rgba(255,212,59,0.45)',
        fontSize: 17,
        h: 36,
      });
      soundRect = drawSoundButton(ctx, safe.right - 22, safe.top + 22, audio.muted);

      // Legend / Frenzy combo banner
      const statusBanner = dualFish
        ? `🔥🔥 双持咸鱼狂暴 ×${combo}连击 · 压岁钱×2.5倍!`
        : (combo >= 5 ? `🐟 连拍暴击 ×${combo} · 收益×1.5!` : '🔴拍红牌  👵终极牌连拍3下  💤别打绿蛋');
      drawBadge(ctx, w / 2, safe.top + 68, statusBanner, {
        bg: dualFish ? 'rgba(217, 119, 6, 0.94)' : (combo >= 5 ? 'rgba(220,38,38,0.85)' : 'rgba(43,4,9,0.68)'),
        color: dualFish ? '#FFFBEB' : '#FFD43B',
        border: dualFish ? '#FFF3BF' : 'rgba(255,212,59,0.55)',
        fontSize: 13.5,
        h: 30,
      });

      if (phase === 'over') {
        const tier = TITLES.find((tr) => money >= tr.min) || TITLES[TITLES.length - 1];
        const bossNote = bossesDefeated > 0 ? ` · 绝杀大牌 ${bossesDefeated} 块` : '';
        resultBtns = drawResultCard(ctx, w, h, {
          title: '护住压岁钱 · 防亲戚战报',
          scoreText: `¥${money.toLocaleString()}`,
          badge: tier.badge,
          subtitle: `拍飞亲戚炮 ${slappedCount} 发${bossNote} · 最高连拍 ×${maxCombo}`,
          img: assets.getEggy('yellow', 'pose'),
          accent: '#FFD43B',
          btnLabel: '再来一局',
        });
      }
    },
    cancel() {},
  };
}
