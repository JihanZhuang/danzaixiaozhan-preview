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

const BLESSING_CHIPS = ['蛋愿暴富', '万事圆蛋', '逢考必过', '2027大吉'];
const GAME_DURATION = 45;

function segCircleHit(x1, y1, x2, y2, cx, cy, r) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.001) {
    const ex = cx - x1;
    const ey = cy - y1;
    return ex * ex + ey * ey <= r * r;
  }
  let t = ((cx - x1) * dx + (cy - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const px = x1 + t * dx;
  const py = y1 + t * dy;
  const ex = cx - px;
  const ey = cy - py;
  return ex * ex + ey * ey <= r * r;
}

function drawFirecrackerItem(ctx, x, y, r, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  // Central braided golden fuse cord
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.1);
  ctx.lineTo(0, r * 0.95);
  ctx.stroke();

  // Pair rows of red firecracker tubes
  for (let row = -1; row <= 1; row++) {
    const ry = row * r * 0.5;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * r * 0.34, ry);
      ctx.rotate(side * 0.35);
      ctx.fillStyle = '#EF233C';
      roundRectPath(ctx, -r * 0.34, -r * 0.16, r * 0.68, r * 0.32, 4);
      ctx.fill();
      ctx.fillStyle = '#FFD43B';
      ctx.fillRect(-r * 0.12, -r * 0.16, r * 0.12, r * 0.32);
      ctx.restore();
    }
  }
  // Sparkling fuse tip
  ctx.fillStyle = '#FFF3BF';
  ctx.beginPath();
  ctx.arc(0, -r * 1.15, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFireworkShellItem(ctx, x, y, r, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  // Outer glow
  const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.45);
  glow.addColorStop(0, 'rgba(255,212,59,0.55)');
  glow.addColorStop(1, 'rgba(255,89,94,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 4, 0, 0, r);
  g.addColorStop(0, '#FFF3BF');
  g.addColorStop(0.38, '#FF595E');
  g.addColorStop(1, '#9B0A1A');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Gold horizontal ribbon
  ctx.fillStyle = 'rgba(255,212,59,0.35)';
  ctx.fillRect(-r * 0.92, -r * 0.22, r * 1.84, r * 0.44);

  ctx.fillStyle = '#FFF3BF';
  ctx.font = `900 ${Math.round(r * 0.9)}px "PingFang SC", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('福', 0, 2);
  ctx.restore();
}

function drawGoldLanternItem(ctx, x, y, r, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot * 0.5);
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, r * 1.55);
  glow.addColorStop(0, 'rgba(255,232,120,0.75)');
  glow.addColorStop(1, 'rgba(255,212,59,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
  ctx.fill();

  const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 3, 0, 0, r);
  g.addColorStop(0, '#FFFBEB');
  g.addColorStop(0.5, '#FFD43B');
  g.addColorStop(1, '#D97706');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.08, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#EF233C';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.fillStyle = '#B91C1C';
  ctx.font = `900 ${Math.round(r * 0.72)}px "PingFang SC", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('×2', 0, 2);

  // Tassel
  ctx.strokeStyle = '#EF233C';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.92);
  ctx.lineTo(0, r * 1.48);
  ctx.stroke();
  ctx.restore();
}

