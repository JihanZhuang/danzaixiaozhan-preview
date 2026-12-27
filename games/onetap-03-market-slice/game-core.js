/**
 * Shared physics & butcher-stall engine for 《老板切一斤：菜市场一刀准》.
 * Computes exact area-integrated mass of each irregular food block on a single cleaver chop!
 */
import {
  drawCachedBg, roundRectPath, fillFittedText, drawBadge, createJuice,
} from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const ITEMS = [
  {
    id: 'pork',
    name: '精品带皮五花肉',
    totalG: 1000,
    targetG: 500,
    shape: 'rect',
    hint: '切左边一块上秤 · 整块重 1000g',
  },
  {
    id: 'steak',
    name: '霜降雪花和牛排',
    totalG: 800,
    targetG: 350,
    shape: 'rect',
    hint: '整块重 800g · 切下左边 350g！',
  },
  {
    id: 'melon',
    name: '冰镇沙瓤大西瓜',
    totalG: 1600,
    targetG: 600,
    shape: 'oval',
    hint: '圆肚西瓜中间更重！整瓜 1600g',
  },
  {
    id: 'cheese',
    name: '瑞士浓香大芝士',
    totalG: 600,
    targetG: 250,
    shape: 'wedge',
    hint: '左窄右宽楔形芝士！整块 600g',
  },
  {
    id: 'gold',
    name: '足金 999 大金砖',
    totalG: 1000,
    targetG: 500,
    shape: 'rect',
    hint: '老板疯了！切准 500g 金砖白送！',
  },
];

// Analytical fraction of total area lying to the left of u in [0, 1]
function leftMassFraction(shape, u) {
  const x = Math.max(0.02, Math.min(0.98, u));
  if (shape === 'rect') return x;
  if (shape === 'wedge') {
    // Height tapers linearly from 0.45 on left to 1.0 on right -> integral(0.45 + 0.55t) / 0.725
    return (0.45 * x + 0.275 * x * x) / 0.725;
  }
  if (shape === 'oval') {
    // Semi-ellipse area fraction from -1 to 2x-1
    const z = 2 * x - 1;
    return 0.5 + (z * Math.sqrt(Math.max(0, 1 - z * z)) + Math.asin(Math.max(-1, Math.min(1, z)))) / Math.PI;
  }
  return x;
}

