/**
 * Shared 2D rigid-body physics Plinko / Pinball engine for 《一球翻千倍：赛博物理弹珠台》.
 * Real gravity, circular peg impulse collisions, spinning bumper windmills, multiplier gates,
 * pentatonic chime escalation & knife-edge slow-motion climax!
 */
import {
  drawCachedBg, roundRectPath, fillFittedText, drawBadge, createJuice,
} from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const PENTATONIC = [1.0, 1.122, 1.26, 1.498, 1.682, 2.0];

const BUCKETS = [
  { mult: 0, label: '归零', col: '#EF4444', bg: '#450A0A', weight: 1.05 },
  { mult: 0.5, label: '0.5x', col: '#94A3B8', bg: '#1E293B', weight: 1.05 },
  { mult: 3, label: '3x', col: '#38BDF8', bg: '#0C4A6E', weight: 1.00 },
  { mult: 1000, label: '1000x', col: '#FEF08A', bg: '#713F12', weight: 0.78 }, // Dramatic narrow golden throne!
  { mult: 3, label: '3x', col: '#38BDF8', bg: '#0C4A6E', weight: 1.00 },
  { mult: 0.5, label: '0.5x', col: '#94A3B8', bg: '#1E293B', weight: 1.05 },
  { mult: 0, label: '归零', col: '#EF4444', bg: '#450A0A', weight: 1.05 },
];