export function createDetail(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());
  assets.preload([
    ['eggies', 'red_cheer'],
    ['eggies', 'yellow_pose'],
    ['eggies', 'pink_pose'],
    ['eggies', 'black_look'],
    ['props', 'prop_fish'],
  ]);

  const juice = createJuice();
  const GRAVITY = 860;

  let width = 390;
  let height = 844;
  let time = 0;

  let phase = 'play'; // 'play' | 'over'
  let timeLeft = GAME_DURATION;
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let slicedCount = 0;
  let selectedChip = 0;

  let soundRect = null;
  let chipRects = [];
  let resultBtns = { btnRect: null, extraRect: null };

  let slicing = false;
  let lastPt = null;
  let bladeTrail = []; // { x, y, life }
  let swipeHits = 0;
  let swipeWindow = 0;
  let swipeLastPos = { x: 195, y: 360 };
  let lastSliceSfx = 0;

  let spawnTimer = 0.65;
  let items = [];
  let halves = [];
  let skyFireworks = [];
  let eggyCheerBoost = 0;
  let eggyRecoil = 0;
  let blackPeek = { active: false, x: 195, timer: 0 };
  let frenzyAnnounced = false;

  function computeChips() {
    chipRects = [];
    const safe = bridge.getSafeRect();
    const count = BLESSING_CHIPS.length;
    const gap = 6;
    const totalW = Math.min(safe.width - 8, 366);
    const chipW = (totalW - gap * (count - 1)) / count;
    const startX = (width - totalW) / 2;
    const y = safe.top + 52;
    for (let i = 0; i < count; i++) {
      chipRects.push({
        index: i,
        label: BLESSING_CHIPS[i],
        x: startX + i * (chipW + gap),
        y,
        w: chipW,
        h: 32,
      });
    }
  }

  function spawnSkyCelebration(x, y, withText = false, big = false) {
    const palette = ['#FFD43B', '#FF595E', '#FFF3BF', '#4CC9F0', '#FF7EB6', '#8CE99A'];
    const cMain = palette[Math.floor(Math.random() * palette.length)];
    const cSub = '#FFD43B';
    const sparks = [];
    const sp = big ? 172 : 128;

    // 1. Plump Eggy-head silhouette ring sparks!
    const ringCount = big ? 38 : 28;
    for (let i = 0; i < ringCount; i++) {
      const a = (Math.PI * 2 * i) / ringCount;
      const rx = Math.cos(a) * (1.0 - 0.1 * Math.sin(a));
      const ry = Math.sin(a) * 1.08;
      sparks.push({
        x, y,
        vx: rx * sp,
        vy: ry * sp,
        color: i % 2 === 0 ? cMain : cSub,
        size: big ? 4.4 : 3.4,
      });
    }
    // 2. Signature Eggy top呆毛 antenna stem + round glowing ball!
    sparks.push({ x, y, vx: 0, vy: -sp * 1.24, color: '#FFD43B', size: big ? 4.5 : 3.5 });
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI * 2 * k) / 6;
      sparks.push({
        x, y,
        vx: Math.cos(a) * sp * 0.14,
        vy: -sp * 1.44 + Math.sin(a) * sp * 0.14,
        color: '#FFF3BF',
        size: big ? 4.2 : 3.2,
      });
    }
    // 3. Cute smiling Eggy arc eyes (^ ^) + rosy blush dots!
    for (const side of [-1, 1]) {
      for (const off of [-0.12, 0, 0.12]) {
        sparks.push({
          x, y,
          vx: (side * 0.34 + off) * sp,
          vy: (-0.18 - (off === 0 ? 0.08 : 0)) * sp,
          color: '#FFFFFF',
          size: big ? 4.6 : 3.6,
        });
      }
      // Rosy blush cheek
      sparks.push({
        x, y,
        vx: side * 0.56 * sp,
        vy: 0.08 * sp,
        color: '#FF7EB6',
        size: big ? 5.2 : 4.2,
      });
    }
    // 4. Inner golden sparkle shower
    const inner = big ? 22 : 14;
    for (let i = 0; i < inner; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 30 + Math.random() * (big ? 95 : 75);
      sparks.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, color: '#FFF3BF', size: 2.8 });
    }

    skyFireworks.push({
      x,
      y,
      sparks,
      text: withText ? BLESSING_CHIPS[selectedChip] : '',
      big,
      life: withText ? 1.55 : 1.15,
      maxLife: withText ? 1.55 : 1.15,
    });
  }

  function spawnWave() {
    const frenzy = timeLeft <= 10;
    const elapsed = GAME_DURATION - timeLeft;
    const count = frenzy ? (3 + Math.floor(Math.random() * 3)) : (2 + Math.floor(Math.random() * (elapsed > 15 ? 3 : 2)));

    audio.play('rocket', frenzy ? 0.32 : 0.22, 0.96 + Math.random() * 0.22);

    let hasFish = false;
    for (let i = 0; i < count; i++) {
      const margin = 52;
      const x = margin + Math.random() * Math.max(60, width - margin * 2);
      const targetPeakY = height * (0.20 + Math.random() * 0.24);
      const startY = height - 68;
      const climb = Math.max(260, startY - targetPeakY);
      const vy = -Math.sqrt(2 * GRAVITY * climb);
      const vx = ((width * 0.5 - x) * (0.35 + Math.random() * 0.45)) + (Math.random() - 0.5) * 90;

      const r = Math.random();
      let type = 'cracker';
      if (!hasFish && !frenzy && r < 0.16 && elapsed > 3) {
        type = 'fish';
        hasFish = true;
        blackPeek = { active: true, x, timer: 1.05 };
      } else if (r < 0.30) {
        type = 'lantern';
      } else if (r < 0.64) {
        type = 'shell';
      } else {
        type = 'cracker';
      }

      items.push({
        type,
        x,
        y: startY + i * 26,
        vx,
        vy,
        r: type === 'shell' ? 32 : (type === 'fish' ? 32 : 30),
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 4.5,
        sliced: false,
      });
    }
  }

  function sliceItem(it, slashAngle) {
    it.sliced = true;

    if (it.type === 'fish') {
      combo = 0;
      swipeHits = 0;
      score = Math.max(0, score - 50);
      eggyRecoil = 0.7;
      audio.play('fish_slap', 0.85);
      audio.play('fail', 0.65);
      juice.addShake(15);
      juice.burst(it.x, it.y, 20, ['#84CC16', '#A855F7', '#4B5563', '#D9F99D'], 260, 8);
      juice.floatText(it.x, it.y - 18, '🐟 切到臭咸鱼! -50', '#BEF264', 24);
      return;
    }

    slicedCount++;
    combo++;
    maxCombo = Math.max(maxCombo, combo);
    swipeHits++;
    swipeWindow = 0.2;
    swipeLastPos = { x: it.x, y: it.y };
    eggyCheerBoost = Math.min(1.4, eggyCheerBoost + 0.55);

    // Split visual halves flying apart
    const nx = Math.cos(slashAngle + Math.PI / 2);
    const ny = Math.sin(slashAngle + Math.PI / 2);
    for (const side of [-1, 1]) {
      halves.push({
        type: it.type,
        x: it.x + nx * side * 10,
        y: it.y + ny * side * 10,
        vx: it.vx + nx * side * 145,
        vy: it.vy - 60 + ny * side * 80,
        rot: it.rot,
        vrot: side * 8.5,
        r: it.r * 0.68,
        side,
        life: 0.75,
      });
    }

    if (it.type === 'cracker') {
      const pts = 30;
      score += pts;
      audio.play('slice', 0.65);
      audio.play('crack', 0.72, 0.95 + Math.random() * 0.25);
      juice.burst(it.x, it.y, 16, ['#EF233C', '#FFD43B', '#FFF3BF'], 280, 6);
      juice.floatText(it.x, it.y - 16, `🧨 +${pts}`, '#FFF3BF', 22);
    } else if (it.type === 'shell') {
      const pts = 60;
      score += pts;
      audio.play('firework', 0.8);
      juice.addShake(8);
      juice.ring(it.x, it.y, 105, '#FFD43B');
      spawnSkyCelebration(it.x, Math.min(it.y, height * 0.54), true, false);
      juice.floatText(it.x, it.y - 20, `🎆 +${pts}`, '#FFD43B', 25);
    } else if (it.type === 'lantern') {
      const pts = 100;
      score += pts;
      audio.play('coin', 0.8);
      audio.play('combo', 0.65);
      audio.play('giggle', 0.48, 1.08);
      juice.addShake(6);
      juice.burst(it.x, it.y, 22, ['#FFD43B', '#FFF3BF', '#FF922B', '#EF233C'], 310, 7);
      juice.ring(it.x, it.y, 92, '#FFD43B');
      juice.floatText(it.x, it.y - 20, `🏮 福灯双倍 +${pts}!`, '#FFD43B', 25);
    }
  }

  function flushSwipeCombo() {
    if (swipeHits >= 3) {
      const bonus = swipeHits * 45;
      score += bonus;
      eggyCheerBoost = 1.6;
      audio.play('firework', 0.88);
      audio.play('combo', 0.82);
      juice.addShake(14);
      spawnSkyCelebration(
        Math.max(85, Math.min(width - 85, swipeLastPos.x)),
        Math.max(175, Math.min(height * 0.45, swipeLastPos.y)),
        true,
        true
      );
      juice.floatText(width * 0.5, Math.max(165, swipeLastPos.y - 36), `⚡ ${swipeHits}连切暴击! +${bonus}`, '#FFD43B', 30);
    }
    swipeHits = 0;
  }

  function resetGame() {
    phase = 'play';
    timeLeft = GAME_DURATION;
    score = 0;
    combo = 0;
    maxCombo = 0;
    slicedCount = 0;
    items = [];
    halves = [];
    skyFireworks = [];
    bladeTrail = [];
    swipeHits = 0;
    swipeWindow = 0;
    spawnTimer = 0.45;
    eggyCheerBoost = 0;
    eggyRecoil = 0;
    frenzyAnnounced = false;
    blackPeek = { active: false, x: width * 0.5, timer: 0 };
    juice.clear();
  }

  return {
    playable() { return true; },
    layout(w, h) {
      const first = chipRects.length === 0;
      width = w;
      height = h;
      computeChips();
      if (first) resetGame();
    },
    restart() {
      resetGame();
    },
    update(dt) {
      time += dt;
      juice.update(dt);

      if (eggyCheerBoost > 0) eggyCheerBoost = Math.max(0, eggyCheerBoost - dt * 2.2);
      if (eggyRecoil > 0) eggyRecoil = Math.max(0, eggyRecoil - dt * 1.8);
      if (blackPeek.active) {
        blackPeek.timer -= dt;
        if (blackPeek.timer <= 0) blackPeek.active = false;
      }

      // Fade blade trail
      for (let i = bladeTrail.length - 1; i >= 0; i--) {
        bladeTrail[i].life -= dt;
        if (bladeTrail[i].life <= 0) bladeTrail.splice(i, 1);
      }

      // Swipe combo window flush
      if (swipeWindow > 0) {
        swipeWindow -= dt;
        if (swipeWindow <= 0) flushSwipeCombo();
      }

      // Update sky fireworks
      for (let i = skyFireworks.length - 1; i >= 0; i--) {
        const fw = skyFireworks[i];
        fw.life -= dt;
        if (fw.life <= 0) { skyFireworks.splice(i, 1); continue; }
        for (const s of fw.sparks) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vx *= 0.96;
          s.vy = s.vy * 0.96 + 75 * dt;
        }
      }

      // Update sliced halves
      for (let i = halves.length - 1; i >= 0; i--) {
        const hf = halves[i];
        hf.life -= dt;
        if (hf.life <= 0) { halves.splice(i, 1); continue; }
        hf.vy += GRAVITY * dt;
        hf.x += hf.vx * dt;
        hf.y += hf.vy * dt;
        hf.rot += hf.vrot * dt;
      }

      if (phase !== 'play') return;

      timeLeft = Math.max(0, timeLeft - dt);
      if (timeLeft <= 10 && !frenzyAnnounced) {
        frenzyAnnounced = true;
        audio.play('rocket', 0.72, 1.08);
        audio.play('firework', 0.85);
        spawnSkyCelebration(width * 0.5, height * 0.30, true, true);
        juice.addShake(11);
        juice.floatText(width * 0.5, height * 0.24, '🎇 最后10秒 · 万箭齐发狂欢!', '#FFD43B', 26);
      }
      if (timeLeft <= 0) {
        flushSwipeCombo();
        phase = 'over';
        progress.score = score;
        audio.play('win', 0.85);
        spawnSkyCelebration(width * 0.3, height * 0.28, false, true);
        spawnSkyCelebration(width * 0.7, height * 0.25, true, true);
        return;
      }

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnWave();
        const frenzy = timeLeft <= 10;
        spawnTimer = frenzy ? (0.68 + Math.random() * 0.35) : (1.1 + Math.random() * 0.55);
      }

      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.vy += GRAVITY * dt;
        it.x += it.vx * dt;
        it.y += it.vy * dt;
        it.rot += it.vrot * dt;
        // Soft bounce off side edges so items stay inside vertical viewport
        if (it.x < 34) { it.x = 34; it.vx = Math.abs(it.vx) * 0.7; }
        if (it.x > width - 34) { it.x = width - 34; it.vx = -Math.abs(it.vx) * 0.7; }
        if (it.sliced || it.y > height + 90) {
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
          }
          return;
        }
        // Preset blessing chip selector (ZERO text input!)
        for (const chip of chipRects) {
          if (hitRect(pt, chip)) {
            selectedChip = chip.index;
            audio.play('click', 0.7);
            juice.burst(chip.x + chip.w / 2, chip.y + chip.h / 2, 10, ['#FFD43B', '#FFF3BF'], 160, 4.5);
            juice.floatText(width * 0.5, chip.y + chip.h + 24, `🎆 烟花祝福已切为「${chip.label}」`, '#FFD43B', 19);
            return;
          }
        }
        slicing = true;
        lastPt = { x: pt.x, y: pt.y };
        bladeTrail.push({ x: pt.x, y: pt.y, life: 0.22 });

        // Also allow quick tap directly on an item to slice it cleanly
        for (const it of items) {
          if (!it.sliced && segCircleHit(pt.x, pt.y, pt.x, pt.y, it.x, it.y, it.r + 14)) {
            sliceItem(it, -0.5);
          }
        }
      } else if (type === 'pointermove') {
        if (!slicing || phase !== 'play') return;
        const prev = lastPt || pt;
        const dx = pt.x - prev.x;
        const dy = pt.y - prev.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 3) {
          bladeTrail.push({ x: pt.x, y: pt.y, life: 0.22 });
          if (bladeTrail.length > 26) bladeTrail.shift();
          if (dist > 28 && time - lastSliceSfx > 0.16) {
            lastSliceSfx = time;
            audio.play('slice', 0.35, 1.05 + Math.random() * 0.25);
          }
          const angle = Math.atan2(dy, dx);
          for (const it of items) {
            if (!it.sliced && segCircleHit(prev.x, prev.y, pt.x, pt.y, it.x, it.y, it.r + 14)) {
              sliceItem(it, angle);
            }
          }
          lastPt = { x: pt.x, y: pt.y };
        }
      } else if (type === 'pointerup' || type === 'pointercancel') {
        if (slicing) flushSwipeCombo();
        slicing = false;
        lastPt = null;
      }
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const frenzy = phase === 'play' && timeLeft <= 10;

      ctx.save();
      juice.applyShake(ctx);

      // Festive night sky over Eggy Island
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, frenzy ? '#28052A' : '#11041E');
      sky.addColorStop(0.58, frenzy ? '#5A0C22' : '#3A071E');
      sky.addColorStop(1, '#75101E');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Crescent moon & stars
      ctx.save();
      ctx.fillStyle = 'rgba(255,243,191,0.22)';
      ctx.beginPath();
      ctx.arc(w * 0.82, safe.top + 132, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFE066';
      ctx.beginPath();
      ctx.arc(w * 0.82, safe.top + 132, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = frenzy ? '#3B0827' : '#21051E';
      ctx.beginPath();
      ctx.arc(w * 0.82 + 9, safe.top + 126, 20, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 28; i++) {
        const sx = (i * 83.7 + 15) % w;
        const sy = (i * 109.3 + 60) % (h * 0.72);
        const tw = 0.25 + 0.65 * Math.abs(Math.sin(time * 2.5 + i));
        ctx.fillStyle = `rgba(255,243,191,${tw})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.3 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Sky Fireworks (Eggy outline + giant glowing chosen blessing slogan!)
      for (const fw of skyFireworks) {
        const a = Math.max(0, fw.life / fw.maxLife);
        ctx.save();
        for (const s of fw.sparks) {
          ctx.globalAlpha = a;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * (0.4 + a * 0.7), 0, Math.PI * 2);
          ctx.fill();
        }
        if (fw.text) {
          const pop = 1 + Math.max(0, (a - 0.72) * 1.4);
          ctx.globalAlpha = Math.min(1, a * 1.5);
          ctx.translate(fw.x, fw.y);
          ctx.scale(pop, pop);
          ctx.font = `900 ${fw.big ? 40 : 31}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 7;
          ctx.strokeStyle = 'rgba(155,10,26,0.92)';
          ctx.strokeText(fw.text, 0, 0);
          ctx.fillStyle = '#FFD43B';
          ctx.fillText(fw.text, 0, 0);
        }
        ctx.restore();
      }

      // Eggy Island New Year Rooftops at bottom
      const roofY = h - 78;
      // Peeking black Eggy tossing salted fish!
      if (blackPeek.active) {
        const peekProg = Math.sin(Math.min(1, blackPeek.timer / 1.05) * Math.PI);
        const px = Math.max(56, Math.min(w - 56, blackPeek.x));
        drawSprite(ctx, assets.getEggy('black', 'look'), px, roofY + 18 - peekProg * 54, 78, 78, {
          rot: Math.sin(time * 14) * 0.12,
        });
      }

      ctx.save();
      ctx.fillStyle = '#2B040E';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, roofY + 12);
      ctx.quadraticCurveTo(w * 0.16, roofY - 12, w * 0.34, roofY + 14);
      ctx.quadraticCurveTo(w * 0.5, roofY - 18, w * 0.66, roofY + 14);
      ctx.quadraticCurveTo(w * 0.84, roofY - 12, w, roofY + 12);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,212,59,0.55)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Cheering rooftop Eggies!
      const cheerAmp = 8 + eggyCheerBoost * 24;
      const bounce1 = Math.abs(Math.sin(time * 5.2)) * cheerAmp;
      const bounce2 = Math.abs(Math.sin(time * 5.2 + 1.1)) * cheerAmp;
      const bounce3 = Math.abs(Math.sin(time * 5.2 + 2.2)) * cheerAmp;
      const recoilRot = eggyRecoil > 0 ? Math.sin(time * 32) * 0.25 : 0;
      drawSprite(ctx, assets.getEggy('yellow', 'pose'), w * 0.2, h - 42 - bounce1 * 0.8, 78, 78, { rot: recoilRot });
      drawSprite(ctx, assets.getEggy('red', 'pose'), w * 0.5, h - 46 - bounce2, 92, 92, { rot: -recoilRot });
      drawSprite(ctx, assets.getEggy('pink', 'pose'), w * 0.8, h - 42 - bounce3 * 0.8, 78, 78, { rot: recoilRot });
      ctx.restore();

      // Sliced tumbling halves
      for (const hf of halves) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, hf.life / 0.75);
        ctx.translate(hf.x, hf.y);
        ctx.rotate(hf.rot);
        ctx.fillStyle = hf.type === 'lantern' ? '#FFD43B' : '#EF233C';
        ctx.beginPath();
        ctx.arc(0, 0, hf.r, hf.side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, hf.side < 0 ? Math.PI * 1.5 : Math.PI * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      // Flying arcing items
      const fishImg = assets.getProp('prop_fish');
      for (const it of items) {
        if (it.sliced) continue;
        if (it.type === 'cracker') {
          drawFirecrackerItem(ctx, it.x, it.y, it.r, it.rot);
        } else if (it.type === 'shell') {
          drawFireworkShellItem(ctx, it.x, it.y, it.r, it.rot);
        } else if (it.type === 'lantern') {
          drawGoldLanternItem(ctx, it.x, it.y, it.r, it.rot);
        } else if (it.type === 'fish') {
          ctx.save();
          ctx.strokeStyle = 'rgba(163,230,53,0.75)';
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.arc(it.x, it.y, it.r + 6, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          drawSprite(ctx, fishImg, it.x, it.y, it.r * 2.35, it.r * 2.35, { rot: it.rot });
          ctx.restore();
        }
      }

      // Glowing golden-crimson spark blade ribbon
      if (bladeTrail.length >= 2) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < bladeTrail.length; i++) {
          const p0 = bladeTrail[i - 1];
          const p1 = bladeTrail[i];
          const frac = Math.max(0, p1.life / 0.22);
          // Outer golden-red glow
          ctx.strokeStyle = `rgba(255, 146, 43, ${frac * 0.7})`;
          ctx.lineWidth = 14 * frac;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
          // Bright white-gold core
          ctx.strokeStyle = `rgba(255, 251, 235, ${frac})`;
          ctx.lineWidth = 5.5 * frac;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      juice.draw(ctx);
      ctx.restore();

      // Top HUD: Score, Timer, Sound
      drawBadge(ctx, safe.left + 72, safe.top + 22, `🎆 ${score.toLocaleString()}`, {
        bg: 'rgba(20,5,31,0.72)',
        color: '#FFD43B',
        border: '#FFD43B',
        fontSize: 18,
        h: 36,
      });
      drawBadge(ctx, w / 2, safe.top + 22, frenzy ? `🔥 ${Math.ceil(timeLeft)}s 狂欢!` : `⏱ ${Math.ceil(timeLeft)}s`, {
        bg: frenzy ? 'rgba(220,38,38,0.85)' : 'rgba(20,5,31,0.72)',
        color: frenzy ? '#FFF3BF' : '#FFFFFF',
        border: frenzy ? '#FFD43B' : 'rgba(255,255,255,0.35)',
        fontSize: 17,
        h: 36,
      });
      soundRect = drawSoundButton(ctx, safe.right - 22, safe.top + 22, audio.muted);

      // 4 Preset Clickable New Year Blessing Chips (ZERO text input!)
      ctx.save();
      for (const chip of chipRects) {
        const active = chip.index === selectedChip;
        ctx.fillStyle = active ? '#FFD43B' : 'rgba(43, 6, 22, 0.74)';
        roundRectPath(ctx, chip.x, chip.y, chip.w, chip.h, 16);
        ctx.fill();
        ctx.strokeStyle = active ? '#FFFBEB' : 'rgba(255,212,59,0.5)';
        ctx.lineWidth = active ? 2.4 : 1.4;
        ctx.stroke();

        ctx.fillStyle = active ? '#5A0812' : '#FFF3BF';
        ctx.font = `900 ${chip.w < 78 ? 12 : 13}px "PingFang SC", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(chip.label, chip.x + chip.w / 2, chip.y + chip.h / 2 + 1);
      }
      ctx.restore();

      // Subtle combo indicator
      if (combo >= 3 && phase === 'play') {
        drawBadge(ctx, w / 2, safe.top + 104, `⚡ 连切 ×${combo}`, {
          bg: 'rgba(220,38,38,0.78)',
          color: '#FFD43B',
          border: '#FFD43B',
          fontSize: 15,
          h: 28,
        });
      }

      if (phase === 'over') {
        const rank = score >= 1800 ? '烟花刀神' : (score >= 1000 ? '爆竹大师' : '新春烟花王');
        resultBtns = drawResultCard(ctx, w, h, {
          title: '新春烟花秀圆满落幕',
          scoreText: `${score.toLocaleString()} 分`,
          badge: `🎆 ${BLESSING_CHIPS[selectedChip]} · ${rank}`,
          subtitle: `最高连切 ×${maxCombo} · 点燃鞭炮礼花 ${slicedCount} 枚`,
          img: assets.getEggy('red', 'pose'),
          accent: '#FFD43B',
          btnLabel: '再来一局',
        });
      }
    },
    cancel() {
      slicing = false;
      lastPt = null;
    },
  };
}
