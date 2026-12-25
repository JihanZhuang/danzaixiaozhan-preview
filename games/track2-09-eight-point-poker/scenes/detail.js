import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  createJuice,
  drawBadge,
  drawCachedBg,
  drawPillButton,
  drawSprite,
  fillFittedText,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';

const SUITS = [
  { sym: '♠', red: false },
  { sym: '♥', red: true },
  { sym: '♦', red: true },
  { sym: '♣', red: false },
];

const RANKS = [
  { label: 'A', pt: 1, court: false },
  { label: '2', pt: 2, court: false },
  { label: '3', pt: 3, court: false },
  { label: '4', pt: 4, court: false },
  { label: '5', pt: 5, court: false },
  { label: '6', pt: 6, court: false },
  { label: '7', pt: 7, court: false },
  { label: '8', pt: 8, court: false },
  { label: '9', pt: 0, court: false },
  { label: '10', pt: 0, court: false },
  { label: 'J', pt: 0, court: true },
  { label: 'Q', pt: 0, court: true },
  { label: 'K', pt: 0, court: true },
];

const CHIP_DENOMS = [
  { label: '100', val: 100, color: '#38BDF8' },
  { label: '500', val: 500, color: '#A855F7' },
  { label: '2000', val: 2000, color: '#FB7185' },
  { label: '🔥全压', val: -1, color: '#FACC15' },
];

const BANKER_RED = '#E11D48';
const PLAYER_BLUE = '#2563EB';
const TIE_GREEN = '#10B981';
const GOLD = '#FACC15';
const GOLD_LIGHT = '#FEF08A';
const INITIAL_CHIPS = 1000;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function formatInt(n) {
  const s = Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return n < 0 ? `-${s}` : s;
}

