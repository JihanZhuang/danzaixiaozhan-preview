import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  createJuice,
  drawBadge,
  drawCachedBg,
  drawFeedFingerCue,
  drawFeedTrialBar,
  drawPillButton,
  drawSprite,
  fillFittedText,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';

const GOLD = '#FACC15';
const GOLD_LIGHT = '#FEF08A';

function drawMiniPokerCard(ctx, cx, cy, w, h, rank, suit, isRed, highlightGold = false, isBust = false) {
  const r = 10;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  roundRectPath(ctx, -w * 0.5 + 2, -h * 0.5 + 4, w, h, r);
  ctx.fill();

  ctx.fillStyle = highlightGold ? '#FFFBEB' : (isBust ? '#FFF1F2' : '#FFFFFF');
  roundRectPath(ctx, -w * 0.5, -h * 0.5, w, h, r);
  ctx.fill();
  ctx.strokeStyle = highlightGold ? GOLD : (isBust ? '#FB7185' : '#CBD5E1');
  ctx.lineWidth = highlightGold ? 2.8 : 1.6;
  ctx.stroke();

  const col = isRed ? '#E11D48' : '#0F172A';
  fillFittedText(ctx, rank, -w * 0.5 + 13, -h * 0.5 + 13, 22, 15, {
    weight: 900,
    family: '"Arial Black", system-ui, sans-serif',
    color: col,
  });
  fillFittedText(ctx, suit, -w * 0.5 + 13, -h * 0.5 + 27, 16, 11, {
    weight: 800,
    color: col,
  });
  fillFittedText(ctx, suit, 2, 7, w * 0.65, 31, {
    weight: 800,
    color: col,
  });
  ctx.restore();
}

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const juice = createJuice();

  assets.preload([
    ['eggies', 'black_pose'],
    ['eggies', 'blue_pose'],
    ['eggies', 'yellow_pose'],
  ]);

  let viewW = 390;
  let viewH = 844;
  let t = 0;
  let taps = 0;
  let entering = false;
  let demoChips = 1000;
  const demoHands = [
    {
      b: [['6', '♦', true], ['K', '♠', false]],
      bBadge: '6点',
      bGold: false,
      bBust: false,
      p: [['3', '♥', true], ['5', '♠', false]],
      pBadge: '👑8点',
      pGold: true,
      pBust: false,
    },
    {
      b: [['8', '♠', false], ['Q', '♥', true]],
      bBadge: '👑8点',
      bGold: true,
      bBust: false,
      p: [['4', '♣', false], ['3', '♦', true]],
      pBadge: '7点',
      pGold: false,
      pBust: false,
    },
    {
      b: [['7', '♥', true], ['5', '♣', false]],
      bBadge: '💥爆牌',
      bGold: false,
      bBust: true,
      p: [['4', '♦', true], ['4', '♠', false]],
      pBadge: '👑8点',
      pGold: true,
      pBust: false,
    },
  ];
  let ctaRect = { x: 65, y: 610, w: 260, h: 62 };

  function getLayout(w, h) {
    const safe = bridge.getSafeRect();
    const cx = w * 0.5;
    const ctaH = 62;
    const idealCtaY = Math.round(h * 0.78 - ctaH * 0.5);
    const ctaY = Math.round(Math.min(safe.bottom - ctaH - 8, idealCtaY));
    const safeCtaW = bridge.getSymSafeWidth(ctaY + ctaH * 0.5, 16);
    const bw = Math.min(268, Math.max(184, safeCtaW - 8));
    ctaRect = { x: Math.round(cx - bw * 0.5), y: ctaY, w: bw, h: ctaH };

    const titleY = safe.top + 24;
    const subY = safe.top + 58;
    const trialY = ctaRect.y - 22;
    const arenaTop = subY + 22;
    const arenaBot = trialY - 18;
    const symW = bridge.getSymSafeWidth((arenaTop + arenaBot) * 0.5, 16);
    const cardW = Math.min(286, Math.max(208, symW - 6));
    const cardH = Math.max(184, arenaBot - arenaTop);

    return {
      safe,
      cx,
      titleY,
      subY,
      trialY,
      box: { x: Math.round(cx - cardW * 0.5), y: arenaTop, w: cardW, h: cardH },
    };
  }

  return {
    playable() { return true; },
    layout(w, h) {
      viewW = w;
      viewH = h;
      getLayout(w, h);
    },
    update(dt) {
      t += dt;
      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      const m = getLayout(viewW, viewH);

      if (hitRect(pt, ctaRect)) {
        if (entering) return;
        entering = true;
        audio.play('win', 0.72);
        bridge.enterDetail();
        setTimeout(() => { entering = false; }, 600);
        return;
      }

      taps++;
      progress.feedTaps = taps;
      demoChips *= 2;
      audio.play('coin', 0.85, 1.08);
      audio.playCombo('pop', taps, 0.70);

      juice.punch(7, 0, -1, 0.016);
      juice.ring(m.cx, m.box.y + m.box.h * 0.5, 84, GOLD);
      juice.burst(m.cx, m.box.y + m.box.h * 0.5, 16, [GOLD, GOLD_LIGHT, '#FB7185', '#FFFFFF'], 240, 6);
      juice.floatText(m.cx, m.box.y + 38, `👑 天牌 8 点绝杀! 筹码翻倍 → ${demoChips}!`, GOLD_LIGHT, 19);
    },
    draw(ctx, w, h) {
      viewW = w;
      viewH = h;
      const m = getLayout(w, h);
      const { box, cx } = m;
      const hand = demoHands[taps % demoHands.length];

      drawCachedBg(ctx, w, h, '#04140F', '#08261D', '#061D16');

      ctx.save();
      juice.applyShake(ctx, w, h);

      const headMaxW = bridge.getSymSafeWidth(m.titleY, 14);
      fillFittedText(ctx, '蛋仔决战8点：庄闲扑克王', cx, m.titleY, headMaxW, 25, {
        weight: 900,
        color: GOLD_LIGHT,
        strokeColor: 'rgba(4, 20, 15, 0.94)',
        strokeWidth: 7,
        minSize: 16,
      });

      drawBadge(ctx, cx, m.subY, `🪙 当前筹码 ${demoChips} · 可借筹码 · 压庄压闲赌8点!`, {
        bg: 'rgba(10, 38, 29, 0.92)',
        color: '#A7F3D0',
        border: GOLD,
        fontSize: 12.5,
        h: 28,
        maxWidth: bridge.getSymSafeWidth(m.subY, 14),
      });

      // Emerald Poker Table Preview Card
      ctx.fillStyle = '#093829';
      roundRectPath(ctx, box.x, box.y, box.w, box.h, 22);
      ctx.fill();
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 3;
      ctx.stroke();

      const upperY = box.y + box.h * 0.28;
      const lowerY = box.y + box.h * 0.73;

      // Banker Row
      const bBob = Math.sin(t * 4.2) * 2;
      drawSprite(ctx, assets.getEggy('black', 'pose'), box.x + 40, upperY + 4 + bBob, 48, 48, { shadow: true });
      drawBadge(ctx, box.x + 40, upperY - 26, '🔴 庄', {
        bg: '#881337',
        color: '#FFE4E6',
        border: '#FB7185',
        fontSize: 11,
        padX: 8,
        h: 20,
        noClamp: true,
      });
      drawMiniPokerCard(ctx, box.x + box.w * 0.42, upperY, 48, 68, hand.b[0][0], hand.b[0][1], hand.b[0][2], hand.bGold, hand.bBust);
      drawMiniPokerCard(ctx, box.x + box.w * 0.63, upperY, 48, 68, hand.b[1][0], hand.b[1][1], hand.b[1][2], hand.bGold, hand.bBust);
      drawBadge(ctx, box.x + box.w - 34, upperY, hand.bBadge, {
        bg: hand.bGold ? GOLD : (hand.bBust ? 'rgba(127,29,29,0.92)' : 'rgba(15,23,42,0.85)'),
        color: hand.bGold ? '#111827' : (hand.bBust ? '#FECDD3' : '#FFFFFF'),
        border: hand.bBust ? '#FB7185' : GOLD,
        fontSize: 10.5,
        padX: 6,
        h: 22,
        maxWidth: 58,
        noClamp: true,
      });

      // Divider VS
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(box.x + 16, box.y + box.h * 0.50);
      ctx.lineTo(box.x + box.w - 16, box.y + box.h * 0.50);
      ctx.stroke();
      drawBadge(ctx, cx, box.y + box.h * 0.50, 'VS · 8点最大', {
        bg: '#061D16',
        color: GOLD_LIGHT,
        border: 'rgba(250, 204, 21, 0.55)',
        fontSize: 11,
        padX: 10,
        h: 21,
        noClamp: true,
      });

      // Player Row
      const pBob = Math.sin(t * 4.2 + 1.5) * 2;
      drawSprite(ctx, assets.getEggy('blue', 'pose'), box.x + 40, lowerY + 4 + pBob, 48, 48, { shadow: true });
      drawBadge(ctx, box.x + 40, lowerY - 26, '🔵 闲', {
        bg: '#1E3A8A',
        color: '#DBEAFE',
        border: '#60A5FA',
        fontSize: 11,
        padX: 8,
        h: 20,
        noClamp: true,
      });
      drawMiniPokerCard(ctx, box.x + box.w * 0.42, lowerY, 48, 68, hand.p[0][0], hand.p[0][1], hand.p[0][2], hand.pGold, hand.pBust);
      drawMiniPokerCard(ctx, box.x + box.w * 0.63, lowerY, 48, 68, hand.p[1][0], hand.p[1][1], hand.p[1][2], hand.pGold, hand.pBust);
      drawBadge(ctx, box.x + box.w - 34, lowerY, hand.pBadge, {
        bg: hand.pGold ? GOLD : 'rgba(15,23,42,0.85)',
        color: hand.pGold ? '#111827' : '#FFFFFF',
        border: GOLD,
        fontSize: 10.5,
        padX: 6,
        h: 22,
        maxWidth: 58,
        noClamp: true,
      });

      if (taps === 0) {
        drawFeedFingerCue(ctx, box.x + box.w * 0.55, lowerY + 2, t, '点一下试翻天牌8点!');
      }

      drawFeedTrialBar(ctx, cx, m.trialY, taps, 3, {
        idleText: '👆 点牌桌试翻8点绝杀',
        progressPrefix: '🃏 牌神手气',
        doneText: '👑 赌神附体! 上桌压庄压闲赢筹码',
        accent: GOLD,
        maxWidth: bridge.getSymSafeWidth(m.trialY, 16),
      });

      drawPillButton(ctx, ctaRect, '上桌压庄压闲开牌', {
        icon: '🃏',
        bg: GOLD,
        bgBottom: '#D97706',
        border: '#FFFFFF',
        text: '#111827',
        fontSize: 19.5,
        shimmer: t,
      });

      juice.draw(ctx);
      ctx.restore();
    },
    cancel() {},
  };
}
