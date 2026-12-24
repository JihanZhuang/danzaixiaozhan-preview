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

const TITLES = [
  { min: 6500, badge: '🏆 过年嘴替战神' },
  { min: 4200, badge: '🐟 咸鱼反杀王' },
  { min: 2400, badge: '🧧 压岁钱守护神' },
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

  let soundRect = null;
  let resultBtns = { btnRect: null, extraRect: null };
  let holes = [];

  let spawnTimer = 0.35;
  let fishSwats = []; // { x, y, life, maxLife, impactText }
  let flyingSigns = []; // { x, y, vx, vy, rot, vrot, q, life }
  let heroState = { action: 'idle', timer: 0, dir: 1, reaction: '咸鱼就绪!' };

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

  function spawnActor() {
    const empty = holes.filter((h) => !h.actor);
    if (empty.length === 0) return;
    const hole = empty[Math.floor(Math.random() * empty.length)];
    const elapsed = GAME_DURATION - timeLeft;
    const progressRatio = elapsed / GAME_DURATION;

    const roll = Math.random();
    let kind = 'relative';
    if (roll < 0.16) kind = 'gold_eggy';
    else if (roll < 0.30 && elapsed > 2.5) kind = 'sleep_green';

    const stay = kind === 'gold_eggy'
      ? Math.max(0.85, 1.25 - progressRatio * 0.35)
      : Math.max(0.72, 1.38 - progressRatio * 0.55);

    const qa = RELATIVE_LINES[Math.floor(Math.random() * RELATIVE_LINES.length)];
    hole.actor = {
      kind, // 'relative' | 'gold_eggy' | 'sleep_green'
      qa,
      eggyId: Math.random() < 0.5 ? 'yellow' : 'pink',
      pop: 0, // 0..1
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
    spawnTimer = 0.28;
    fishSwats = [];
    flyingSigns = [];
    heroState = { action: 'idle', timer: 0, dir: 1, reaction: '咸鱼就绪!' };
    for (const h of holes) h.actor = null;
    juice.clear();
  }

  function handleHoleTap(hole) {
    const act = hole.actor;
    if (!act || act.hit) {
      // Soft empty whack feel
      heroState = { action: 'whack', timer: 0.22, dir: hole.cx < width * 0.5 ? -1 : 1, reaction: '挥空啦~' };
      audio.play('click', 0.35, 0.85);
      return;
    }

    act.hit = true;
    const ax = hole.cx;
    const ay = hole.cy - 34;

    if (act.kind === 'relative') {
      combo++;
      maxCombo = Math.max(maxCombo, combo);
      slappedCount++;
      const mult = combo >= 10 ? 2 : (combo >= 5 ? 1.5 : 1);
      const gain = Math.round(188 * mult);
      money += gain;

      heroState = { action: 'whack', timer: 0.42, dir: ax < width * 0.5 ? -1 : 1, reaction: act.qa.counter };
      audio.play('fish_slap', 0.88, 0.94 + Math.min(0.28, combo * 0.02));
      audio.play('coin', 0.72, 1.0 + Math.min(0.25, combo * 0.02));
      juice.addShake(11);
      juice.burst(ax, ay, 18, ['#FFD43B', '#FF595E', '#FFF3BF', '#4CC9F0'], 290, 7);
      juice.ring(ax, ay, 72, '#FFD43B');
      juice.floatText(ax, ay - 26, `${act.qa.counter} +¥${gain}`, '#FFD43B', 22);

      fishSwats.push({ x: ax, y: ay, life: 0.32, maxLife: 0.32, impactText: combo >= 5 ? '暴击!' : '啪!' });
      flyingSigns.push({
        x: ax,
        y: ay,
        vx: (ax < width * 0.5 ? -1 : 1) * (240 + Math.random() * 140),
        vy: -360 - Math.random() * 120,
        rot: 0,
        vrot: (Math.random() < 0.5 ? -1 : 1) * 14,
        q: act.qa.q,
        life: 0.75,
      });
      hole.actor = null;
    } else if (act.kind === 'gold_eggy') {
      combo++;
      maxCombo = Math.max(maxCombo, combo);
      const gain = 288;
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
      fishSwats.push({ x: ax, y: ay, life: 0.28, maxLife: 0.28, impactText: '误伤!' });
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
        const inDur = 0.14;
        const outDur = 0.14;
        if (a.age < inDur) {
          a.pop = Math.min(1, a.age / inDur);
        } else if (a.age < inDur + a.stay) {
          a.pop = 1;
        } else if (a.age < inDur + a.stay + outDur) {
          a.pop = Math.max(0, 1 - (a.age - inDur - a.stay) / outDur);
        } else {
          // Unhit relative ducked away cleanly
          h.actor = null;
        }
      }

      // Dynamic frenzy spawning
      const elapsed = GAME_DURATION - timeLeft;
      const maxActive = timeLeft <= 10 ? 4 : (elapsed > 14 ? 3 : 2);
      const activeCount = holes.reduce((acc, h) => acc + (h.actor ? 1 : 0), 0);
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        if (activeCount < maxActive) {
          spawnActor();
          if (timeLeft <= 10 && activeCount + 1 < maxActive && Math.random() < 0.45) {
            spawnActor();
          }
        }
        const baseInterval = Math.max(0.28, 0.72 - (elapsed / GAME_DURATION) * 0.38);
        spawnTimer = baseInterval * (0.75 + Math.random() * 0.45);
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
      const frenzy = phase === 'play' && timeLeft <= 10;

      ctx.save();
      juice.applyShake(ctx);

      // Rich festive red banquet tablecloth background
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#590711');
      bg.addColorStop(0.5, '#8F0E1D');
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
        ctx.strokeStyle = frenzy ? '#FEF08A' : 'rgba(255,212,59,0.72)';
        ctx.lineWidth = frenzy ? 5 : 3.5;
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
          const lift = ease * 64;
          ctx.save();
          ctx.beginPath();
          ctx.rect(hole.cx - rx - 24, hole.cy - 124, (rx + 24) * 2, 124 + ry * 0.45);
          ctx.clip();

          const ay = hole.cy + 34 - lift;

          if (act.kind === 'relative') {
            // Mischievous red relative question bubble sign
            const bw = Math.min(hole.cellW - 14, 96);
            const bh = 64;
            ctx.save();
            ctx.translate(hole.cx, ay);
            ctx.rotate(Math.sin(time * 12 + hole.idx) * 0.06);

            // Stick handle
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

            // Angry comic eyebrows
            ctx.strokeStyle = '#4A0410';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(-20, -20); ctx.lineTo(-8, -15);
            ctx.moveTo(20, -20); ctx.lineTo(8, -15);
            ctx.stroke();

            // Bold 3-4 char killer question!
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `900 ${bw < 84 ? 17 : 19}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(act.qa.q, 0, 2);

            // Tiny tap hint dot
            ctx.fillStyle = '#FFD43B';
            ctx.font = '800 11px "PingFang SC", system-ui, sans-serif';
            ctx.fillText('拍飞!', 0, 21);
            ctx.restore();
          } else if (act.kind === 'gold_eggy') {
            // Golden smiling Eggy offering a red packet!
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
            // Peaceful sleeping Green Eggy (DO NOT SLAP!)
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

      // Permanent lively Hero Eggy standing guard at bottom with official Salted Fish!
      const fishImg = assets.getProp('prop_fish');
      const heroX = w * 0.5;
      const heroY = safe.bottom - 52;
      const actFrac = heroState.timer > 0 ? Math.min(1, heroState.timer / 0.42) : 0;
      const heroBounce = heroState.action === 'cheer'
        ? Math.abs(Math.sin(time * 18)) * 12
        : (heroState.action === 'whack' ? actFrac * 8 : Math.sin(time * 4.2) * 3);
      const heroTilt = heroState.action === 'whack'
        ? heroState.dir * actFrac * 0.24
        : (heroState.action === 'oops' ? Math.sin(time * 36) * 0.18 : Math.sin(time * 2.4) * 0.04);
      const heroSx = heroState.action === 'whack' ? 1 + actFrac * 0.16 : 1;
      const heroSy = heroState.action === 'whack' ? 1 - actFrac * 0.1 : 1;
      const heroSprite = heroState.action === 'cheer'
        ? assets.getEggy('red', 'cheer')
        : assets.getEggy('yellow', 'pose');

      ctx.save();
      // Warm golden spotlight stage under Hero Eggy
      const spotG = ctx.createRadialGradient(heroX, heroY + 28, 12, heroX, heroY + 28, 125);
      spotG.addColorStop(0, 'rgba(255,212,59,0.42)');
      spotG.addColorStop(1, 'rgba(255,212,59,0)');
      ctx.fillStyle = spotG;
      ctx.beginPath();
      ctx.ellipse(heroX, heroY + 28, 125, 34, 0, 0, Math.PI * 2);
      ctx.fill();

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

      // Official Salted Fish held proudly in Hero Eggy's hand!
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

      // Reactive banter bubble beside Hero Eggy
      const bubbleText = heroState.timer > 0
        ? `🐟 ${heroState.reaction}`
        : (combo >= 3 ? `🔥 连拍 ×${combo}!` : '🐟 拍飞亲戚红牌!');
      drawBadge(ctx, heroX - 96, heroY - 2, bubbleText, {
        bg: heroState.action === 'oops' ? 'rgba(15,23,42,0.88)' : 'rgba(185,28,28,0.9)',
        color: heroState.action === 'oops' ? '#8CE99A' : '#FFD43B',
        border: heroState.action === 'oops' ? '#8CE99A' : '#FFD43B',
        fontSize: 13,
        padX: 10,
        h: 28,
      });
      ctx.restore();

      // Flying slapped question signs spinning off-screen!
      for (const fs of flyingSigns) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, fs.life / 0.75);
        ctx.translate(fs.x, fs.y);
        ctx.rotate(fs.rot);
        ctx.fillStyle = '#FF4D6D';
        roundRectPath(ctx, -40, -24, 80, 48, 12);
        ctx.fill();
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 17px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fs.q, 0, 0);
        ctx.restore();
      }

      // Swinging official Salted Fish (`prop_fish.png`) + comic `啪!` starburst
      for (const sw of fishSwats) {
        const p = 1 - sw.life / sw.maxLife;
        ctx.save();
        if (p < 0.65) {
          drawStarburst(ctx, sw.x, sw.y, 44 * (0.6 + p * 0.8), 22, 9, '#FFD43B', '#EF233C');
          ctx.fillStyle = '#5A0812';
          ctx.font = '900 22px "PingFang SC", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(sw.impactText, sw.x, sw.y + 1);
        }
        const rot = -1.25 + p * 1.9;
        drawSprite(ctx, fishImg, sw.x + 34 - p * 18, sw.y - 16 + p * 12, 108, 108, {
          rot,
          alpha: Math.max(0, 1 - p * 0.9),
        });
        ctx.restore();
      }

      juice.draw(ctx);
      ctx.restore();

      // Top HUD: Defended lucky money + timer + sound + legend
      drawBadge(ctx, safe.left + 88, safe.top + 22, `🧧 ¥${money.toLocaleString()}`, {
        bg: 'rgba(58,5,11,0.75)',
        color: '#FFD43B',
        border: '#FFD43B',
        fontSize: 18,
        h: 36,
      });
      drawBadge(ctx, w / 2 + 26, safe.top + 22, frenzy ? `🔥 ${Math.ceil(timeLeft)}s!` : `⏱ ${Math.ceil(timeLeft)}s`, {
        bg: frenzy ? 'rgba(220,38,38,0.9)' : 'rgba(58,5,11,0.75)',
        color: '#FFF3BF',
        border: frenzy ? '#FFD43B' : 'rgba(255,212,59,0.45)',
        fontSize: 17,
        h: 36,
      });
      soundRect = drawSoundButton(ctx, safe.right - 22, safe.top + 22, audio.muted);

      // Clean compact visual legend strip (zero fatigue!)
      drawBadge(ctx, w / 2, safe.top + 68, combo >= 3 ? `🐟 连拍暴击 ×${combo}! 守住压岁钱!` : '🔴拍红牌  🧧领红包  💤别打绿蛋', {
        bg: combo >= 3 ? 'rgba(220,38,38,0.85)' : 'rgba(43,4,9,0.68)',
        color: '#FFD43B',
        border: 'rgba(255,212,59,0.55)',
        fontSize: 14,
        h: 30,
      });

      if (phase === 'over') {
        const tier = TITLES.find((tr) => money >= tr.min) || TITLES[TITLES.length - 1];
        resultBtns = drawResultCard(ctx, w, h, {
          title: '护住压岁钱 · 防亲戚战报',
          scoreText: `¥${money.toLocaleString()}`,
          badge: tier.badge,
          subtitle: `护住压岁钱 ¥${money.toLocaleString()} · 拍飞 ${slappedCount} 发 · 连拍 ×${maxCombo}`,
          img: assets.getEggy('yellow', 'pose'),
          accent: '#FFD43B',
          btnLabel: '再来一局',
        });
      }
    },
    cancel() {},
  };
}