function buildShuffledDeck() {
  const deck = [];
  for (let s = 0; s < SUITS.length; s++) {
    for (let r = 0; r < RANKS.length; r++) {
      deck.push({
        suit: SUITS[s].sym,
        isRed: SUITS[s].red,
        rank: RANKS[r].label,
        pt: RANKS[r].pt,
        court: RANKS[r].court,
      });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

function evalHandPoints(cards, revealedCount) {
  if (revealedCount <= 0 || !cards[0]) {
    return { ready: false, sum: 0, bust: false, isEight: false, text: '待翻牌' };
  }
  if (revealedCount === 1) {
    const p1 = cards[0].pt;
    return { ready: false, sum: p1, bust: false, isEight: false, text: `${p1} 点…` };
  }
  const sum = cards[0].pt + cards[1].pt;
  if (sum > 8) {
    return { ready: true, sum, bust: true, isEight: false, scoreRank: -1, text: '💥 超8爆牌' };
  }
  if (sum === 8) {
    return { ready: true, sum: 8, bust: false, isEight: true, scoreRank: 8, text: '👑 天牌8点' };
  }
  return { ready: true, sum, bust: false, isEight: false, scoreRank: sum, text: `${sum} 点` };
}

/**
 * Crisp luxury Poker card face — NO bottom-right point tag ("不需要牌的右下角还有点数"),
 * clean corner rank+suit, bold centerpiece suit, slide-in & pop animation!
 */
function drawPokerCard(ctx, cx, cy, w, h, card, flipProg, opts = {}) {
  const {
    highlightGold = false,
    isBust = false,
    slideProg = 1,
    shoeX = cx,
    shoeY = cy - 60,
    popScale = 1,
    tilt = 0,
  } = opts;

  const sp = clamp(slideProg, 0, 1);
  const easeSlide = 1 - Math.pow(1 - sp, 3);
  const drawX = shoeX + (cx - shoeX) * easeSlide;
  const drawY = shoeY + (cy - shoeY) * easeSlide;

  const p = clamp(flipProg, 0, 1);
  const scaleX = Math.max(0.06, Math.abs(p * 2 - 1)) * popScale;
  const scaleY = popScale;
  const showFront = p >= 0.5 && card != null;
  const r = Math.max(7, Math.round(w * 0.13));

  ctx.save();
  ctx.translate(drawX, drawY);
  if (tilt !== 0) ctx.rotate(tilt);
  ctx.scale(scaleX, scaleY);

  // Drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  roundRectPath(ctx, -w * 0.5 + 2, -h * 0.5 + 4, w, h, r);
  ctx.fill();

  if (!showFront) {
    // Royal Crimson & Gold Casino Back
    ctx.fillStyle = '#9F1239';
    roundRectPath(ctx, -w * 0.5, -h * 0.5, w, h, r);
    ctx.fill();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, -w * 0.5 + 5, -h * 0.5 + 5, w - 10, h - 10, Math.max(4, r - 3));
    ctx.stroke();

    fillFittedText(ctx, '♠', 0, 1, w - 18, Math.round(h * 0.30), {
      weight: 900,
      color: 'rgba(254, 240, 138, 0.78)',
    });
  } else {
    // Clean Classic Ivory Poker Front (No bottom-right point pill!)
    ctx.fillStyle = highlightGold ? '#FFFBEB' : (isBust ? '#FFF1F2' : '#FFFFFF');
    roundRectPath(ctx, -w * 0.5, -h * 0.5, w, h, r);
    ctx.fill();
    ctx.strokeStyle = highlightGold ? GOLD : (isBust ? '#FB7185' : '#CBD5E1');
    ctx.lineWidth = highlightGold ? 3 : (isBust ? 2.2 : 1.6);
    ctx.stroke();

    if (card.court || highlightGold) {
      ctx.strokeStyle = highlightGold ? 'rgba(250, 204, 21, 0.45)' : 'rgba(203, 213, 225, 0.55)';
      ctx.lineWidth = 1;
      roundRectPath(ctx, -w * 0.5 + 4, -h * 0.5 + 4, w - 8, h - 8, Math.max(4, r - 3));
      ctx.stroke();
    }

    const col = card.isRed ? '#E11D48' : '#0F172A';
    // Top-left rank & small suit pip
    fillFittedText(ctx, card.rank, -w * 0.5 + 13, -h * 0.5 + 13, 24, Math.round(h * 0.21), {
      weight: 900,
      family: '"Arial Black", system-ui, sans-serif',
      color: col,
      minSize: 10,
    });
    fillFittedText(ctx, card.suit, -w * 0.5 + 13, -h * 0.5 + 28, 18, Math.round(h * 0.16), {
      weight: 800,
      color: col,
      minSize: 8.5,
    });

    // Crisp Centerpiece Suit Emblem (slightly lower-right offset for classic balance)
    fillFittedText(ctx, card.suit, 2, 7, w * 0.68, Math.round(h * 0.45), {
      weight: 800,
      color: col,
      minSize: 18,
    });
  }

  ctx.restore();
}

function drawChipStack(ctx, cx, cy, amount, mainColor) {
  const discs = amount >= 5000 ? 5 : (amount >= 1500 ? 4 : (amount >= 500 ? 3 : 2));
  ctx.save();
  for (let i = 0; i < discs; i++) {
    const dy = cy - i * 3.2;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(cx, dy + 2, 11, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = mainColor;
    ctx.beginPath();
    ctx.ellipse(cx, dy, 11, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }
  ctx.restore();
}

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const juice = createJuice();

  assets.preload([
    ['eggies', 'black_pose'],
    ['eggies', 'black_sit'],
    ['eggies', 'blue_pose'],
    ['eggies', 'blue_sit'],
    ['eggies', 'yellow_pose'],
    ['eggies', 'red_cheer'],
    ['eggies', 'red_angry'],
  ]);

  let viewW = 390;
  let viewH = 844;
  let t = 0;

  // Player Chips, Borrowed Debt & Stats
  let chips = INITIAL_CHIPS;
  let borrowed = 0;
  let denomIdx = 0; // Default 100 chip selected
  let roundCount = 0;
  let winRounds = 0;
  let streak = 0;
  let peakNetWorth = INITIAL_CHIPS;
  let roadHistory = []; // Array of 'B' (庄), 'P' (闲), 'T' (和), max 10

  // Current Hand State
  let phase = 'betting'; // 'betting' | 'dealing' | 'settled'
  let betSide = null; // 'player' ('闲') | 'banker' ('庄')
  let betAmount = 0;
  let playerCards = [null, null];
  let bankerCards = [null, null];

  // 4 card slide-in & flip progress values [P0, B0, P1, B1]
  let slides = [1, 1, 1, 1];
  let flips = [0, 0, 0, 0];
  let cardPops = [0, 0, 0, 0];
  let dealClock = 0;
  let settleAnim = 0;
  let pEightCelebrated = false;
  let bEightCelebrated = false;

  let outcomeBanner = '买定离手 · 点下方压闲或压庄即刻发牌!';
  let outcomeColor = GOLD_LIGHT;
  let outcomeSide = null; // 'player' | 'banker' | 'tie'
  let borrowPulse = 0;
  let shareOpen = false;

  let flyingChips = [];

  // Interactive Hitboxes
  let shareBtnRect = { x: 0, y: 0, w: 72, h: 30 };
  let borrowBtnRect = { x: 0, y: 0, w: 110, h: 32 };
  let repayBtnRect = null;
  let tableHitRect = { x: 0, y: 0, w: 320, h: 320 };
  let denomRects = [];
  let betPlayerRect = { x: 20, y: 720, w: 165, h: 56 };
  let betBankerRect = { x: 205, y: 720, w: 165, h: 56 };
  let modalContinueRect = null;
  let modalResetRect = null;

  function getBorrowStep() {
    if (chips >= 10000 || borrowed >= 10000) return 5000;
    if (chips >= 3000 || borrowed >= 3000) return 2000;
    return 1000;
  }

  function getEffectiveBetAmount() {
    if (chips <= 0) return 0;
    const spec = CHIP_DENOMS[denomIdx];
    if (spec.val < 0) return chips; // 🔥全压
    return Math.min(chips, spec.val);
  }

  function spawnChipFlight(fx, fy, tx, ty, count, color) {
    for (let i = 0; i < count; i++) {
      flyingChips.push({
        sx: fx + (Math.random() - 0.5) * 26,
        sy: fy + (Math.random() - 0.5) * 14,
        tx: tx + (Math.random() - 0.5) * 28,
        ty: ty + (Math.random() - 0.5) * 14,
        prog: -i * 0.07,
        color,
      });
    }
  }

  function computeLayout(w, h) {
    viewW = w;
    viewH = h;
    const safe = bridge.getSafeRect();
    const cx = w * 0.5;

    // Row 1: Chips on left, Share on right (clear of Douyin top-right capsule)
    const row1Y = safe.top + 20;
    const rightSafe = bridge.getRightSafeX(row1Y, 12);
    const shareW = 72;
    const shareH = 30;
    shareBtnRect = {
      x: Math.round(Math.min(w - shareW - 14, rightSafe - shareW)),
      y: Math.round(row1Y - shareH * 0.5),
      w: shareW,
      h: shareH,
    };

    // Row 2: Borrow Chips & Repay Debt Bar
    const row2Y = safe.top + 54;
    const row2SymW = bridge.getSymSafeWidth(row2Y, 14);
    const barW = Math.min(344, row2SymW);
    const barL = Math.round(cx - barW * 0.5);
    const hasRepay = borrowed > 0 && chips > 0;
    const borrowW = hasRepay ? 114 : 132;
    borrowBtnRect = { x: barL, y: Math.round(row2Y - 15), w: borrowW, h: 30 };
    repayBtnRect = hasRepay
      ? { x: barL + borrowW + 8, y: Math.round(row2Y - 15), w: 96, h: 30 }
      : null;

    // Bottom Controls: Chip Denomination Pills + 压闲 / 压庄 Buttons (clear of bottom-right native audio icon!)
    const betH = 54;
    const betY = safe.bottom - betH - 8;
    const botSymW = bridge.getSymSafeWidth(betY + betH * 0.5, 48);
    const totalW = Math.min(288, Math.max(216, botSymW));
    const startX = Math.round(cx - totalW * 0.5);
    const betGap = 12;
    const singleBetW = Math.floor((totalW - betGap) * 0.5);

    betPlayerRect = { x: startX, y: betY, w: singleBetW, h: betH };
    betBankerRect = { x: startX + singleBetW + betGap, y: betY, w: singleBetW, h: betH };

    const denomY = betY - 38;
    const dGap = 6;
    const dW = Math.floor((totalW - dGap * (CHIP_DENOMS.length - 1)) / CHIP_DENOMS.length);
    denomRects = CHIP_DENOMS.map((d, idx) => ({
      x: startX + idx * (dW + dGap),
      y: denomY,
      w: dW,
      h: 30,
      spec: d,
      idx,
    }));

    // Middle Emerald Poker Felt Table
    const tableTop = row2Y + 23;
    const tableBot = denomY - 10;
    const tableSymW = bridge.getSymSafeWidth((tableTop + tableBot) * 0.5, 12);
    const tableW = Math.min(356, Math.max(250, tableSymW));
    const tableRect = {
      x: Math.round(cx - tableW * 0.5),
      y: tableTop,
      w: tableW,
      h: Math.max(220, tableBot - tableTop),
    };
    tableHitRect = tableRect;

    return { safe, cx, row1Y, row2Y, barL, barW, tableRect };
  }

  function handleBorrow() {
    if (phase === 'dealing') return;
    const step = getBorrowStep();
    chips += step;
    borrowed += step;
    borrowPulse = 1.0;
    audio.play('coin', 0.85, 1.12);
    const m = computeLayout(viewW, viewH);
    spawnChipFlight(borrowBtnRect.x + borrowBtnRect.w * 0.5, borrowBtnRect.y + 15, m.safe.left + 64, m.row1Y, 7, GOLD);
    juice.punch(5, 0, -1, 0.012);
    juice.floatText(viewW * 0.5, borrowBtnRect.y + 34, `💳 借入 +${formatInt(step)} 筹码!`, GOLD_LIGHT, 18);
  }

  function handleRepay() {
    if (phase === 'dealing' || borrowed <= 0 || chips <= 0) return;
    const pay = Math.min(chips, borrowed);
    chips -= pay;
    borrowed -= pay;
    audio.play('win', 0.72, 1.12);
    juice.ring(viewW * 0.5, borrowBtnRect.y + 15, 68, '#34D399');
    if (borrowed === 0) {
      juice.burst(viewW * 0.5, borrowBtnRect.y + 18, 12, ['#34D399', GOLD_LIGHT, '#FFFFFF'], 180, 5);
    }
    juice.floatText(
      viewW * 0.5,
      borrowBtnRect.y + 34,
      borrowed === 0 ? `🎉 欠款全部还清! 净剩 ${formatInt(chips)} 筹码` : `✨ 归还 ${formatInt(pay)} 筹码`,
      '#6EE7B7',
      17.5,
    );
  }

  function settleShowdown() {
    phase = 'settled';
    settleAnim = 1.0;
    roundCount++;

    const pEval = evalHandPoints(playerCards, 2);
    const bEval = evalHandPoints(bankerCards, 2);

    let winner = 'tie';
    if (pEval.scoreRank > bEval.scoreRank) winner = 'player';
    else if (bEval.scoreRank > pEval.scoreRank) winner = 'banker';

    outcomeSide = winner;
    roadHistory.push(winner === 'banker' ? 'B' : (winner === 'player' ? 'P' : 'T'));
    if (roadHistory.length > 10) roadHistory.shift();

    const m = computeLayout(viewW, viewH);
    const tr = m.tableRect;
    const tableMidX = tr.x + tr.w * 0.5;
    const winZoneY = winner === 'banker' ? tr.y + tr.h * 0.25 : (winner === 'player' ? tr.y + tr.h * 0.75 : tr.y + tr.h * 0.5);

    if (winner === 'tie') {
      chips += betAmount;
      audio.play('boing', 0.72, 1.06);
      outcomeBanner = `🤝 平局和牌 (${pEval.bust ? '庄闲双爆' : `同为${pEval.sum}点`}) · 原数退回 ${formatInt(betAmount)}`;
      outcomeColor = '#6EE7B7';
      spawnChipFlight(tableMidX, winZoneY, m.safe.left + 64, m.row1Y, 6, TIE_GREEN);
    } else if (winner === betSide) {
      const payout = betAmount * 2;
      chips += payout;
      winRounds++;
      streak++;
      const hitEight = (winner === 'player' ? pEval.isEight : bEval.isEight);
      const streakStr = streak >= 2 ? ` (${streak}连胜🔥)` : '';
      outcomeBanner = `${hitEight ? '👑 天牌8点绝杀! ' : '🎉 押中! '}${winner === 'banker' ? '庄赢' : '闲赢'} +${formatInt(betAmount)}${streakStr}`;
      outcomeColor = GOLD_LIGHT;

      audio.play('coin', 0.90, 1.08);
      if (hitEight || betAmount >= 1000 || streak >= 3) audio.play('win', 0.78, 1.06 + Math.min(0.18, streak * 0.03));
      juice.punch(hitEight ? 11 : 7, 0, -1, hitEight ? 0.024 : 0.015);
      juice.ring(tableMidX, winZoneY, hitEight ? 115 : 84, GOLD);
      juice.burst(tableMidX, winZoneY, hitEight ? 24 : 14, [GOLD, GOLD_LIGHT, '#FB7185', '#FFFFFF'], 250, 6.5);
      spawnChipFlight(tableMidX, winZoneY, m.safe.left + 64, m.row1Y, 11, GOLD);
      juice.floatText(tableMidX, winZoneY - 12, `+${formatInt(betAmount)}!`, GOLD_LIGHT, 23);
    } else {
      streak = 0;
      const winLabel = winner === 'banker'
        ? `庄 ${bEval.isEight ? '8点绝杀' : `${bEval.sum}点`} 赢`
        : `闲 ${pEval.isEight ? '8点绝杀' : `${pEval.sum}点`} 赢`;
      outcomeBanner = `💸 ${winLabel} · 输掉 ${formatInt(betAmount)} 筹码`;
      outcomeColor = '#FDA4AF';
      audio.play('crack', 0.70, 0.98);
      juice.punch(7, 0, 1, 0.014);
      if (chips === 0) {
        borrowPulse = 1.5;
      }
    }

    const netWorth = chips - borrowed;
    if (netWorth > peakNetWorth) {
      peakNetWorth = netWorth;
    }
    progress.score = Math.max(progress.score || 0, chips);
  }

  function fastForwardShowdown() {
    slides = [1, 1, 1, 1];
    flips = [1, 1, 1, 1];
    cardPops = [0, 0, 0, 0];
    settleShowdown();
  }

  function startBetAndDeal(side) {
    if (phase === 'dealing') {
      fastForwardShowdown();
      return;
    }

    const stake = getEffectiveBetAmount();
    if (stake <= 0) {
      borrowPulse = 1.6;
      audio.play('alarm', 0.55, 1.15);
      juice.punch(6, 1, 0, 0.012);
      juice.floatText(viewW * 0.5, borrowBtnRect.y + 38, '筹码为0! 点上方【借 +1,000】立马翻本!', GOLD_LIGHT, 16.5);
      return;
    }

    chips -= stake;
    betSide = side;
    betAmount = stake;
    phase = 'dealing';
    dealClock = 0;
    settleAnim = 0;
    outcomeSide = null;
    pEightCelebrated = false;
    bEightCelebrated = false;
    slides = [0, 0, 0, 0];
    flips = [0, 0, 0, 0];
    cardPops = [0, 0, 0, 0];

    // Pure fresh random 52-card deal every single hand!
    const deck = buildShuffledDeck();
    playerCards = [deck[0], deck[2]];
    bankerCards = [deck[1], deck[3]];

    outcomeBanner = `${side === 'banker' ? '🔴 已压庄' : '🔵 已压闲'} ${formatInt(stake)} · 正在发牌开点…`;
    outcomeColor = '#E2E8F0';

    const btn = side === 'banker' ? betBankerRect : betPlayerRect;
    const m = computeLayout(viewW, viewH);
    const targetY = side === 'banker'
      ? m.tableRect.y + m.tableRect.h * 0.25
      : m.tableRect.y + m.tableRect.h * 0.75;
    spawnChipFlight(btn.x + btn.w * 0.5, btn.y + 12, m.tableRect.x + 48, targetY + 26, 7, side === 'banker' ? BANKER_RED : PLAYER_BLUE);
    audio.play('click', 0.80, 1.15);
  }

  function resetGame() {
    chips = INITIAL_CHIPS;
    borrowed = 0;
    denomIdx = 0;
    roundCount = 0;
    winRounds = 0;
    streak = 0;
    peakNetWorth = INITIAL_CHIPS;
    roadHistory = [];
    phase = 'betting';
    betSide = null;
    betAmount = 0;
    playerCards = [null, null];
    bankerCards = [null, null];
    slides = [1, 1, 1, 1];
    flips = [0, 0, 0, 0];
    cardPops = [0, 0, 0, 0];
    settleAnim = 0;
    outcomeBanner = '买定离手 · 点下方压闲或压庄即刻发牌!';
    outcomeColor = GOLD_LIGHT;
    outcomeSide = null;
    shareOpen = false;
    flyingChips = [];
    juice.clear();
  }

  function update(dt) {
    t += dt;
    if (borrowPulse > 0) borrowPulse = Math.max(0, borrowPulse - dt * 1.3);
    if (settleAnim > 0) settleAnim = Math.max(0, settleAnim - dt * 2.4);
    for (let i = 0; i < 4; i++) {
      if (cardPops[i] > 0) cardPops[i] = Math.max(0, cardPops[i] - dt * 4.5);
    }

    for (let i = flyingChips.length - 1; i >= 0; i--) {
      const fc = flyingChips[i];
      fc.prog += dt * 3.4;
      if (fc.prog >= 1) {
        flyingChips.splice(i, 1);
      }
    }

    if (phase === 'dealing') {
      const prevClock = dealClock;
      dealClock += dt;

      // Swift physical slide from dealer shoe: [0..0.14], [0.04..0.18], [0.08..0.22], [0.12..0.26]
      for (let i = 0; i < 4; i++) {
        slides[i] = clamp((dealClock - i * 0.04) / 0.16, 0, 1);
      }

      // Suspenseful 4-card flip cadence:
      // P0 (0.14..0.34) -> B0 (0.38..0.58) -> P1 (0.70..0.94, decisive!) -> B1 (1.02..1.26, climax!)
      const flipStarts = [0.14, 0.38, 0.70, 1.02];
      const flipDurs = [0.20, 0.20, 0.24, 0.24];
      for (let i = 0; i < 4; i++) {
        if (prevClock < flipStarts[i] && dealClock >= flipStarts[i]) {
          audio.play('pop', i >= 2 ? 0.72 : 0.54, i >= 2 ? 1.18 : (1.04 + i * 0.06));
          cardPops[i] = i >= 2 ? 1.0 : 0.5;
        }
        flips[i] = clamp((dealClock - flipStarts[i]) / flipDurs[i], 0, 1);
      }

      // Instant Natural-8 chime right as 2nd card crosses face-up!
      if (!pEightCelebrated && flips[2] >= 0.65) {
        pEightCelebrated = true;
        const pEv = evalHandPoints(playerCards, 2);
        if (pEv.isEight) audio.play('combo', 0.68, 1.15);
      }
      if (!bEightCelebrated && flips[3] >= 0.65) {
        bEightCelebrated = true;
        const bEv = evalHandPoints(bankerCards, 2);
        if (bEv.isEight) audio.play('combo', 0.68, 1.22);
      }

      if (dealClock >= 1.30) {
        fastForwardShowdown();
      }
    }

    juice.update(dt);
  }

  function drawTopChipBar(ctx, m) {
    const { safe, row1Y, barL, barW } = m;
    const netWorth = chips - borrowed;

    // Row 1 Left: Current Chips + Optional Hot Streak Flame
    const maxLeftW = Math.max(120, shareBtnRect.x - (safe.left + 12) - 8);
    const streakSuffix = streak >= 2 ? `  🔥${streak}连胜` : '';
    fillFittedText(ctx, `🪙 筹码 ${formatInt(chips)}${streakSuffix}`, safe.left + 12, row1Y, maxLeftW, 20.5, {
      weight: 900,
      align: 'left',
      color: chips > 0 ? GOLD_LIGHT : '#FB7185',
      minSize: 13.5,
    });

    // Row 1 Right: Share Stats Button
    drawPillButton(ctx, shareBtnRect, '战绩', {
      icon: '📤',
      bg: '#143328',
      bgBottom: '#0A1F18',
      border: GOLD,
      text: GOLD_LIGHT,
      fontSize: 13,
      radius: 15,
    });

    // Row 2: Borrow Chips + Repay + Net Worth Readout
    const step = getBorrowStep();
    const pulseHighlight = chips === 0 || borrowPulse > 0.05;
    drawPillButton(ctx, borrowBtnRect, `借 +${formatInt(step)}`, {
      icon: '💳',
      bg: pulseHighlight ? GOLD : '#1E293B',
      bgBottom: pulseHighlight ? '#D97706' : '#0F172A',
      border: GOLD,
      text: pulseHighlight ? '#111827' : GOLD_LIGHT,
      fontSize: 12.5,
      radius: 15,
      shimmer: chips === 0 ? t : null,
    });

    let infoLeft = borrowBtnRect.x + borrowBtnRect.w + 10;
    if (repayBtnRect) {
      const canClearAll = chips >= borrowed;
      drawPillButton(ctx, repayBtnRect, canClearAll ? '还清欠款' : '还筹码', {
        icon: '✨',
        bg: canClearAll ? '#059669' : '#065F46',
        bgBottom: '#064E3B',
        border: canClearAll ? GOLD_LIGHT : '#34D399',
        text: '#ECFDF5',
        fontSize: 12,
        radius: 15,
        shimmer: canClearAll ? t + 0.4 : null,
      });
      infoLeft = repayBtnRect.x + repayBtnRect.w + 8;
    }

    const infoRight = barL + barW;
    const infoW = Math.max(72, infoRight - infoLeft);
    const debtText = borrowed > 0
      ? `已借 ${formatInt(borrowed)} · 净 ${netWorth >= 0 ? '+' : ''}${formatInt(netWorth)}`
      : `净赢 ${netWorth - INITIAL_CHIPS >= 0 ? '+' : ''}${formatInt(netWorth - INITIAL_CHIPS)}`;
    fillFittedText(ctx, debtText, infoRight, m.row2Y, infoW, 11.5, {
      weight: 800,
      align: 'right',
      color: borrowed > 0 ? '#FDA4AF' : '#A7F3D0',
      minSize: 9,
    });
  }

  function drawPokerFeltTable(ctx, m) {
    const tr = m.tableRect;
    const midX = tr.x + tr.w * 0.5;
    const midY = tr.y + tr.h * 0.5;
    const shoeX = midX;
    const shoeY = tr.y + 12;

    ctx.save();
    // Rich Emerald Casino Felt Table with Gold Trim
    ctx.fillStyle = '#093829';
    roundRectPath(ctx, tr.x, tr.y, tr.w, tr.h, 24);
    ctx.fill();
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(254, 240, 138, 0.20)';
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, tr.x + 7, tr.y + 7, tr.w - 14, tr.h - 14, 18);
    ctx.stroke();

    const zoneH = (tr.h - 62) * 0.5;
    const cardH = clamp(Math.round(zoneH * 0.66), 66, 94);
    const cardW = Math.round(cardH * 0.71);
    const cardsCenterX = tr.x + tr.w * 0.54;
    const cardGap = 10;
    const avatarX = tr.x + 46;
    const scoreX = tr.x + tr.w - 46;

    // === UPPER ZONE: 🔴 庄 (BANKER) ===
    const bankerCy = tr.y + 16 + zoneH * 0.50;
    const bRevCount = (flips[1] >= 0.5 ? 1 : 0) + (flips[3] >= 0.5 ? 1 : 0);
    const bEval = evalHandPoints(bankerCards, bRevCount);
    const bWon = phase === 'settled' && outcomeSide === 'banker';
    const bLost = phase === 'settled' && outcomeSide === 'player';

    if (bWon) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.15)';
      roundRectPath(ctx, tr.x + 12, tr.y + 11, tr.w - 24, zoneH - 2, 16);
      ctx.fill();
    }

    const bEggImg = bLost || (bEval.bust && bRevCount === 2)
      ? assets.getEggy('black', 'sit')
      : assets.getEggy('black', 'pose');
    const bBounce = bWon ? -Math.sin(settleAnim * Math.PI) * 10 : Math.sin(t * 3.8) * 1.8;
    const bShake = (bEval.bust && bRevCount === 2 && settleAnim > 0) ? Math.sin(t * 42) * 3 : 0;
    drawSprite(ctx, bEggImg, avatarX + bShake, bankerCy + 6 + bBounce, 54, 54, { shadow: true });

    drawBadge(ctx, avatarX, bankerCy - 29, bWon ? '👑 庄赢' : '🔴 庄家', {
      bg: bWon ? GOLD : '#881337',
      color: bWon ? '#111827' : '#FFE4E6',
      border: bWon ? '#FFFFFF' : '#FB7185',
      fontSize: 11.5,
      padX: 8,
      h: 21,
      maxWidth: 74,
      noClamp: true,
    });

    if (betSide === 'banker' && phase !== 'betting') {
      drawChipStack(ctx, avatarX - 24, bankerCy + 34, betAmount, BANKER_RED);
      drawBadge(ctx, avatarX + 6, bankerCy + 35, `押 ${formatInt(betAmount)}`, {
        bg: GOLD,
        color: '#111827',
        border: '#FFFFFF',
        fontSize: 10,
        padX: 6,
        h: 18,
        maxWidth: 72,
        noClamp: true,
      });
    }

    const bGold = bEval.isEight && bRevCount === 2;
    const bBust = bEval.bust && bRevCount === 2;
    drawPokerCard(
      ctx,
      cardsCenterX - (cardW + cardGap) * 0.5,
      bankerCy + 2,
      cardW,
      cardH,
      bankerCards[0],
      flips[1],
      {
        highlightGold: bGold,
        isBust: bBust,
        slideProg: slides[1],
        shoeX,
        shoeY,
        popScale: 1 + Math.sin(cardPops[1] * Math.PI) * 0.06,
        tilt: bBust ? -0.04 : 0,
      },
    );
    drawPokerCard(
      ctx,
      cardsCenterX + (cardW + cardGap) * 0.5,
      bankerCy + 2,
      cardW,
      cardH,
      bankerCards[1],
      flips[3],
      {
        highlightGold: bGold,
        isBust: bBust,
        slideProg: slides[3],
        shoeX,
        shoeY,
        popScale: 1 + Math.sin(cardPops[3] * Math.PI) * 0.09,
        tilt: bBust ? 0.05 : 0,
      },
    );

    drawBadge(ctx, scoreX, bankerCy + 2, phase === 'betting' && roundCount === 0 ? '? 点' : bEval.text, {
      bg: bEval.isEight ? GOLD : (bEval.bust ? 'rgba(127, 29, 29, 0.94)' : 'rgba(15, 23, 42, 0.88)'),
      color: bEval.isEight ? '#111827' : (bEval.bust ? '#FECDD3' : '#F8FAFC'),
      border: bEval.isEight ? '#FFFFFF' : (bEval.bust ? '#FB7185' : 'rgba(255,255,255,0.28)'),
      fontSize: 11.5,
      padX: 7,
      h: 25,
      maxWidth: 82,
      noClamp: true,
    });

    // === CENTER DIVIDER: OUTCOME BANNER + 10-ROUND ROAD-MAP BEADS ===
    const stripCy = midY - 4;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tr.x + 16, stripCy - 21);
    ctx.lineTo(tr.x + tr.w - 16, stripCy - 21);
    ctx.moveTo(tr.x + 16, stripCy + 21);
    ctx.lineTo(tr.x + tr.w - 16, stripCy + 21);
    ctx.stroke();

    fillFittedText(ctx, outcomeBanner, midX, stripCy - 7, tr.w - 26, 12.8, {
      weight: 900,
      color: outcomeColor,
      minSize: 9.5,
    });

    if (roadHistory.length === 0) {
      fillFittedText(ctx, '每局52张随机洗牌 · 压闲或压庄 · 1赔1秒结算', midX, stripCy + 10, tr.w - 28, 10.5, {
        weight: 700,
        color: 'rgba(167, 243, 208, 0.82)',
        minSize: 8.5,
      });
    } else {
      const beadR = 7.2;
      const stepB = 18.5;
      const totalBeadW = (roadHistory.length - 1) * stepB;
      const startBx = midX - totalBeadW * 0.5 + 18;
      fillFittedText(ctx, '路单', startBx - 24, stripCy + 10, 30, 9.8, {
        weight: 800,
        color: '#A7F3D0',
      });
      for (let i = 0; i < roadHistory.length; i++) {
        const hItem = roadHistory[i];
        const bx = startBx + i * stepB;
        const by = stripCy + 10;
        const isLatest = i === roadHistory.length - 1;
        ctx.fillStyle = hItem === 'B' ? BANKER_RED : (hItem === 'P' ? PLAYER_BLUE : TIE_GREEN);
        ctx.beginPath();
        ctx.arc(bx, by, beadR, 0, Math.PI * 2);
        ctx.fill();
        if (isLatest) {
          ctx.strokeStyle = GOLD_LIGHT;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        fillFittedText(ctx, hItem === 'B' ? '庄' : (hItem === 'P' ? '闲' : '和'), bx, by + 0.5, 13, 8.2, {
          weight: 900,
          color: '#FFFFFF',
          minSize: 7.2,
        });
      }
    }

    // === LOWER ZONE: 🔵 闲 (PLAYER) ===
    const playerCy = tr.y + tr.h - 24 - zoneH * 0.50;
    const pRevCount = (flips[0] >= 0.5 ? 1 : 0) + (flips[2] >= 0.5 ? 1 : 0);
    const pEval = evalHandPoints(playerCards, pRevCount);
    const pWon = phase === 'settled' && outcomeSide === 'player';
    const pLost = phase === 'settled' && outcomeSide === 'banker';

    if (pWon) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.15)';
      roundRectPath(ctx, tr.x + 12, stripCy + 24, tr.w - 24, zoneH - 2, 16);
      ctx.fill();
    }

    const pEggImg = pLost || (pEval.bust && pRevCount === 2)
      ? assets.getEggy('blue', 'sit')
      : assets.getEggy('blue', 'pose');
    const pBounce = pWon ? -Math.sin(settleAnim * Math.PI) * 10 : Math.sin(t * 3.8 + 1.4) * 1.8;
    const pShake = (pEval.bust && pRevCount === 2 && settleAnim > 0) ? Math.sin(t * 42) * 3 : 0;
    drawSprite(ctx, pEggImg, avatarX + pShake, playerCy + 6 + pBounce, 54, 54, { shadow: true });

    drawBadge(ctx, avatarX, playerCy - 29, pWon ? '👑 闲赢' : '🔵 闲家', {
      bg: pWon ? GOLD : '#1E3A8A',
      color: pWon ? '#111827' : '#DBEAFE',
      border: pWon ? '#FFFFFF' : '#60A5FA',
      fontSize: 11.5,
      padX: 8,
      h: 21,
      maxWidth: 74,
      noClamp: true,
    });

    if (betSide === 'player' && phase !== 'betting') {
      drawChipStack(ctx, avatarX - 24, playerCy + 34, betAmount, PLAYER_BLUE);
      drawBadge(ctx, avatarX + 6, playerCy + 35, `押 ${formatInt(betAmount)}`, {
        bg: GOLD,
        color: '#111827',
        border: '#FFFFFF',
        fontSize: 10,
        padX: 6,
        h: 18,
        maxWidth: 72,
        noClamp: true,
      });
    }

    const pGold = pEval.isEight && pRevCount === 2;
    const pBust = pEval.bust && pRevCount === 2;
    drawPokerCard(
      ctx,
      cardsCenterX - (cardW + cardGap) * 0.5,
      playerCy + 2,
      cardW,
      cardH,
      playerCards[0],
      flips[0],
      {
        highlightGold: pGold,
        isBust: pBust,
        slideProg: slides[0],
        shoeX,
        shoeY,
        popScale: 1 + Math.sin(cardPops[0] * Math.PI) * 0.06,
        tilt: pBust ? -0.04 : 0,
      },
    );
    drawPokerCard(
      ctx,
      cardsCenterX + (cardW + cardGap) * 0.5,
      playerCy + 2,
      cardW,
      cardH,
      playerCards[1],
      flips[2],
      {
        highlightGold: pGold,
        isBust: pBust,
        slideProg: slides[2],
        shoeX,
        shoeY,
        popScale: 1 + Math.sin(cardPops[2] * Math.PI) * 0.09,
        tilt: pBust ? 0.05 : 0,
      },
    );

    drawBadge(ctx, scoreX, playerCy + 2, phase === 'betting' && roundCount === 0 ? '? 点' : pEval.text, {
      bg: pEval.isEight ? GOLD : (pEval.bust ? 'rgba(127, 29, 29, 0.94)' : 'rgba(15, 23, 42, 0.88)'),
      color: pEval.isEight ? '#111827' : (pEval.bust ? '#FECDD3' : '#F8FAFC'),
      border: pEval.isEight ? '#FFFFFF' : (pEval.bust ? '#FB7185' : 'rgba(255,255,255,0.28)'),
      fontSize: 11.5,
      padX: 7,
      h: 25,
      maxWidth: 82,
      noClamp: true,
    });

    // Always-present subtle 1-line rule legend on the inner bottom rim (since card corners have no point labels!)
    fillFittedText(ctx, 'A~8按牌面计点 · 9/10/J/Q/K计0点 · 8点最大 · 超8爆牌', midX, tr.y + tr.h - 13, tr.w - 30, 9.5, {
      weight: 700,
      color: 'rgba(167, 243, 208, 0.62)',
      minSize: 8,
    });

    ctx.restore();
  }

  function drawBettingControls(ctx) {
    // 1. Chip Denomination Selector Row
    for (let i = 0; i < denomRects.length; i++) {
      const dr = denomRects[i];
      const active = i === denomIdx;
      const underFunded = dr.spec.val > 0 && chips > 0 && chips < dr.spec.val;
      ctx.save();
      ctx.globalAlpha = (!active && underFunded) ? 0.62 : 1.0;
      ctx.fillStyle = active ? dr.spec.color : 'rgba(15, 23, 42, 0.82)';
      roundRectPath(ctx, dr.x, dr.y, dr.w, dr.h, 15);
      ctx.fill();
      ctx.strokeStyle = active ? '#FFFFFF' : 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = active ? 2.2 : 1.2;
      ctx.stroke();
      fillFittedText(ctx, dr.spec.label, dr.x + dr.w * 0.5, dr.y + dr.h * 0.5 + 0.5, dr.w - 10, 12.5, {
        weight: 900,
        color: active ? '#0F172A' : '#E2E8F0',
        minSize: 9.5,
      });
      ctx.restore();
    }

    // 2. Side-by-Side 压闲 / 压庄 Buttons
    const effStake = getEffectiveBetAmount();
    const subStr = phase === 'dealing'
      ? '点此秒开牌'
      : (effStake > 0 ? `押 ${formatInt(effStake)} 筹码` : '点上方借筹码');

    drawPillButton(ctx, betPlayerRect, '压闲', {
      icon: '🔵',
      bg: '#3B82F6',
      bgBottom: '#1D4ED8',
      border: betSide === 'player' && phase === 'dealing' ? GOLD : '#BFDBFE',
      text: '#FFFFFF',
      fontSize: 19,
      subLabel: subStr,
      radius: 26,
      shimmer: phase !== 'dealing' && chips > 0 ? t : null,
    });

    drawPillButton(ctx, betBankerRect, '压庄', {
      icon: '🔴',
      bg: '#F43F5E',
      bgBottom: '#BE123C',
      border: betSide === 'banker' && phase === 'dealing' ? GOLD : '#FECDD3',
      text: '#FFFFFF',
      fontSize: 19,
      subLabel: subStr,
      radius: 26,
      shimmer: phase !== 'dealing' && chips > 0 ? t + 0.7 : null,
    });
  }

  function drawFlyingChips(ctx) {
    for (let i = 0; i < flyingChips.length; i++) {
      const fc = flyingChips[i];
      if (fc.prog < 0) continue;
      const p = clamp(fc.prog, 0, 1);
      const ease = 1 - (1 - p) * (1 - p);
      const x = fc.sx + (fc.tx - fc.sx) * ease;
      const y = fc.sy + (fc.ty - fc.sy) * ease - Math.sin(p * Math.PI) * 26;
      ctx.save();
      ctx.fillStyle = fc.color;
      ctx.beginPath();
      ctx.arc(x, y, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawShareModal(ctx, w, h) {
    if (!shareOpen) {
      modalContinueRect = null;
      modalResetRect = null;
      return;
    }

    ctx.save();
    ctx.fillStyle = 'rgba(4, 12, 9, 0.88)';
    ctx.fillRect(0, 0, w, h);

    const topSafe = Math.max(74, Math.round(h * 0.115));
    const botSafe = Math.max(28, Math.round(h * 0.045));
    const availH = Math.max(320, h - topSafe - botSafe);

    const cw = Math.min(w - 32, 336);
    const ch = Math.min(availH, 424);
    const midX = Math.round(w * 0.5);
    const cx = Math.round(midX - cw * 0.5);
    const cy = Math.round(topSafe + Math.max(0, (availH - ch) * 0.5));
    const k = clamp(ch / 424, 0.78, 1.0);

    const netWorth = chips - borrowed;
    const netGain = netWorth - INITIAL_CHIPS;
    const winRate = roundCount > 0 ? Math.round((winRounds / roundCount) * 100) : 0;

    ctx.fillStyle = '#0A261D';
    roundRectPath(ctx, cx, cy, cw, ch, 24);
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    roundRectPath(ctx, cx, cy, cw, ch, 24);
    ctx.stroke();

    let curY = cy + Math.round(18 * k);
    fillFittedText(ctx, '🃏 蛋仔决战8点 · 牌桌战绩单', midX, curY + 12, cw - 28, Math.round(18 * k), {
      weight: 900,
      color: GOLD_LIGHT,
      minSize: 13,
    });
    curY += Math.round(32 * k);

    const eggImg = netGain >= 1000
      ? assets.getEggy('red', 'cheer')
      : (netGain >= 0 ? assets.getEggy('yellow', 'pose') : assets.getEggy('red', 'angry'));
    const imgH = Math.round(72 * k);
    drawSprite(ctx, eggImg, midX, curY + imgH * 0.5, imgH, imgH, { shadow: true });
    curY += imgH + Math.round(10 * k);

    const boxW = cw - 32;
    const boxH = Math.round(144 * k);
    const boxX = Math.round(midX - boxW * 0.5);
    ctx.fillStyle = '#071B14';
    roundRectPath(ctx, boxX, curY, boxW, boxH, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    fillFittedText(ctx, `当前筹码 ${formatInt(chips)}  (已借 ${formatInt(borrowed)})`, midX, curY + Math.round(22 * k), boxW - 18, Math.round(12 * k), {
      weight: 700,
      color: '#A7F3D0',
      minSize: 9.5,
    });
    fillFittedText(
      ctx,
      `净盈亏 ${netGain >= 0 ? '+' : ''}${formatInt(netGain)}`,
      midX,
      curY + Math.round(54 * k),
      boxW - 22,
      Math.round(28 * k),
      {
        weight: 900,
        color: netGain >= 0 ? GOLD_LIGHT : '#FB7185',
        minSize: 16,
      },
    );

    const divY = curY + Math.round(82 * k);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(boxX + 14, divY);
    ctx.lineTo(boxX + boxW - 14, divY);
    ctx.moveTo(midX, divY + 8);
    ctx.lineTo(midX, curY + boxH - 8);
    ctx.stroke();

    const leftCol = Math.round(boxX + boxW * 0.27);
    const rightCol = Math.round(boxX + boxW * 0.73);
    fillFittedText(ctx, '对局场次', leftCol, divY + Math.round(18 * k), boxW * 0.44, Math.round(11.5 * k), {
      weight: 700,
      color: '#94A3B8',
    });
    fillFittedText(ctx, `${roundCount} 局`, leftCol, divY + Math.round(42 * k), boxW * 0.44, Math.round(19 * k), {
      weight: 900,
      color: '#FFFFFF',
    });

    fillFittedText(ctx, '押中胜率', rightCol, divY + Math.round(18 * k), boxW * 0.44, Math.round(11.5 * k), {
      weight: 700,
      color: '#94A3B8',
    });
    fillFittedText(ctx, `${winRate}%`, rightCol, divY + Math.round(42 * k), boxW * 0.44, Math.round(19 * k), {
      weight: 900,
      color: GOLD_LIGHT,
    });

    curY += boxH + Math.round(12 * k);
    fillFittedText(ctx, '📸 战绩卡已生成 · 截图即可分享牌桌战绩', midX, curY + Math.round(8 * k), cw - 24, Math.round(11.5 * k), {
      weight: 700,
      color: GOLD_LIGHT,
    });
    curY += Math.round(24 * k);

    const btnW = cw - 40;
    const btnX = Math.round(midX - btnW * 0.5);
    const btn1H = Math.max(42, Math.round(46 * k));
    modalContinueRect = { x: btnX, y: curY, w: btnW, h: btn1H };
    drawPillButton(ctx, modalContinueRect, '返回继续发牌', {
      bg: GOLD,
      bgBottom: '#D97706',
      text: '#111827',
      fontSize: Math.round(17.5 * k),
    });

    curY += btn1H + Math.round(8 * k);
    const btn2H = Math.max(36, Math.round(38 * k));
    modalResetRect = { x: btnX, y: curY, w: btnW, h: btn2H };
    drawPillButton(ctx, modalResetRect, '重置 1,000 筹码新开局', {
      bg: '#143328',
      bgBottom: '#0A1F18',
      border: 'rgba(167, 243, 208, 0.35)',
      text: '#D1FAE5',
      fontSize: Math.round(13.5 * k),
    });

    ctx.restore();
  }

  function pointer(type, pt) {
    if (type !== 'pointerdown') return;
    audio.unlock();

    if (shareOpen) {
      if (modalContinueRect && hitRect(pt, modalContinueRect)) {
        audio.play('click', 0.65);
        shareOpen = false;
        return;
      }
      if (modalResetRect && hitRect(pt, modalResetRect)) {
        audio.play('boing', 0.72);
        resetGame();
        return;
      }
      return;
    }

    if (hitRect(pt, shareBtnRect)) {
      audio.play('win', 0.68);
      shareOpen = true;
      return;
    }

    // Tapping anywhere on the felt table while dealing fast-forwards to instant showdown!
    if (phase === 'dealing' && hitRect(pt, tableHitRect)) {
      audio.play('pop', 0.65, 1.2);
      fastForwardShowdown();
      return;
    }

    if (hitRect(pt, borrowBtnRect)) {
      handleBorrow();
      return;
    }

    if (repayBtnRect && hitRect(pt, repayBtnRect)) {
      handleRepay();
      return;
    }

    for (let i = 0; i < denomRects.length; i++) {
      if (hitRect(pt, denomRects[i])) {
        denomIdx = i;
        audio.play('click', 0.65, 1.05 + i * 0.06);
        return;
      }
    }

    if (hitRect(pt, betPlayerRect)) {
      startBetAndDeal('player');
      return;
    }

    if (hitRect(pt, betBankerRect)) {
      startBetAndDeal('banker');
    }
  }

  function draw(ctx, w, h) {
    drawCachedBg(ctx, w, h, '#04140F', '#08261D', '#061D16');
    const m = computeLayout(w, h);

    ctx.save();
    juice.applyShake(ctx, w, h);
    drawTopChipBar(ctx, m);
    drawPokerFeltTable(ctx, m);
    drawBettingControls(ctx);
    drawFlyingChips(ctx);
    ctx.restore();

    juice.draw(ctx);
    drawShareModal(ctx, w, h);
  }

  return {
    playable() { return true; },
    layout(w, h) { computeLayout(w, h); },
    update,
    pointer,
    draw,
    restart: resetGame,
    cancel() {},
  };
}