export function createNeonPlinkoCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'plinko_ping', 'jade_jackpot', 'ouch_bonk', 'slowmo_whoosh', 'base:click',
  ]);
  const juice = createJuice();

  let t = 0;
  let phase = 'aim'; // 'aim' | 'falling' | 'result'
  let phaseT = 0;
  let roundNum = 0;
  let totalCoins = 1000;
  let bestHit = 0;
  const baseBet = 100;

  // Board geometry normalized to boardW x boardH (computed cleanly on layout)
  let board = null;
  let pegs = [];
  let gates = [];
  let spinners = [];
  let bucketRects = [];

  // Ball state in board-local coordinates
  let railX = 0;
  let railDir = 1;
  let ball = { x: 0, y: 0, vx: 0, vy: 0, r: 9.5, active: false };
  const trail = [];
  let hitCount = 0;
  let gateMult = 1;
  let slowMo = 1.0;
  let slowMoPlayed = false;
  let outcome = null;

  function buildBoard(cx, topY, bw, bh) {
    if (board && Math.abs(board.cx - cx) < 1 && Math.abs(board.topY - topY) < 1 && Math.abs(board.bw - bw) < 1 && Math.abs(board.bh - bh) < 1) {
      return;
    }
    const left = cx - bw * 0.5;
    const right = cx + bw * 0.5;
    const bucketH = 44;
    const bucketTop = topY + bh - bucketH;
    board = { cx, topY, left, right, bw, bh, bucketH, bucketTop };

    // Build 6 staggered neon peg rows
    pegs = [];
    const rows = 6;
    const pegTop = topY + 66;
    const pegSpanY = (bucketTop - 38) - pegTop;
    for (let r = 0; r < rows; r++) {
      const cols = r % 2 === 0 ? 7 : 6;
      const py = pegTop + (r / (rows - 1)) * pegSpanY;
      const margin = r % 2 === 0 ? 28 : 48;
      const spanX = bw - margin * 2;
      for (let c = 0; c < cols; c++) {
        // Leave clean gap for two spinning windmills on row 2
        if (r === 2 && (c === 1 || c === 5)) continue;
        const px = left + margin + (cols > 1 ? (c / (cols - 1)) * spanX : spanX * 0.5);
        pegs.push({
          x: px,
          y: py,
          r: 5.5,
          glow: 0,
          col: r === rows - 1 ? '#FACC15' : (r % 2 === 0 ? '#22D3EE' : '#F472B6'),
        });
      }
    }

    // 2 Rotating cyber windmill bumpers
    spinners = [
      { x: left + bw * 0.25, y: pegTop + pegSpanY * 0.42, r: 22, angle: 0, dir: 1, glow: 0 },
      { x: left + bw * 0.75, y: pegTop + pegSpanY * 0.42, r: 22, angle: 1.2, dir: -1, glow: 0 },
    ];

    // 2 Floating Multiplier Gates (`×2` and `×5`)
    gates = [
      { x: cx - bw * 0.24, y: pegTop + pegSpanY * 0.68, w: 54, mult: 2, label: '×2', col: '#38BDF8', hit: false, flash: 0 },
      { x: cx + bw * 0.24, y: pegTop + pegSpanY * 0.68, w: 54, mult: 5, label: '×5', col: '#FACC15', hit: false, flash: 0 },
    ];

    // 7 Weighted Buckets along bottom
    const totalW = BUCKETS.reduce((s, b) => s + b.weight, 0);
    bucketRects = [];
    let curX = left + 4;
    const usableW = bw - 8;
    for (let i = 0; i < BUCKETS.length; i++) {
      const wSlot = (BUCKETS[i].weight / totalW) * usableW;
      bucketRects.push({
        x: curX,
        y: bucketTop,
        w: wSlot,
        h: bucketH,
        ...BUCKETS[i],
        flash: 0,
      });
      curX += wSlot;
    }

    if (phase === 'aim') {
      railX = cx;
      ball.x = cx;
      ball.y = topY + 26;
    }
  }

  function resetDrop() {
    roundNum++;
    phase = 'aim';
    phaseT = 0;
    railDir = Math.random() < 0.5 ? 1 : -1;
    hitCount = 0;
    gateMult = 1;
    slowMo = 1.0;
    slowMoPlayed = false;
    outcome = null;
    trail.length = 0;
    for (let i = 0; i < gates.length; i++) { gates[i].hit = false; gates[i].flash = 0; }
    for (let i = 0; i < bucketRects.length; i++) bucketRects[i].flash = 0;
    if (board) {
      railX = board.cx;
      ball = { x: board.cx, y: board.topY + 26, vx: 0, vy: 0, r: 9.5, active: false };
    }
  }

  function triggerTap() {
    audio.unlock();
    if (!board) return false;
    if (phase === 'aim') {
      phase = 'falling';
      phaseT = 0;
      ball = {
        x: railX,
        y: board.topY + 28,
        vx: (Math.random() - 0.5) * 18,
        vy: 30,
        r: 9.5,
        active: true,
      };
      trail.length = 0;
      audio.play('base:click', 0.65, 1.15);
      return true;
    }
    if (phase === 'result' && phaseT >= 0.42) {
      audio.play('base:click', 0.55, 1.12);
      resetDrop();
      return true;
    }
    return false;
  }

  function finalizeBucket(idx) {
    const slot = bucketRects[idx] || bucketRects[0];
    slot.flash = 1.0;
    phase = 'result';
    phaseT = 0;
    slowMo = 1.0;

    const totalMult = slot.mult * gateMult;
    const payout = Math.round(baseBet * totalMult);
    if (!isFeed) {
      totalCoins = Math.max(0, totalCoins - baseBet + payout);
      if (payout > bestHit) bestHit = payout;
    }

    if (slot.mult >= 1000) {
      audio.play('jade_jackpot', 0.95, 1.12);
      juice.burst(slot.x + slot.w * 0.5, slot.y, 40, ['#FEF08A', '#F472B6', '#22D3EE', '#FFFFFF'], 280, 6);
      juice.punch(9, 0, 1, 0.02);
      outcome = {
        kind: 'jackpot',
        headline: '👑 惊天欧皇 · 一球掉进千倍王座！',
        bigValue: `+${payout.toLocaleString('en-US')} 币（${totalMult}x）`,
        sub: '全服 0.3% 奇迹落槽！直接财富自由！',
        bg: 'rgba(113, 63, 18, 0.96)',
        border: '#FEF08A',
        valCol: '#FEF08A',
      };
    } else if (totalMult >= 3) {
      audio.play('jade_jackpot', 0.78, 1.0);
      juice.burst(slot.x + slot.w * 0.5, slot.y, 24, ['#38BDF8', '#FEF08A', '#FFFFFF'], 210, 4.8);
      outcome = {
        kind: 'win',
        headline: gateMult > 1 ? `⚡ 过门翻倍！赚翻 ${totalMult}x！` : '✨ 漂亮弹射 · 稳稳盈利！',
        bigValue: `+${payout.toLocaleString('en-US')} 币（${totalMult}x）`,
        sub: '只差半格就是中间 1000x 头奖，再来一球！',
        bg: 'rgba(12, 74, 110, 0.95)',
        border: '#38BDF8',
        valCol: '#BAE6FD',
      };
    } else if (slot.mult > 0) {
      audio.play('base:click', 0.65, 0.88);
      outcome = {
        kind: 'small',
        headline: '😅 擦边回血 · 小亏一点',
        bigValue: `+${payout} 币（${totalMult}x）`,
        sub: '刚才在风车上多弹一下就进中心金槽了！',
        bg: 'rgba(30, 41, 59, 0.95)',
        border: '#94A3B8',
        valCol: '#E2E8F0',
      };
    } else {
      audio.play('ouch_bonk', 0.82, 0.95);
      juice.punch(5.5, 1, 0, 0);
      outcome = {
        kind: 'zero',
        headline: '💀 啊！拐进边角归零黑洞！',
        bigValue: '0 币（破产槽）',
        sub: '物理弹珠从不按套路出牌，下一球必进 1000x！',
        bg: 'rgba(127, 29, 29, 0.96)',
        border: '#F87171',
        valCol: '#FECACA',
      };
    }
  }

  function update(dt) {
    t += dt;
    juice.update(dt);
    if (!board) return;

    // Decay peg/gate/bucket glows & spin windmills
    for (let i = 0; i < pegs.length; i++) {
      if (pegs[i].glow > 0) pegs[i].glow = Math.max(0, pegs[i].glow - dt * 3.2);
    }
    for (let i = 0; i < spinners.length; i++) {
      spinners[i].angle += spinners[i].dir * dt * 2.5 * slowMo;
      if (spinners[i].glow > 0) spinners[i].glow = Math.max(0, spinners[i].glow - dt * 3);
    }
    for (let i = 0; i < gates.length; i++) {
      if (gates[i].flash > 0) gates[i].flash = Math.max(0, gates[i].flash - dt * 2.4);
    }
    for (let i = 0; i < bucketRects.length; i++) {
      if (bucketRects[i].flash > 0) bucketRects[i].flash = Math.max(0, bucketRects[i].flash - dt * 1.8);
    }

    if (phase === 'aim') {
      const span = board.bw * 0.36;
      railX += railDir * (isFeed ? 128 : 155) * dt;
      if (railX > board.cx + span) { railX = board.cx + span; railDir = -1; }
      else if (railX < board.cx - span) { railX = board.cx - span; railDir = 1; }
      ball.x = railX;
      ball.y = board.topY + 26;
    } else if (phase === 'falling') {
      phaseT += dt;
      // Knife-edge dramatic slow-mo right above the bucket dividers!
      if (ball.y > board.bucketTop - 68 && ball.y < board.bucketTop + 6) {
        slowMo += (0.38 - slowMo) * Math.min(1, dt * 12);
        if (!slowMoPlayed) {
          slowMoPlayed = true;
          audio.play('slowmo_whoosh', 0.55, 1.1);
        }
      } else {
        slowMo += (1.0 - slowMo) * Math.min(1, dt * 8);
      }

      // 3 sub-steps per frame for rock-solid tunnel-free rigid-body collisions!
      const subSteps = 3;
      const sdt = (dt * slowMo) / subSteps;
      for (let stp = 0; stp < subSteps; stp++) {
        ball.vy += 680 * sdt;
        ball.x += ball.vx * sdt;
        ball.y += ball.vy * sdt;

        // Side cabinet glass rails
        if (ball.x - ball.r < board.left + 6) {
          ball.x = board.left + 6 + ball.r;
          ball.vx = Math.abs(ball.vx) * 0.78 + 18;
        } else if (ball.x + ball.r > board.right - 6) {
          ball.x = board.right - 6 - ball.r;
          ball.vx = -Math.abs(ball.vx) * 0.78 - 18;
        }

        // Peg circle-circle collisions
        for (let i = 0; i < pegs.length; i++) {
          const p = pegs[i];
          const dx = ball.x - p.x;
          const dy = ball.y - p.y;
          const minD = ball.r + p.r;
          const d2 = dx * dx + dy * dy;
          if (d2 < minD * minD && d2 > 0.001) {
            const d = Math.sqrt(d2);
            const nx = dx / d;
            const ny = dy / d;
            ball.x = p.x + nx * (minD + 0.5);
            ball.y = p.y + ny * (minD + 0.5);
            const vn = ball.vx * nx + ball.vy * ny;
            if (vn < 0) {
              ball.vx -= 1.66 * vn * nx + (Math.random() - 0.5) * 18;
              ball.vy -= 1.66 * vn * ny;
              // Clamp max horizontal chaos
              ball.vx = Math.max(-290, Math.min(290, ball.vx));
            }
            p.glow = 1.0;
            hitCount++;
            const rate = PENTATONIC[(hitCount - 1) % PENTATONIC.length];
            audio.play('plinko_ping', 0.55, rate);
            juice.ring(p.x, p.y, 4, 22, p.col, 2.2);
          }
        }

        // Spinning Windmill Bumper collisions (adds lively tangential kick!)
        for (let i = 0; i < spinners.length; i++) {
          const sp = spinners[i];
          const dx = ball.x - sp.x;
          const dy = ball.y - sp.y;
          const minD = ball.r + sp.r;
          const d2 = dx * dx + dy * dy;
          if (d2 < minD * minD && d2 > 0.001) {
            const d = Math.sqrt(d2);
            const nx = dx / d;
            const ny = dy / d;
            ball.x = sp.x + nx * (minD + 1);
            ball.y = sp.y + ny * (minD + 1);
            ball.vx = nx * 210 - ny * sp.dir * 135;
            ball.vy = ny * 180 + nx * sp.dir * 110 - 65;
            sp.glow = 1.0;
            hitCount++;
            audio.play('plinko_ping', 0.72, 1.5);
            juice.ring(sp.x, sp.y, 16, 40, '#F472B6', 3.0);
          }
        }

        // Multiplier Gates pass-through!
        for (let i = 0; i < gates.length; i++) {
          const g = gates[i];
          if (!g.hit && Math.abs(ball.x - g.x) <= g.w * 0.5 && Math.abs(ball.y - g.y) <= 14) {
            g.hit = true;
            g.flash = 1.0;
            gateMult *= g.mult;
            audio.play('plinko_ping', 0.82, 2.0);
            juice.burst(g.x, g.y, 12, [g.col, '#FFFFFF'], 140, 3.6);
          }
        }

        // Bucket Divider Pin tips right along `bucketTop` (gives exciting knife-edge teeter!)
        for (let i = 1; i < bucketRects.length; i++) {
          const divX = bucketRects[i].x;
          const divY = board.bucketTop;
          const dx = ball.x - divX;
          const dy = ball.y - divY;
          const minD = ball.r + 3.5;
          const d2 = dx * dx + dy * dy;
          if (d2 < minD * minD && d2 > 0.001) {
            const d = Math.sqrt(d2);
            const nx = dx / d;
            const ny = dy / d;
            ball.x = divX + nx * (minD + 0.4);
            ball.y = divY + ny * (minD + 0.4);
            const vn = ball.vx * nx + ball.vy * ny;
            if (vn < 0) {
              ball.vx -= 1.45 * vn * nx + (nx >= 0 ? 18 : -18);
              ball.vy -= 1.45 * vn * ny;
            }
          }
        }

        // Landed inside a bottom bucket!
        if (ball.y >= board.bucketTop + 18) {
          let landedIdx = 0;
          for (let i = 0; i < bucketRects.length; i++) {
            if (ball.x >= bucketRects[i].x && ball.x <= bucketRects[i].x + bucketRects[i].w) {
              landedIdx = i;
              break;
            }
          }
          ball.y = board.bucketTop + 20;
          ball.vx = 0;
          ball.vy = 0;
          finalizeBucket(landedIdx);
          break;
        }
      }

      trail.push({ x: ball.x, y: ball.y });
      if (trail.length > 14) trail.shift();
    } else if (phase === 'result') {
      phaseT += dt;
    }
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const topY = opts.boardTopY ?? (safe.top + 56);
    const bw = Math.min(w - 24, 344);
    const bh = Math.min(430, Math.max(340, (safe.bottom - 92) - topY));
    buildBoard(cx, topY, bw, bh);

    // Vibrant Cyber Synthwave Cabinet Backdrop
    drawCachedBg(ctx, w, h, '#0B1026', '#1B1145', '#131638');

    ctx.save();
    juice.applyShake(ctx, w, h);

    // Neon Cabinet Frame
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    roundRectPath(ctx, board.left, board.topY, board.bw, board.bh, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Top Launcher Track
    const trackY = board.topY + 26;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(board.cx - board.bw * 0.38, trackY);
    ctx.lineTo(board.cx + board.bw * 0.38, trackY);
    ctx.stroke();

    // Aim Drop Guide Line
    if (phase === 'aim') {
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.48)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(ball.x, ball.y + 12);
      ctx.lineTo(ball.x, board.topY + 95);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Multiplier Gates (`×2`, `×5`)
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      ctx.fillStyle = g.hit ? 'rgba(250, 204, 21, 0.32)' : 'rgba(15, 23, 42, 0.85)';
      roundRectPath(ctx, g.x - g.w * 0.5, g.y - 11, g.w, 22, 11);
      ctx.fill();
      ctx.strokeStyle = g.col;
      ctx.lineWidth = g.hit ? 2.6 : 1.6;
      ctx.stroke();
      fillFittedText(ctx, g.hit ? `${g.label} ✓` : `穿门 ${g.label}`, g.x, g.y, g.w - 6, 11, {
        weight: 900,
        color: g.col,
      });
    }

    // Spinning Cyber Windmills
    for (let i = 0; i < spinners.length; i++) {
      const sp = spinners[i];
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(sp.angle);
      ctx.strokeStyle = sp.glow > 0.1 ? '#FEF08A' : '#F472B6';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      for (let b = 0; b < 3; b++) {
        const a = (b * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * sp.r, Math.sin(a) * sp.r);
        ctx.stroke();
      }
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Glowing Neon Pegs
    for (let i = 0; i < pegs.length; i++) {
      const p = pegs[i];
      if (p.glow > 0.05) {
        ctx.fillStyle = p.col;
        ctx.globalAlpha = p.glow * 0.45;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + 7 * p.glow, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = p.glow > 0.2 ? '#FFFFFF' : p.col;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bottom 7 Jackpot Buckets!
    for (let i = 0; i < bucketRects.length; i++) {
      const b = bucketRects[i];
      const isCrown = b.mult >= 1000;
      ctx.fillStyle = b.flash > 0.1 ? '#FACC15' : b.bg;
      roundRectPath(ctx, b.x + 1.5, b.y, b.w - 3, b.h - 3, 7);
      ctx.fill();
      ctx.strokeStyle = isCrown ? '#FEF08A' : b.col;
      ctx.lineWidth = isCrown ? 2.4 : 1.4;
      ctx.stroke();

      fillFittedText(ctx, b.label, b.x + b.w * 0.5, b.y + b.h * 0.52, b.w - 4, isCrown ? 12.2 : 11, {
        weight: 900,
        color: b.flash > 0.1 ? '#0F172A' : b.col,
      });
    }

    // Ball glowing motion trail
    for (let i = 0; i < trail.length; i++) {
      const tr = trail[i];
      const a = (i + 1) / trail.length;
      ctx.fillStyle = `rgba(250, 204, 21, ${(a * 0.35).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, ball.r * (0.4 + 0.55 * a), 0, Math.PI * 2);
      ctx.fill();
    }

    // Gleaming Chrome-Gold Steel Ball
    const bg = ctx.createRadialGradient(ball.x - 3, ball.y - 3, 1.5, ball.x, ball.y, ball.r);
    bg.addColorStop(0, '#FFFFFF');
    bg.addColorStop(0.45, '#FEF08A');
    bg.addColorStop(1, '#D97706');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Active Multiplier Tag when ball passes through ×2 / ×5 gate!
    if (gateMult > 1 && phase === 'falling') {
      drawBadge(ctx, cx, board.topY + 46, `⚡ 当前叠乘 ×${gateMult}！冲进中心就翻 ${1000 * gateMult} 倍！`, {
        bg: 'rgba(113, 63, 18, 0.94)',
        color: '#FEF08A',
        border: '#FACC15',
        fontSize: 11.5,
        h: 24,
        padX: 10,
      });
    }

    juice.draw(ctx);
    ctx.restore();

    // Result Banner
    if (phase === 'result' && outcome) {
      const cardW = Math.min(w - 30, 336);
      const cardY = board.topY + board.bh * 0.36;
      ctx.fillStyle = outcome.bg;
      roundRectPath(ctx, cx - cardW * 0.5, cardY, cardW, 110, 16);
      ctx.fill();
      ctx.strokeStyle = outcome.border;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      fillFittedText(ctx, outcome.headline, cx, cardY + 25, cardW - 22, 15.5, {
        weight: 900,
        color: '#FFFFFF',
      });
      fillFittedText(ctx, outcome.bigValue, cx, cardY + 60, cardW - 22, 27, {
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

    return board;
  }

  return {
    audio,
    getState: () => ({ phase, phaseT, roundNum, totalCoins, bestHit, gateMult, outcome }),
    triggerTap,
    update,
    draw,
    reset: () => {
      roundNum = 0;
      totalCoins = 1000;
      bestHit = 0;
      resetDrop();
    },
  };
}