export function createMarketSliceCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'knife_chop', 'scale_beep', 'jade_jackpot', 'ouch_bonk', 'base:click',
  ]);
  const juice = createJuice();

  let t = 0;
  let roundNum = 0;
  let item = ITEMS[0];
  let phase = 'aim'; // 'aim' | 'chopping' | 'weighing' | 'result'
  let phaseT = 0;

  let knifeU = 0.22; // 0.08..0.92
  let knifeDir = 1;
  let knifeSpeed = 0.72;
  let cutU = 0.5;
  let actualG = 0;
  let displayG = 0;
  let scaleDip = 0;
  let pieceArc = 0;

  let bestErr = null;
  let freeMeals = 0;
  let outcome = null;

  function startRound() {
    roundNum++;
    item = ITEMS[(roundNum - 1) % ITEMS.length];
    phase = 'aim';
    phaseT = 0;
    knifeU = 0.14;
    knifeDir = 1;
    knifeSpeed = isFeed ? 0.58 : Math.min(1.08, 0.62 + (roundNum - 1) * 0.055);
    cutU = 0.5;
    actualG = 0;
    displayG = 0;
    scaleDip = 0;
    pieceArc = 0;
    outcome = null;
  }

  function evaluateWeight() {
    const frac = leftMassFraction(item.shape, cutU);
    actualG = Math.max(10, Math.round(item.totalG * frac));
    const err = Math.abs(actualG - item.targetG);
    const diffStr = actualG === item.targetG
      ? '分毫不差!!'
      : (actualG < item.targetG ? `少了 ${err}g` : `多了 ${err}g`);

    if (!isFeed && (bestErr === null || err < bestErr)) bestErr = err;

    if (err === 0) {
      if (!isFeed) freeMeals++;
      outcome = {
        kind: 'exact',
        err,
        headline: '👑 刀神降临 · 老板含泪白送！',
        bigValue: `${actualG}g（${diffStr}）`,
        sub: '一克不多一克不少！整条菜市场为你鼓掌！',
        bg: 'rgba(6, 78, 59, 0.95)',
        border: '#34D399',
        valCol: '#FEF08A',
      };
    } else if (err <= 8) {
      if (!isFeed) freeMeals++;
      outcome = {
        kind: 'close',
        err,
        headline: `😱 就差 ${err} 克！强迫症瞬间血压飙升！`,
        bigValue: `${actualG}g（${diffStr}）`,
        sub: '差点白嫖成功！老板抹了把冷汗：算你半价！',
        bg: 'rgba(180, 83, 9, 0.95)',
        border: '#FBBF24',
        valCol: '#FEF08A',
      };
    } else if (err <= 35) {
      outcome = {
        kind: 'ok',
        err,
        headline: '🔪 刀法不错 · 菜场老手',
        bigValue: `${actualG}g（${diffStr}）`,
        sub: `目标 ${item.targetG}g，再微调几毫米就能白拿！`,
        bg: 'rgba(30, 58, 138, 0.94)',
        border: '#60A5FA',
        valCol: '#DBEAFE',
      };
    } else {
      outcome = {
        kind: 'miss',
        err,
        headline: '🤣 老板乐开花：承惠加倍买单！',
        bigValue: `${actualG}g（${diffStr}）`,
        sub: `目标可是 ${item.targetG}g 啊！这眼神老板最喜欢了！`,
        bg: 'rgba(153, 27, 27, 0.95)',
        border: '#F87171',
        valCol: '#FECACA',
      };
    }
  }

  function triggerTap() {
    audio.unlock();
    if (phase === 'aim') {
      cutU = knifeU;
      phase = 'chopping';
      phaseT = 0;
      evaluateWeight();
      audio.play('knife_chop', 0.85, 1.0);
      juice.punch(5.5, 0, 1, 0);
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

    if (phase === 'aim') {
      knifeU += knifeDir * knifeSpeed * dt;
      if (knifeU >= 0.88) { knifeU = 0.88; knifeDir = -1; }
      else if (knifeU <= 0.12) { knifeU = 0.12; knifeDir = 1; }
    } else if (phase === 'chopping') {
      phaseT += dt;
      pieceArc = Math.min(1, phaseT / 0.42);
      if (phaseT >= 0.44) {
        phase = 'weighing';
        phaseT = 0;
        scaleDip = 1.0;
        audio.play('scale_beep', 0.72, 1.0);
      }
    } else if (phase === 'weighing') {
      phaseT += dt;
      scaleDip = Math.exp(-phaseT * 6.5) * Math.cos(phaseT * 24);
      // Oscillating digital readout settles dramatically onto exact actualG!
      const p = Math.min(1, phaseT / 0.68);
      const settle = 1 - Math.pow(1 - p, 3);
      const wobble = Math.sin(phaseT * 30) * (1 - p) * 28;
      displayG = Math.max(0, Math.round(actualG * settle + wobble));
      if (phaseT >= 0.72) {
        displayG = actualG;
        scaleDip = 0;
        phase = 'result';
        phaseT = 0;
        if (outcome.kind === 'exact' || outcome.kind === 'close') {
          audio.play('jade_jackpot', 0.85, outcome.kind === 'exact' ? 1.12 : 0.98);
          if (layout) {
            juice.burst(layout.cx, layout.scaleY + 26, 28, ['#FACC15', '#34D399', '#FFFFFF', '#FB923C'], 220, 5);
          }
        } else if (outcome.kind === 'miss') {
          audio.play('ouch_bonk', 0.75, 1.0);
        } else {
          audio.play('scale_beep', 0.78, 1.25);
        }
      }
    } else if (phase === 'result') {
      phaseT += dt;
    }
  }

  function traceFoodShape(ctx, x, y, fw, fh, shape) {
    if (shape === 'oval') {
      ctx.beginPath();
      ctx.ellipse(x + fw * 0.5, y + fh * 0.5, fw * 0.5, fh * 0.5, 0, 0, Math.PI * 2);
      return;
    }
    if (shape === 'wedge') {
      const leftH = fh * 0.45;
      ctx.beginPath();
      ctx.moveTo(x, y + fh - leftH);
      ctx.lineTo(x + fw, y);
      ctx.lineTo(x + fw, y + fh);
      ctx.lineTo(x, y + fh);
      ctx.closePath();
      return;
    }
    roundRectPath(ctx, x, y, fw, fh, 14);
  }

  function drawFoodBody(ctx, x, y, fw, fh, clipLeft, clipRight) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(clipLeft, y - 10, Math.max(0, clipRight - clipLeft), fh + 20);
    ctx.clip();

    traceFoodShape(ctx, x, y, fw, fh, item.shape);
    ctx.clip();

    if (item.id === 'pork') {
      // Mouth-watering layered pork belly: golden rind + fat + rosy lean + fat + lean!
      ctx.fillStyle = '#E11D48';
      ctx.fillRect(x, y, fw, fh);
      ctx.fillStyle = '#D97706'; // crispy top skin
      ctx.fillRect(x, y, fw, fh * 0.14);
      ctx.fillStyle = '#FFF7ED'; // fat ribbon 1
      ctx.fillRect(x, y + fh * 0.14, fw, fh * 0.21);
      ctx.fillStyle = '#F43F5E'; // lean layer 1
      ctx.fillRect(x, y + fh * 0.35, fw, fh * 0.23);
      ctx.fillStyle = '#FEF3C7'; // fat ribbon 2
      ctx.fillRect(x, y + fh * 0.58, fw, fh * 0.17);
      ctx.fillStyle = '#BE123C'; // deep lean bottom
      ctx.fillRect(x, y + fh * 0.75, fw, fh * 0.25);
    } else if (item.id === 'steak') {
      const sg = ctx.createLinearGradient(x, y, x, y + fh);
      sg.addColorStop(0, '#B91C1C');
      sg.addColorStop(0.5, '#DC2626');
      sg.addColorStop(1, '#7F1D1D');
      ctx.fillStyle = sg;
      ctx.fillRect(x, y, fw, fh);
      // Wagyu white marbling veins
      ctx.strokeStyle = 'rgba(255, 241, 242, 0.58)';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo(x + 12 + i * 32, y + 8);
        ctx.quadraticCurveTo(x + 28 + i * 32, y + fh * 0.5, x + 6 + i * 32, y + fh - 8);
        ctx.stroke();
      }
    } else if (item.id === 'melon') {
      ctx.fillStyle = '#15803D';
      ctx.fillRect(x, y, fw, fh);
      ctx.fillStyle = '#DCFCE7';
      ctx.beginPath();
      ctx.ellipse(x + fw * 0.5, y + fh * 0.5, fw * 0.45, fh * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.ellipse(x + fw * 0.5, y + fh * 0.5, fw * 0.41, fh * 0.37, 0, 0, Math.PI * 2);
      ctx.fill();
      // Black seeds
      ctx.fillStyle = '#1E293B';
      for (let i = 0; i < 12; i++) {
        const sx = x + fw * (0.20 + (i % 6) * 0.12);
        const sy = y + fh * (i < 6 ? 0.38 : 0.62);
        ctx.beginPath();
        ctx.ellipse(sx, sy, 3.2, 5.2, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (item.id === 'cheese') {
      const cg = ctx.createLinearGradient(x, y, x, y + fh);
      cg.addColorStop(0, '#FDE047');
      cg.addColorStop(1, '#EAB308');
      ctx.fillStyle = cg;
      ctx.fillRect(x, y, fw, fh);
      // Swiss holes
      ctx.fillStyle = '#CA8A04';
      const holes = [[0.28, 0.68, 9], [0.52, 0.52, 13], [0.74, 0.38, 11], [0.80, 0.72, 14], [0.62, 0.78, 8]];
      for (const [hx, hy, hr] of holes) {
        ctx.beginPath();
        ctx.arc(x + fw * hx, y + fh * hy, hr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // 999 Gold Bullion Bar!
      const gg = ctx.createLinearGradient(x, y, x + fw, y + fh);
      gg.addColorStop(0, '#FEF08A');
      gg.addColorStop(0.35, '#FACC15');
      gg.addColorStop(0.7, '#CA8A04');
      gg.addColorStop(1, '#FDE047');
      ctx.fillStyle = gg;
      ctx.fillRect(x, y, fw, fh);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 8, y + 8, fw - 16, fh - 16);
      fillFittedText(ctx, 'AU 999.9 · 1000g', x + fw * 0.5, y + fh * 0.52, fw - 28, 17, {
        weight: 900,
        color: '#713F12',
      });
    }

    // Crisp outer outline
    traceFoodShape(ctx, x, y, fw, fh, item.shape);
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.48)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const scaleY = opts.scaleY ?? (safe.top + 82);
    const boardCy = opts.boardCy ?? (safe.top + (safe.bottom - safe.top) * 0.58);
    const layout = { cx, scaleY, boardCy };

    // Bright sunlit warm market stall background!
    drawCachedBg(ctx, w, h, '#FFFBEB', '#FDE68A', '#FEF3C7');

    // Market awning red-white stripes at very top
    const stripeW = 36;
    for (let sx = 0; sx < w; sx += stripeW) {
      ctx.fillStyle = (Math.floor(sx / stripeW) % 2 === 0) ? 'rgba(220, 38, 38, 0.14)' : 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(sx, 0, stripeW, safe.top + 48);
    }

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 1. Electronic Market Scale (Top-Center) with glowing red LED readout!
    const scW = Math.min(w - 36, 326);
    const panOff = scaleDip * 7;

    // Stainless weighing pan on top of scale
    ctx.fillStyle = '#94A3B8';
    roundRectPath(ctx, cx - scW * 0.42, scaleY + panOff, scW * 0.84, 14, 6);
    ctx.fill();
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(cx - scW * 0.38, scaleY + 2 + panOff, scW * 0.76, 5);
    // Scale stem
    ctx.fillStyle = '#475569';
    ctx.fillRect(cx - 24, scaleY + 14 + panOff, 48, 12 - panOff * 0.5);

    // Red-trimmed commercial market scale body
    ctx.fillStyle = '#1E293B';
    roundRectPath(ctx, cx - scW * 0.5, scaleY + 24, scW, 74, 14);
    ctx.fill();
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Two digital LED boxes: LEFT = 目标重量 | RIGHT = 实称重量
    const boxW = (scW - 30) * 0.5;
    ctx.fillStyle = '#090D16';
    roundRectPath(ctx, cx - scW * 0.5 + 10, scaleY + 34, boxW, 54, 8);
    ctx.fill();
    roundRectPath(ctx, cx + 5, scaleY + 34, boxW, 54, 8);
    ctx.fill();

    fillFittedText(ctx, '🎯 老板要求', cx - scW * 0.5 + 10 + boxW * 0.5, scaleY + 47, boxW - 8, 10.5, {
      weight: 800,
      color: '#94A3B8',
    });
    fillFittedText(ctx, `${item.targetG}g`, cx - scW * 0.5 + 10 + boxW * 0.5, scaleY + 71, boxW - 8, 24, {
      weight: 900,
      color: '#34D399',
    });

    fillFittedText(ctx, '⚖️ 实称重量', cx + 5 + boxW * 0.5, scaleY + 47, boxW - 8, 10.5, {
      weight: 800,
      color: '#94A3B8',
    });
    const ledText = phase === 'aim' ? '--- g' : `${displayG}g`;
    fillFittedText(ctx, ledText, cx + 5 + boxW * 0.5, scaleY + 71, boxW - 8, 24, {
      weight: 900,
      color: phase === 'result' && outcome && outcome.err <= 8 ? '#FEF08A' : '#FF3B30',
    });

    // 2. Warm Walnut Cutting Board
    const bw = Math.min(w - 28, 338);
    const bh = 152;
    const bx = cx - bw * 0.5;
    const by = boardCy - bh * 0.5;

    ctx.fillStyle = 'rgba(120, 53, 15, 0.25)';
    roundRectPath(ctx, bx + 4, by + 10, bw, bh, 18);
    ctx.fill();
    ctx.fillStyle = '#92400E';
    roundRectPath(ctx, bx, by + 6, bw, bh, 18);
    ctx.fill();
    ctx.fillStyle = '#D97706';
    roundRectPath(ctx, bx, by, bw, bh - 4, 18);
    ctx.fill();
    ctx.fillStyle = '#B45309';
    ctx.fillRect(bx + 18, by + 18, bw - 36, 2);
    ctx.fillRect(bx + 18, by + bh - 26, bw - 36, 2);

    // 3. Food Block on Board
    const fw = bw - 48;
    const fh = 96;
    const fx = cx - fw * 0.5;
    const fy = boardCy - fh * 0.5;
    const activeU = phase === 'aim' ? knifeU : cutU;
    const cutX = fx + activeU * fw;

    if (phase === 'aim') {
      drawFoodBody(ctx, fx, fy, fw, fh, fx - 10, fx + fw + 10);
      // Shaded left preview tint so player knows LEFT piece goes onto the scale!
      ctx.save();
      traceFoodShape(ctx, fx, fy, fw, fh, item.shape);
      ctx.clip();
      ctx.fillStyle = 'rgba(254, 240, 138, 0.18)';
      ctx.fillRect(fx, fy, cutX - fx, fh);
      ctx.restore();
    } else {
      // Right remainder stays on board
      drawFoodBody(ctx, fx, fy, fw, fh, cutX + 3, fx + fw + 10);

      // Left cut piece arcs smoothly UP onto the electronic scale pan!
      const p = phase === 'chopping' ? pieceArc : 1;
      const ease = 1 - Math.pow(1 - p, 3);
      const pieceW = cutX - fx;
      const startCx = fx + pieceW * 0.5;
      const startCy = boardCy;
      const endCx = cx;
      const endCy = scaleY - 14 + panOff;
      const curCx = startCx + (endCx - startCx) * ease;
      const curCy = startCy + (endCy - startCy) * ease - Math.sin(p * Math.PI) * 58;
      const sc = 1 - ease * 0.52;

      ctx.save();
      ctx.translate(curCx, curCy);
      ctx.scale(sc, sc);
      ctx.translate(-startCx, -startCy);
      drawFoodBody(ctx, fx, fy, fw, fh, fx - 10, cutX - 1);
      ctx.restore();
    }

    // 4. Gleaming Butcher Cleaver + Cut Laser Guide
    if (phase === 'aim' || (phase === 'chopping' && phaseT < 0.25)) {
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(cutX, fy - 24);
      ctx.lineTo(cutX, fy + fh + 14);
      ctx.stroke();
      ctx.setLineDash([]);

      // Cleaver blade hovering above cutX (plunges down on chop!)
      const dropY = phase === 'chopping' ? (fy + fh * 0.45) : (fy - 34 + Math.sin(t * 7) * 3);
      ctx.save();
      ctx.translate(cutX, dropY);
      // Steel blade
      ctx.fillStyle = '#E2E8F0';
      roundRectPath(ctx, -6, -34, 46, 32, 4);
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Gleaming sharp edge
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-5, -5, 44, 3);
      // Wooden handle
      ctx.fillStyle = '#78350F';
      roundRectPath(ctx, 40, -28, 30, 12, 5);
      ctx.fill();
      ctx.restore();
    }

    juice.draw(ctx);
    ctx.restore();

    // Food item caption pill under board (hidden during result banner to prevent overlap)
    if (phase !== 'result') {
      drawBadge(ctx, cx, by + bh + 22, `🥩 ${item.name} · ${item.hint}`, {
        bg: 'rgba(69, 26, 3, 0.88)',
        color: '#FEF3C7',
        border: '#F59E0B',
        fontSize: 11.8,
        h: 26,
        padX: 11,
      });
    }

    // Result Banner
    if (phase === 'result' && outcome) {
      const cardW = Math.min(w - 30, 336);
      const cardY = by + bh - 8;
      ctx.fillStyle = outcome.bg;
      roundRectPath(ctx, cx - cardW * 0.5, cardY, cardW, 108, 16);
      ctx.fill();
      ctx.strokeStyle = outcome.border;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      fillFittedText(ctx, outcome.headline, cx, cardY + 24, cardW - 22, 15.2, {
        weight: 900,
        color: '#FFFFFF',
      });
      fillFittedText(ctx, outcome.bigValue, cx, cardY + 58, cardW - 22, 26, {
        weight: 900,
        color: outcome.valCol,
        strokeColor: '#0F172A',
        strokeWidth: 3.5,
      });
      fillFittedText(ctx, outcome.sub, cx, cardY + 89, cardW - 22, 12, {
        weight: 800,
        color: '#F8FAFC',
      });
    }

    return layout;
  }

  startRound();

  return {
    audio,
    getState: () => ({ phase, phaseT, roundNum, bestErr, freeMeals, outcome }),
    triggerTap,
    update,
    draw,
    reset: () => {
      roundNum = 0;
      bestErr = null;
      freeMeals = 0;
      startRound();
    },
  };
}
