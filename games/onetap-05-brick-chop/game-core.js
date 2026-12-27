/**
 * Shared manga impact-frame & domino brick-shatter engine for 《一掌劈穿：20 块红砖暴击》.
 * Strictly 1-tap strike: hits sweet spot -> B&W manga impact frame + 20-brick cascading shatter;
 * whiffs -> cartoon swollen red bun hand!
 */
import {
  drawCachedBg, roundRectPath, fillFittedText, drawBadge, createJuice,
} from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const MATERIALS = [
  { id: 'brick', name: '🧱 20 块实心红砖', count: 20, col1: '#DC2626', col2: '#991B1B', hi: '#FCA5A5', shard: '#EF4444' },
  { id: 'ice', name: '🧊 18 块千年坚冰', count: 18, col1: '#38BDF8', col2: '#0284C7', hi: '#E0F2FE', shard: '#7DD3FC' },
  { id: 'granite', name: '🪨 16 块花岗石板', count: 16, col1: '#64748B', col2: '#334155', hi: '#CBD5E1', shard: '#94A3B8' },
  { id: 'gold', name: '🏆 20 块精钢金砖', count: 20, col1: '#EAB308', col2: '#A16207', hi: '#FEF08A', shard: '#FACC15' },
];

export function createBrickChopCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'karate_boom', 'stone_crack', 'ouch_bonk', 'jade_jackpot', 'base:click',
  ]);
  const juice = createJuice();

  let t = 0;
  let roundNum = 0;
  let mat = MATERIALS[0];
  let phase = 'aim'; // 'aim' | 'impact' | 'shatter' | 'result'
  let phaseT = 0;

  let power = 0.2; // 0..1 surging oscilloscope bar
  let powerDir = 1;
  let powerSpeed = 2.15;
  let sweetTop = 0.96;
  let sweetBot = 0.86;
  let lockedPower = 0;
  let targetBreak = 0;
  let brokenCount = 0;
  let isCrit = false;
  let isSwollen = false;
  let impactFlash = 0;

  let bestBroken = 0;
  let fullClears = 0;
  let outcome = null;

  const bricks = []; // { broken, splitX, rot, vy }
  const shards = [];

  function startRound() {
    roundNum++;
    mat = MATERIALS[(roundNum - 1) % MATERIALS.length];
    phase = 'aim';
    phaseT = 0;
    power = 0.15;
    powerDir = 1;
    powerSpeed = isFeed ? 1.85 : Math.min(3.35, 2.05 + (roundNum - 1) * 0.14);
    sweetTop = 0.96;
    sweetBot = isFeed ? 0.82 : Math.max(0.84, 0.89 - (roundNum - 1) * 0.008);
    lockedPower = 0;
    targetBreak = 0;
    brokenCount = 0;
    isCrit = false;
    isSwollen = false;
    impactFlash = 0;
    outcome = null;
    shards.length = 0;

    bricks.length = 0;
    for (let i = 0; i < mat.count; i++) {
      bricks.push({ broken: false, split: 0, rot: 0 });
    }
  }

  function emitShards(x, y, count = 8) {
    for (let i = 0; i < count; i++) {
      if (shards.length >= 52) break;
      const side = i % 2 === 0 ? -1 : 1;
      shards.push({
        x: x + side * (8 + Math.random() * 18),
        y: y + (Math.random() - 0.5) * 8,
        vx: side * (95 + Math.random() * 190),
        vy: -70 - Math.random() * 130,
        rot: Math.random() * 6.28,
        vrot: side * (6 + Math.random() * 10),
        w: 7 + Math.random() * 7,
        h: 4 + Math.random() * 5,
        col: i % 3 === 0 ? mat.hi : mat.shard,
        life: 0.65 + Math.random() * 0.35,
      });
    }
  }

  function evaluateStrike() {
    lockedPower = power;
    if (lockedPower >= sweetBot && lockedPower <= sweetTop + 0.04) {
      isCrit = true;
      targetBreak = mat.count;
    } else if (lockedPower < 0.36) {
      isSwollen = true;
      targetBreak = 0;
    } else {
      // Proportional break based on proximity to sweet center
      const center = (sweetBot + sweetTop) * 0.5;
      const dist = Math.abs(lockedPower - center);
      const ratio = Math.max(0.15, Math.min(0.92, 1 - dist * 1.45));
      targetBreak = Math.max(2, Math.min(mat.count - 1, Math.round(mat.count * ratio)));
    }

    if (!isFeed) {
      if (targetBreak > bestBroken) bestBroken = targetBreak;
      if (targetBreak === mat.count) fullClears++;
    }

    if (isCrit) {
      outcome = {
        kind: 'crit',
        headline: '⚡ 宗师暴击 · 穿石裂木！',
        bigValue: `${mat.count} / ${mat.count} 全穿!`,
        sub: '连底下石桌都震裂了！全武馆起立抱拳！',
        bg: 'rgba(15, 23, 42, 0.96)',
        border: '#FACC15',
        valCol: '#FEF08A',
      };
    } else if (isSwollen) {
      outcome = {
        kind: 'fail',
        headline: '😭 没蓄上力 · 手肿成红馒头！',
        bigValue: `0 / ${mat.count} 块`,
        sub: '“啪！”一声脆响，砖头纹丝不动，手掌先肿了！',
        bg: 'rgba(153, 27, 27, 0.95)',
        border: '#F87171',
        valCol: '#FECACA',
      };
    } else if (targetBreak >= mat.count - 3) {
      outcome = {
        kind: 'close',
        headline: `🔥 就差 ${mat.count - targetBreak} 块全穿！`,
        bigValue: `${targetBreak} / ${mat.count} 块`,
        sub: '差一丝就能踩进白金暴击线！再劈一掌！',
        bg: 'rgba(180, 83, 9, 0.95)',
        border: '#FBBF24',
        valCol: '#FEF08A',
      };
    } else {
      outcome = {
        kind: 'partial',
        headline: '🥋 功力还行 · 劈断一半',
        bigValue: `${targetBreak} / ${mat.count} 块`,
        sub: '看准顶部发光白金线瞬间落掌，体验全穿爽感！',
        bg: 'rgba(30, 58, 138, 0.94)',
        border: '#60A5FA',
        valCol: '#DBEAFE',
      };
    }
  }

  function triggerTap() {
    audio.unlock();
    if (phase === 'aim') {
      evaluateStrike();
      phase = 'impact';
      phaseT = 0;
      impactFlash = isCrit ? 1.0 : 0.35;
      if (isSwollen) {
        audio.play('ouch_bonk', 0.88, 1.0);
        juice.punch(6, 1, 0, 0);
      } else {
        audio.play('karate_boom', isCrit ? 0.95 : 0.72, isCrit ? 1.0 : 1.15);
        juice.punch(isCrit ? 12 : 7, 0, 1, isCrit ? 0.035 : 0.01);
      }
      return true;
    }
    if (phase === 'result' && phaseT >= 0.42) {
      audio.play('base:click', 0.55, 1.12);
      startRound();
      return true;
    }
    return false;
  }

  function update(dt, layout) {
    t += dt;
    juice.update(dt);

    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 520 * dt;
      s.rot += s.vrot * dt;
      s.life -= dt;
      if (s.life <= 0) shards.splice(i, 1);
    }

    if (phase === 'aim') {
      // Non-linear dramatic pulse near top!
      const speedBoost = 0.72 + power * 0.72;
      power += powerDir * powerSpeed * speedBoost * dt;
      if (power >= 1.0) { power = 1.0; powerDir = -1; }
      else if (power <= 0.04) { power = 0.04; powerDir = 1; }
    } else if (phase === 'impact') {
      phaseT += dt;
      const holdDur = isCrit ? 0.19 : 0.08;
      if (phaseT >= holdDur) {
        impactFlash = 0;
        if (targetBreak === 0) {
          phase = 'result';
          phaseT = 0;
        } else {
          phase = 'shatter';
          phaseT = 0;
        }
      }
    } else if (phase === 'shatter') {
      phaseT += dt;
      const cascadeDur = Math.max(0.28, targetBreak * 0.032);
      const wantBroken = Math.min(targetBreak, Math.ceil((phaseT / cascadeDur) * targetBreak));
      while (brokenCount < wantBroken) {
        bricks[brokenCount].broken = true;
        if (layout) {
          const by = layout.stackTopY + brokenCount * layout.brickPitch;
          emitShards(layout.stackCx, by, isCrit ? 4 : 2);
        }
        if (brokenCount % 3 === 0) audio.play('stone_crack', 0.55, 0.95 + brokenCount * 0.03);
        brokenCount++;
      }
      for (let i = 0; i < brokenCount; i++) {
        bricks[i].split = Math.min(48, bricks[i].split + 240 * dt);
        bricks[i].rot = Math.min(0.42, bricks[i].rot + 2.2 * dt);
      }
      if (phaseT >= cascadeDur + 0.35) {
        phase = 'result';
        phaseT = 0;
        if (isCrit) {
          audio.play('jade_jackpot', 0.85, 1.05);
          if (layout) juice.burst(layout.stackCx, layout.stackBotY - 60, 32, ['#FACC15', '#EF4444', '#FFFFFF', '#FB923C'], 250, 5.5);
        }
      }
    } else if (phase === 'result') {
      phaseT += dt;
      for (let i = 0; i < brokenCount; i++) {
        bricks[i].split = Math.min(54, bricks[i].split + 90 * dt);
      }
    }
  }

  function drawHand(ctx, cx, y) {
    ctx.save();
    ctx.translate(cx, y);
    if (isSwollen && phase === 'result') {
      // Hilarious cartoon swollen red bun hand with orbiting stars!
      const throb = 1 + Math.sin(t * 14) * 0.08;
      ctx.scale(throb, throb);
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#991B1B';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#FCA5A5';
      ctx.beginPath();
      ctx.ellipse(-10, -10, 9, 6, -0.4, 0, Math.PI * 2);
      ctx.fill();
      // Orbiting pain stars
      for (let s = 0; s < 3; s++) {
        const a = t * 5 + s * 2.09;
        fillFittedText(ctx, '★', Math.cos(a) * 44, -22 + Math.sin(a) * 12, 20, 16, {
          weight: 900,
          color: '#FACC15',
          strokeColor: '#991B1B',
          strokeWidth: 2.5,
        });
      }
      ctx.restore();
      return;
    }

    // Crisp martial-arts chop palm + white karate gi cuff!
    const vib = phase === 'aim' ? Math.sin(t * 36) * (1 + power * 3) : 0;
    ctx.translate(vib, 0);
    // Golden chi aura when power is inside sweet spot!
    if (phase === 'aim' && power >= sweetBot) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.fill();
    }
    // White dojo sleeve cuff
    ctx.fillStyle = '#F8FAFC';
    roundRectPath(ctx, -16, -68, 32, 34, 6);
    ctx.fill();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // Red karate wristband
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(-15, -38, 30, 8);
    // Stylized chopping hand silhouette
    ctx.fillStyle = '#FDBA74';
    roundRectPath(ctx, -18, -30, 36, 42, 12);
    ctx.fill();
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Knuckle ridge lines
    ctx.strokeStyle = '#9A3412';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, -24); ctx.lineTo(-6, 6);
    ctx.moveTo(4, -24); ctx.lineTo(4, 6);
    ctx.stroke();
    ctx.restore();
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const stackCx = cx - 28;
    const stackBotY = opts.stackBotY ?? (safe.bottom - 122);
    const brickW = 148;
    const brickH = 11;
    const brickPitch = 12.2;
    const stackH = mat.count * brickPitch;
    const stackTopY = stackBotY - stackH;
    const layout = { stackCx, stackTopY, stackBotY, brickPitch };

    // DRAMATIC B&W MANGA IMPACT FRAME ON CRIT!!
    if (impactFlash > 0.5) {
      ctx.fillStyle = '#0B0F19';
      ctx.fillRect(0, 0, w, h);
      // Bold white comic speed-lines radiating from impact point!
      ctx.strokeStyle = '#FFFFFF';
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        ctx.lineWidth = (i % 3 === 0) ? 5 : 2.2;
        ctx.beginPath();
        ctx.moveTo(stackCx + Math.cos(a) * 32, stackTopY + Math.sin(a) * 32);
        ctx.lineTo(stackCx + Math.cos(a) * 480, stackTopY + Math.sin(a) * 480);
        ctx.stroke();
      }
      fillFittedText(ctx, '破！！', stackCx, stackTopY - 24, 220, 74, {
        weight: 900,
        color: '#FEF08A',
        strokeColor: '#000000',
        strokeWidth: 8,
      });
      return layout;
    }

    // Warm sunlit dojo courtyard background!
    drawCachedBg(ctx, w, h, '#FEFCE8', '#FEF08A', '#FEF9C3');

    // Rising crimson dojo sun emblem behind stack
    ctx.fillStyle = 'rgba(220, 38, 38, 0.14)';
    ctx.beginPath();
    ctx.arc(stackCx, stackTopY + 60, 128, 0, Math.PI * 2);
    ctx.fill();

    // Timber dojo floor
    ctx.fillStyle = '#B45309';
    ctx.fillRect(0, stackBotY + 26, w, h - (stackBotY + 26));
    ctx.fillStyle = '#78350F';
    ctx.fillRect(0, stackBotY + 26, w, 5);

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 2 Stone pedestal support blocks beneath the brick stack!
    ctx.fillStyle = '#475569';
    roundRectPath(ctx, stackCx - brickW * 0.5 - 6, stackBotY, 34, 28, 4);
    ctx.fill();
    roundRectPath(ctx, stackCx + brickW * 0.5 - 28, stackBotY, 34, 28, 4);
    ctx.fill();
    if (isCrit && phase === 'result') {
      // Cracked floor line under pedestal!
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(stackCx, stackBotY + 26);
      ctx.lineTo(stackCx - 24, stackBotY + 48);
      ctx.moveTo(stackCx, stackBotY + 26);
      ctx.lineTo(stackCx + 30, stackBotY + 52);
      ctx.stroke();
    }

    // Stacked Bricks (each splits cleanly into left & right halves as the shockwave travels down!)
    for (let i = mat.count - 1; i >= 0; i--) {
      const b = bricks[i];
      const by = stackTopY + i * brickPitch;
      if (!b.broken) {
        ctx.fillStyle = mat.col1;
        roundRectPath(ctx, stackCx - brickW * 0.5, by, brickW, brickH, 2.5);
        ctx.fill();
        ctx.fillStyle = mat.hi;
        ctx.fillRect(stackCx - brickW * 0.5 + 3, by + 1.5, brickW - 6, 2.2);
        ctx.strokeStyle = mat.col2;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else {
        const hw = brickW * 0.5 - 2;
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(stackCx + side * (hw * 0.5 + b.split), by + brickH * 0.5 + b.split * 0.28);
          ctx.rotate(side * b.rot);
          ctx.fillStyle = mat.col1;
          ctx.fillRect(-hw * 0.5, -brickH * 0.5, hw, brickH);
          ctx.strokeStyle = mat.col2;
          ctx.lineWidth = 1.2;
          ctx.strokeRect(-hw * 0.5, -brickH * 0.5, hw, brickH);
          ctx.restore();
        }
      }
    }

    // Martial Artist Chop Hand!
    let handY = stackTopY - 46 - Math.sin(t * 7) * 5;
    if (phase === 'impact') handY = stackTopY - 4;
    else if (phase === 'shatter') handY = stackTopY + Math.min(brokenCount, mat.count - 1) * brickPitch - 6;
    else if (phase === 'result') handY = isSwollen ? (stackTopY - 44) : (stackTopY + Math.min(brokenCount, mat.count) * brickPitch - 10);
    drawHand(ctx, stackCx, handY);

    // Vertical Power Oscilloscope Gauge on the right!
    const gx = Math.min(w - 52, stackCx + brickW * 0.5 + 48);
    const gTop = stackTopY - 26;
    const gH = stackH + 28;
    const gw = 28;

    ctx.fillStyle = '#0F172A';
    roundRectPath(ctx, gx - gw * 0.5, gTop, gw, gH, 14);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Glowing White-Gold MAX Sweet Spot Zone!
    const swY0 = gTop + (1 - sweetTop) * gH;
    const swY1 = gTop + (1 - sweetBot) * gH;
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(gx - gw * 0.5 + 3, swY0, gw - 6, Math.max(10, swY1 - swY0));
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(gx - gw * 0.5 + 5, (swY0 + swY1) * 0.5 - 2, gw - 10, 4);
    fillFittedText(ctx, 'MAX', gx, swY0 - 11, 44, 10.5, {
      weight: 900,
      color: '#B45309',
    });

    // Live filled power level
    const curP = phase === 'aim' ? power : lockedPower;
    const fillH = Math.max(6, curP * (gH - 6));
    const pCol = curP >= sweetBot ? '#FEF08A' : (curP >= 0.45 ? '#F97316' : '#EF4444');
    ctx.fillStyle = pCol;
    roundRectPath(ctx, gx - gw * 0.5 + 4, gTop + gH - 3 - fillH, gw - 8, fillH, 10);
    ctx.fill();

    // Crisp horizontal pointer needle
    const ny = gTop + (1 - curP) * gH;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gx - gw * 0.5 - 10, ny);
    ctx.lineTo(gx - gw * 0.5 + 3, ny - 6);
    ctx.lineTo(gx - gw * 0.5 + 3, ny + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Flying brick shards
    for (let i = 0; i < shards.length; i++) {
      const s = shards[i];
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.fillStyle = s.col;
      ctx.fillRect(-s.w * 0.5, -s.h * 0.5, s.w, s.h);
      ctx.restore();
    }

    // Live Shatter Counter during cascade!
    if (phase === 'shatter' && brokenCount > 0) {
      fillFittedText(ctx, `${brokenCount} 块!`, stackCx, stackTopY - 26, 140, 34, {
        weight: 900,
        color: '#FEF08A',
        strokeColor: '#991B1B',
        strokeWidth: 5,
      });
    }

    juice.draw(ctx);
    ctx.restore();

    // Material tag pill
    drawBadge(ctx, cx, stackBotY + 46, `${mat.name} · 踩中顶部白金线全穿！`, {
      bg: 'rgba(120, 53, 15, 0.90)',
      color: '#FEF3C7',
      border: '#F59E0B',
      fontSize: 11.8,
      h: 26,
      padX: 11,
    });

    // Result Banner cleanly placed in upper courtyard so shattered bricks / swollen hand stay 100% visible!
    if (phase === 'result' && outcome) {
      const cardW = Math.min(w - 30, 336);
      const cardY = safe.top + 52;
      ctx.fillStyle = outcome.bg;
      roundRectPath(ctx, cx - cardW * 0.5, cardY, cardW, 110, 16);
      ctx.fill();
      ctx.strokeStyle = outcome.border;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      fillFittedText(ctx, outcome.headline, cx, cardY + 25, cardW - 22, 15.8, {
        weight: 900,
        color: '#FFFFFF',
      });
      fillFittedText(ctx, outcome.bigValue, cx, cardY + 60, cardW - 22, 29, {
        weight: 900,
        color: outcome.valCol,
        strokeColor: '#0F172A',
        strokeWidth: 4,
      });
      fillFittedText(ctx, outcome.sub, cx, cardY + 91, cardW - 22, 12.2, {
        weight: 800,
        color: '#F8FAFC',
      });
    }

    return layout;
  }

  startRound();

  return {
    audio,
    getState: () => ({ phase, phaseT, roundNum, bestBroken, fullClears, outcome }),
    triggerTap,
    update,
    draw,
    reset: () => {
      roundNum = 0;
      bestBroken = 0;
      fullClears = 0;
      startRound();
    },
  };
}
