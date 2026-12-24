import { createAssetBank, EGGY_IDS, EGGY_INFO } from '../../../shared/assets.js';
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

const GAME_DURATION = 30;

const BADGES = [
  { min: 14000, badge: '🧧 蛋仔财神爷' },
  { min: 8500, badge: '🪙 元宝大富翁' },
  { min: 4500, badge: '🎉 红包收割机' },
  { min: 0, badge: '🐣 快乐压岁蛋' },
];

function drawCloudRow(ctx, w, y, t) {
  ctx.save();
  for (let i = -1; i <= 6; i++) {
    const cx = (i * (w / 5)) + Math.sin(t * 0.8 + i) * 10;
    const r = 42 + (i % 2) * 12;
    const g = ctx.createRadialGradient(cx, y - 6, 6, cx, y, r);
    g.addColorStop(0, '#FFE066');
    g.addColorStop(0.55, '#F59E0B');
    g.addColorStop(1, '#B45309');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRedPacket(ctx, x, y, w, h, rot, mega = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  if (mega) {
    const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, w * 1.15);
    glow.addColorStop(0, 'rgba(255,232,120,0.85)');
    glow.addColorStop(1, 'rgba(255,212,59,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, w * 1.15, 0, Math.PI * 2);
    ctx.fill();
  }

  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, mega ? '#FF595E' : '#EF233C');
  grad.addColorStop(1, mega ? '#991B1B' : '#9B0A1A');
  ctx.fillStyle = grad;
  roundRectPath(ctx, -w / 2, -h / 2, w, h, mega ? 11 : 7);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = mega ? 3.2 : 2;
  ctx.stroke();

  // Flap curve
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 3, -h / 2 + 5);
  ctx.quadraticCurveTo(0, -h * 0.02, w / 2 - 3, -h / 2 + 5);
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = mega ? 2.4 : 1.6;
  ctx.stroke();

  // Gold coin seal
  ctx.fillStyle = '#FFD43B';
  ctx.beginPath();
  ctx.arc(0, -h * 0.08, mega ? 11 : 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#9B0A1A';
  ctx.font = `900 ${mega ? 13 : 9}px "PingFang SC", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mega ? '發' : '福', 0, -h * 0.08 + 1);
  ctx.restore();
}

function drawGoldIngot(ctx, x, y, r, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.4);
  glow.addColorStop(0, 'rgba(255,232,120,0.6)');
  glow.addColorStop(1, 'rgba(255,212,59,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFF3BF';
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.22, r * 0.54, r * 0.4, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  const g = ctx.createLinearGradient(0, -r * 0.2, 0, r * 0.65);
  g.addColorStop(0, '#FFD43B');
  g.addColorStop(1, '#D97706');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-r * 1.02, -r * 0.25);
  ctx.quadraticCurveTo(0, r * 0.14, r * 1.02, -r * 0.25);
  ctx.quadraticCurveTo(r * 0.84, r * 0.65, 0, r * 0.62);
  ctx.quadraticCurveTo(-r * 0.84, r * 0.65, -r * 1.02, -r * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

function drawThunderPacket(ctx, x, y, r, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * 14) * 0.12);

  // Dark thundercloud aura
  ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
  ctx.beginPath();
  ctx.arc(0, -4, r * 0.82, 0, Math.PI * 2);
  ctx.arc(-r * 0.56, 2, r * 0.54, 0, Math.PI * 2);
  ctx.arc(r * 0.56, 2, r * 0.54, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Sharp yellow lightning bolt
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.moveTo(4, -r * 0.62);
  ctx.lineTo(-9, 2);
  ctx.lineTo(1, 2);
  ctx.lineTo(-5, r * 0.72);
  ctx.lineTo(11, -3);
  ctx.lineTo(1, -3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function createDetail(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());

  const preloadSpecs = [
    ['props', 'prop_fish'],
    ['props', 'prop_headphones'],
    ['eggies', 'black_look'],
    ['eggies', 'red_run2'],
    ['eggies', 'red_run3'],
  ];
  for (const id of EGGY_IDS) {
    const p = EGGY_INFO[id].poses;
    preloadSpecs.push(['eggies', p.pose], ['eggies', p.walk], ['eggies', p.std]);
  }
  assets.preload(preloadSpecs);

  const juice = createJuice();

  let width = 390;
  let height = 844;
  let time = 0;

  let phase = 'play'; // 'play' | 'over'
  let timeLeft = GAME_DURATION;
  let money = 0;
  let combo = 0;
  let maxCombo = 0;
  let caughtCount = 0;

  let soundRect = null;
  let avatarRects = [];
  let resultBtns = { btnRect: null, extraRect: null };

  let pointerDown = false;
  let targetX = 195;
  let keyLeft = false;
  let keyRight = false;

  const player = {
    x: 195,
    y: 670,
    vx: 0,
    facing: 1,
    walkPhase: 0,
    squash: 0,
    stunTimer: 0,
    magnetTimer: 0,
  };

  const blackCloud = {
    x: 195,
    targetX: 195,
    peek: 0,
  };

  let items = [];
  let spawnTimer = 0.25;
  let lightningFlash = 0;
  let frenzyAnnounced = false;

  function getMultiplier() {
    if (combo >= 20) return 5;
    if (combo >= 12) return 3;
    if (combo >= 5) return 2;
    return 1;
  }

  function computeLayout() {
    const safe = bridge.getSafeRect();
    const count = EGGY_IDS.length;
    const size = Math.min(40, Math.floor((safe.width - 26) / count) - 6);
    const gap = 8;
    const totalW = count * size + (count - 1) * gap;
    const startX = (width - totalW) / 2;
    const avY = safe.bottom - size - 6;
    avatarRects = [];
    for (let i = 0; i < count; i++) {
      avatarRects.push({
        id: EGGY_IDS[i],
        x: startX + i * (size + gap),
        y: avY,
        w: size,
        h: size,
      });
    }
    player.y = avY - 62;
  }

  function spawnFallingItem() {
    const safe = bridge.getSafeRect();
    const elapsed = GAME_DURATION - timeLeft;
    const speedScale = 1 + (elapsed / GAME_DURATION) * 0.72;
    const fever = getMultiplier() >= 5 || timeLeft <= 8;

    const margin = 36;
    const x = margin + Math.random() * Math.max(40, width - margin * 2);
    const r = Math.random();

    let kind = 'small_rp';
    if (fever) {
      if (r < 0.14) kind = 'fish';
      else if (r < 0.20) kind = 'thunder';
      else if (r < 0.30) kind = 'headphones';
      else if (r < 0.56) kind = 'mega_rp';
      else if (r < 0.80) kind = 'ingot';
      else kind = 'small_rp';
    } else {
      if (r < 0.15 && elapsed > 1.8) kind = 'fish';
      else if (r < 0.24 && elapsed > 4.0) kind = 'thunder';
      else if (r < 0.31 && elapsed > 3.0) kind = 'headphones';
      else if (r < 0.44) kind = 'mega_rp';
      else if (r < 0.68) kind = 'ingot';
      else kind = 'small_rp';
    }

    const isHazard = kind === 'fish' || kind === 'thunder';
    if (isHazard) {
      blackCloud.targetX = Math.max(48, Math.min(width - 48, x));
      blackCloud.peek = 1;
    }

    const baseSpeed = kind === 'mega_rp' ? 275 : (isHazard ? 265 : 230);
    items.push({
      kind,
      x,
      y: safe.top + 88,
      vx: (Math.random() - 0.5) * 34,
      vy: (baseSpeed + Math.random() * 85) * speedScale,
      r: kind === 'mega_rp' ? 30 : 25,
      rot: (Math.random() - 0.5) * 0.4,
      vrot: (Math.random() - 0.5) * (kind === 'fish' ? 4.5 : 1.6),
      taken: false,
    });
  }

  function resetGame() {
    phase = 'play';
    timeLeft = GAME_DURATION;
    money = 0;
    combo = 0;
    maxCombo = 0;
    caughtCount = 0;
    items = [];
    spawnTimer = 0.2;
    lightningFlash = 0;
    frenzyAnnounced = false;
    player.x = width * 0.5;
    targetX = width * 0.5;
    player.vx = 0;
    player.squash = 0;
    player.stunTimer = 0;
    player.magnetTimer = 0;
    blackCloud.x = width * 0.5;
    blackCloud.targetX = width * 0.5;
    blackCloud.peek = 0;
    juice.clear();
  }

  function onKeyDown(e) {
    if (bridge.isDetailActive && !bridge.isDetailActive()) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keyLeft = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keyRight = true;
  }
  function onKeyUp(e) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keyLeft = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keyRight = false;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return {
    playable() { return true; },
    layout(w, h) {
      const first = avatarRects.length === 0;
      width = w;
      height = h;
      computeLayout();
      if (first) resetGame();
    },
    restart() {
      resetGame();
    },
    update(dt) {
      time += dt;
      juice.update(dt);
      if (lightningFlash > 0) lightningFlash = Math.max(0, lightningFlash - dt * 4);
      if (blackCloud.peek > 0) blackCloud.peek = Math.max(0, blackCloud.peek - dt * 1.4);
      blackCloud.x += (blackCloud.targetX - blackCloud.x) * Math.min(1, dt * 8);

      if (phase !== 'play') return;

      timeLeft = Math.max(0, timeLeft - dt);
      if (timeLeft <= 0) {
        phase = 'over';
        progress.score = money;
        audio.play('win', 0.85);
        juice.burst(width * 0.3, height * 0.3, 24, ['#FFD43B', '#FF595E', '#FFF3BF'], 320, 7);
        juice.burst(width * 0.7, height * 0.28, 24, ['#FFD43B', '#FF922B', '#FFF3BF'], 320, 7);
        return;
      }

      player.squash = Math.max(0, player.squash - dt * 4.2);
      if (player.stunTimer > 0) player.stunTimer = Math.max(0, player.stunTimer - dt);
      if (player.magnetTimer > 0) player.magnetTimer = Math.max(0, player.magnetTimer - dt);

      // Horizontal steering
      const speedMult = player.stunTimer > 0 ? 0.32 : 1.0;
      const prevX = player.x;
      if (pointerDown) {
        const dx = targetX - player.x;
        player.x += dx * Math.min(1, dt * 16 * speedMult);
      } else if (keyLeft || keyRight) {
        player.x += (keyRight ? 1 : -1) * 440 * speedMult * dt;
      }
      player.x = Math.max(38, Math.min(width - 38, player.x));
      player.vx = (player.x - prevX) / Math.max(0.001, dt);
      if (Math.abs(player.vx) > 25) {
        player.facing = player.vx > 0 ? 1 : -1;
        player.walkPhase += dt * (9 + Math.min(8, Math.abs(player.vx) * 0.02));
      } else {
        player.walkPhase += dt * 2.5;
      }

      // Dynamic spawning + final 8s festive climax announcement
      const fever = getMultiplier() >= 5 || timeLeft <= 8;
      if (timeLeft <= 8 && !frenzyAnnounced) {
        frenzyAnnounced = true;
        audio.play('firework', 0.85);
        audio.play('combo', 0.72, 1.15);
        juice.addShake(10);
        juice.burst(width * 0.5, height * 0.28, 28, ['#FFD43B', '#FF595E', '#FFF3BF'], 340, 7);
        juice.floatText(width * 0.5, height * 0.28, '🧧 最后8秒 · 财神红包雨狂欢!', '#FFD43B', 26);
      }
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnFallingItem();
        if (fever && Math.random() < 0.55) spawnFallingItem();
        const elapsed = GAME_DURATION - timeLeft;
        const base = Math.max(0.24, 0.56 - (elapsed / GAME_DURATION) * 0.26);
        spawnTimer = fever ? base * 0.72 : base;
      }

      // Falling items update + magnet pull + collision
      const mult = getMultiplier();
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        const isGood = it.kind !== 'fish' && it.kind !== 'thunder';

        // Headphones Magnet pulls nearby treasures straight toward Eggy!
        if (player.magnetTimer > 0 && isGood) {
          const dx = player.x - it.x;
          const dy = player.y - it.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 250 && dist > 1) {
            it.x += (dx / dist) * 560 * dt;
            it.y += (dy / dist) * 560 * dt;
          }
        }

        it.x += it.vx * dt;
        it.y += it.vy * dt;
        it.rot += it.vrot * dt;

        if (it.x < 24) { it.x = 24; it.vx = Math.abs(it.vx); }
        if (it.x > width - 24) { it.x = width - 24; it.vx = -Math.abs(it.vx); }

        // Check catch / hit
        const dx = player.x - it.x;
        const dy = player.y - it.y;
        const hitR = isGood ? 54 : 44;
        if (dx * dx + dy * dy <= hitR * hitR) {
          it.taken = true;
          if (isGood) {
            player.squash = 1;
            caughtCount++;
            combo++;
            maxCombo = Math.max(maxCombo, combo);
            const curMult = getMultiplier();

            if (it.kind === 'small_rp') {
              const gain = 88 * curMult;
              money += gain;
              audio.play('coin', 0.72, 0.96 + Math.min(0.3, combo * 0.015));
              juice.burst(it.x, it.y, 10, ['#FFD43B', '#EF233C'], 200, 5);
              juice.floatText(it.x, it.y - 20, `+¥${gain}`, '#FFD43B', 22);
            } else if (it.kind === 'ingot') {
              const gain = 188 * curMult;
              money += gain;
              audio.play('coin', 0.8, 1.1);
              juice.burst(it.x, it.y, 14, ['#FFD43B', '#FFF3BF', '#F59E0B'], 240, 6);
              juice.floatText(it.x, it.y - 22, `🪙 +¥${gain}`, '#FFF3BF', 24);
            } else if (it.kind === 'mega_rp') {
              const gain = 388 * curMult;
              money += gain;
              audio.play('giggle', 0.62, 1.06);
              audio.play('combo', 0.82);
              audio.play('coin', 0.82);
              juice.addShake(8);
              juice.burst(it.x, it.y, 24, ['#FFD43B', '#FF595E', '#FFF3BF'], 320, 7);
              juice.ring(it.x, it.y, 92, '#FFD43B');
              juice.floatText(it.x, it.y - 28, `🧧 巨型金红包 +¥${gain}!`, '#FFD43B', 25);
            } else if (it.kind === 'headphones') {
              player.magnetTimer = 3.0;
              player.stunTimer = 0;
              const gain = 128 * curMult;
              money += gain;
              audio.play('win', 0.78);
              juice.ring(player.x, player.y, 108, '#4CC9F0');
              juice.burst(it.x, it.y, 20, ['#4CC9F0', '#FFD43B', '#FFFFFF'], 280, 6);
              juice.floatText(player.x, player.y - 48, '🎧 磁铁护盾 3秒!', '#4CC9F0', 25);
            }

            // Milestone combo callout
            if (combo === 5 || combo === 12 || combo === 20) {
              const tag = combo === 20 ? '🔥 ×5 财神狂欢模式!' : (combo === 12 ? '⚡ ×3 连击暴涨!' : '✨ ×2 双倍收益!');
              audio.play('firework', 0.72);
              juice.floatText(width * 0.5, height * 0.34, tag, '#FFD43B', 28);
            }
          } else {
            // Hazard hit!
            if (player.magnetTimer > 0) {
              // Shield deflects hazard!
              audio.play('boing', 0.7);
              juice.burst(it.x, it.y, 12, ['#4CC9F0', '#FFFFFF'], 220, 5);
              juice.floatText(it.x, it.y - 18, '🛡️ 护盾弹飞!', '#4CC9F0', 21);
            } else if (it.kind === 'fish') {
              combo = 0;
              player.stunTimer = 0.65;
              money = Math.max(0, money - 200);
              audio.play('fish_slap', 0.88);
              juice.addShake(15);
              juice.burst(it.x, it.y, 16, ['#A3E635', '#FDE047', '#FFFFFF'], 240, 6);
              juice.floatText(player.x, player.y - 44, '🐟 晕啦! -¥200', '#BEF264', 24);
            } else if (it.kind === 'thunder') {
              combo = 0;
              lightningFlash = 1;
              money = Math.max(0, money - 120);
              audio.play('slam', 0.7, 0.85);
              audio.play('fail', 0.85);
              juice.addShake(18);
              juice.burst(it.x, it.y, 18, ['#FDE047', '#64748B', '#FFFFFF'], 260, 6);
              juice.floatText(player.x, player.y - 44, '⚡ 雷包清空连击!', '#FDE047', 24);
            }
          }
        }

        const floorY = player.y + 24;
        if (it.taken || it.y >= floorY) {
          if (!it.taken) {
            juice.burst(it.x, floorY - 4, 4, isGood ? ['#FFD43B', '#EF233C'] : ['#94A3B8', '#CBD5E1'], 75, 3.5);
          }
          items.splice(i, 1);
        }
      }
    },
    pointer(type, pt) {
      if (type === 'pointerdown') {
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
            return;
          }
          if (resultBtns.extraRect && hitRect(pt, resultBtns.extraRect)) {
            const idx = EGGY_IDS.indexOf(progress.selectedEggy || 'yellow');
            progress.selectedEggy = EGGY_IDS[(idx + 1) % EGGY_IDS.length];
            audio.play('pop', 0.7);
            resetGame();
            return;
          }
          return;
        }
        // Hot-swap Eggy anytime via bottom character chips!
        for (const ar of avatarRects) {
          if (hitRect(pt, ar)) {
            progress.selectedEggy = ar.id;
            player.squash = 0.85;
            audio.play('giggle', 0.62, 1.08);
            audio.play('pop', 0.55);
            juice.burst(player.x, player.y, 12, ['#FFD43B', '#FFFFFF'], 200, 5);
            juice.floatText(player.x, player.y - 54, `${EGGY_INFO[ar.id].name}!`, '#FFD43B', 22);
            return;
          }
        }
        pointerDown = true;
        targetX = pt.x;
      } else if (type === 'pointermove') {
        if (pointerDown) targetX = pt.x;
      } else if (type === 'pointerup' || type === 'pointercancel') {
        pointerDown = false;
      }
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const mult = getMultiplier();
      const fever = phase === 'play' && (mult >= 5 || timeLeft <= 8);

      ctx.save();
      juice.applyShake(ctx);

      // Festive red-gold sky gradient
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, fever ? '#7C0A16' : '#580610');
      bg.addColorStop(0.58, fever ? '#D97706' : '#B91C1C');
      bg.addColorStop(1, fever ? '#F59E0B' : '#9A1C28');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Golden rain streaks during Fever x5 mode!
      if (fever) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,243,191,0.38)';
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 18; i++) {
          const rx = ((i * 53 + time * 40) % w);
          const ry = ((i * 117 + time * 520) % (h + 60)) - 30;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 6, ry + 28);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Festive red-carpet ground lane
      const laneTop = player.y + 18;
      const laneGrad = ctx.createLinearGradient(0, laneTop, 0, h);
      laneGrad.addColorStop(0, '#7F0A17');
      laneGrad.addColorStop(1, '#3B040B');
      ctx.fillStyle = laneGrad;
      ctx.fillRect(0, laneTop, w, h - laneTop);
      ctx.fillStyle = '#FFD43B';
      ctx.fillRect(0, laneTop, w, 4);

      // Top auspicious clouds + mischievous peeking black_look!
      const cloudY = safe.top + 82;
      if (blackCloud.peek > 0.02) {
        const peekShift = Math.sin(Math.min(1, blackCloud.peek) * Math.PI) * 34;
        drawSprite(ctx, assets.getEggy('black', 'look'), blackCloud.x, cloudY - 4 + peekShift, 74, 74, {
          rot: Math.sin(time * 16) * 0.14,
        });
      }
      drawCloudRow(ctx, w, cloudY - 12, time);

      // Falling items (cleanly clipped above bottom red-carpet avatar bar!)
      const fishImg = assets.getProp('prop_fish');
      const hpImg = assets.getProp('prop_headphones');
      const floorFadeStart = player.y + 8;
      const floorFadeEnd = player.y + 24;
      for (const it of items) {
        if (it.taken) continue;
        const floorAlpha = it.y > floorFadeStart
          ? Math.max(0, 1 - (it.y - floorFadeStart) / (floorFadeEnd - floorFadeStart))
          : 1;
        if (floorAlpha <= 0.02) continue;
        ctx.save();
        ctx.globalAlpha = floorAlpha;
        if (it.kind === 'small_rp') {
          drawRedPacket(ctx, it.x, it.y, 32, 42, it.rot, false);
        } else if (it.kind === 'mega_rp') {
          drawRedPacket(ctx, it.x, it.y, 46, 58, it.rot, true);
        } else if (it.kind === 'ingot') {
          drawGoldIngot(ctx, it.x, it.y, 22, it.rot);
        } else if (it.kind === 'headphones') {
          const g = ctx.createRadialGradient(it.x, it.y, 4, it.x, it.y, 34);
          g.addColorStop(0, 'rgba(76,201,240,0.85)');
          g.addColorStop(1, 'rgba(76,201,240,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(it.x, it.y, 34, 0, Math.PI * 2);
          ctx.fill();
          drawSprite(ctx, hpImg, it.x, it.y, 50, 50, { rot: Math.sin(time * 6) * 0.18 });
        } else if (it.kind === 'fish') {
          ctx.strokeStyle = 'rgba(163,230,53,0.72)';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(it.x, it.y, 28, 0, Math.PI * 2);
          ctx.stroke();
          drawSprite(ctx, fishImg, it.x, it.y, 64, 64, { rot: it.rot });
        } else if (it.kind === 'thunder') {
          drawThunderPacket(ctx, it.x, it.y, 24, time);
        }
        ctx.restore();
      }

      // Running Player Eggy
      const eggyId = progress.selectedEggy || 'yellow';
      const moving = Math.abs(player.vx) > 35;
      let pose = 'pose';
      if (moving) {
        if (eggyId === 'red') {
          const f = Math.floor(player.walkPhase) % 3;
          pose = f === 0 ? 'walk' : (f === 1 ? 'run2' : 'run3');
        } else {
          pose = Math.floor(player.walkPhase) % 2 === 0 ? 'walk' : 'pose';
        }
      }
      const strideBob = moving ? Math.abs(Math.sin(player.walkPhase * 1.4)) * 9 : Math.sin(time * 3.5) * 3;
      const sq = Math.sin(player.squash * Math.PI) * 0.25;

      ctx.save();
      ctx.translate(player.x, player.y - strideBob);

      // Magnet + Shield glowing cyan-gold aura!
      if (player.magnetTimer > 0) {
        ctx.strokeStyle = '#4CC9F0';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 52 + Math.sin(time * 16) * 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,212,59,0.75)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, 62, time * 4, time * 4 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const dizzyTilt = player.stunTimer > 0 ? Math.sin(time * 28) * 0.24 : Math.max(-0.14, Math.min(0.14, player.vx / 1800));
      drawSprite(ctx, assets.getEggy(eggyId, pose), 0, 0, 96, 96, {
        scaleX: 1 + sq,
        scaleY: 1 - sq * 0.78,
        rot: dizzyTilt,
        flipX: player.facing < 0,
        shadow: true,
      });

      if (player.stunTimer > 0) {
        ctx.fillStyle = '#FEF08A';
        ctx.font = '700 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        for (let k = 0; k < 3; k++) {
          const a = time * 12 + (k * Math.PI * 2) / 3;
          ctx.fillText('✦', Math.cos(a) * 26, -46 + Math.sin(a) * 8);
        }
      }
      ctx.restore();

      // Lightning flash overlay on thunder hit
      if (lightningFlash > 0) {
        ctx.fillStyle = `rgba(254, 240, 138, ${lightningFlash * 0.35})`;
        ctx.fillRect(0, 0, w, h);
      }

      juice.draw(ctx);
      ctx.restore();

      // Top HUD
      drawBadge(ctx, safe.left + 84, safe.top + 22, `🧧 ¥${money.toLocaleString()}`, {
        bg: 'rgba(58,5,11,0.78)',
        color: '#FFD43B',
        border: '#FFD43B',
        fontSize: 18,
        h: 36,
      });
      drawBadge(ctx, w / 2 + 24, safe.top + 22, timeLeft <= 8 ? `🔥 ${Math.ceil(timeLeft)}s!` : `⏱ ${Math.ceil(timeLeft)}s`, {
        bg: timeLeft <= 8 ? 'rgba(220,38,38,0.92)' : 'rgba(58,5,11,0.78)',
        color: '#FFF3BF',
        border: timeLeft <= 8 ? '#FFD43B' : 'rgba(255,212,59,0.5)',
        fontSize: 17,
        h: 36,
      });
      soundRect = drawSoundButton(ctx, safe.right - 22, safe.top + 22, audio.muted);

      // Multiplier / Combo Pill below top clouds
      if (phase === 'play' && (combo >= 3 || player.magnetTimer > 0)) {
        const label = player.magnetTimer > 0
          ? `🎧 磁铁护盾 ${player.magnetTimer.toFixed(1)}s · ×${mult}`
          : (mult >= 5 ? `🔥 财神狂欢 ×5 (连击${combo})` : `⚡ 连击 ×${combo} · 收益×${mult}`);
        drawBadge(ctx, w / 2, safe.top + 114, label, {
          bg: mult >= 5 ? 'rgba(217,119,6,0.92)' : 'rgba(58,5,11,0.76)',
          color: '#FFFBEB',
          border: '#FFD43B',
          fontSize: 14,
          h: 28,
        });
      }

      // Compact bottom Eggy switcher chips (6 official Eggies!)
      if (phase === 'play') {
        ctx.save();
        for (const ar of avatarRects) {
          const selected = (progress.selectedEggy || 'yellow') === ar.id;
          ctx.fillStyle = selected ? 'rgba(255,212,59,0.94)' : 'rgba(43,4,9,0.72)';
          ctx.beginPath();
          ctx.arc(ar.x + ar.w / 2, ar.y + ar.h / 2, ar.w / 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = selected ? '#FFFFFF' : 'rgba(255,212,59,0.5)';
          ctx.lineWidth = selected ? 2.8 : 1.4;
          ctx.stroke();
          drawSprite(ctx, assets.getEggy(ar.id, 'pose'), ar.x + ar.w / 2, ar.y + ar.h / 2, ar.w * 0.84, ar.h * 0.84);
        }
        ctx.restore();
      }

      if (phase === 'over') {
        const tier = BADGES.find((b) => money >= b.min) || BADGES[BADGES.length - 1];
        resultBtns = drawResultCard(ctx, w, h, {
          title: '2027 预计压岁钱',
          scoreText: `¥${money.toLocaleString()}`,
          badge: tier.badge,
          subtitle: `接住红包元宝 ${caughtCount} 个 · 最高连击 ×${maxCombo}`,
          img: assets.getEggy(eggyId, 'pose'),
          accent: '#FFD43B',
          btnLabel: '再来一局',
          extraBtnLabel: '换只蛋仔再接',
        });
      }
    },
    cancel() {
      pointerDown = false;
      keyLeft = false;
      keyRight = false;
    },
  };
}
