import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  createJuice,
  drawBadge,
  drawCachedBg,
  drawPillButton,
  drawResultCard,
  drawSprite,
  fillFittedText,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';
import {
  CHARM_TIERS,
  SALON_CUSTOMERS,
  drawManicureHandStage,
  drawNailCharm,
} from '../nail-art.js';
import { ensureSalonAudio } from '../salon-audio.js';

const NAIL_COUNT = 5;
const SOCKETS_PER_NAIL = 2; // 0 = 指尖主钻位, 1 = 甲心雕花位 -> 10 spacious sockets across 5 fingers!
const TOTAL_SOCKETS = NAIL_COUNT * SOCKETS_PER_NAIL;
const BOX_SLOTS = 4;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function vibrateShortSafe() {
  try {
    if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') {
      dy.vibrateShort({});
    }
  } catch (_) {}
}

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const salonAudio = ensureSalonAudio(progress, audio);
  const juice = createJuice();

  assets.preload([
    ['eggies', 'pink_std'],
    ['eggies', 'pink_pose'],
    ['eggies', 'yellow_std'],
    ['eggies', 'yellow_pose'],
    ['eggies', 'blue_std'],
    ['eggies', 'blue_pose'],
    ['eggies', 'green_happy'],
    ['eggies', 'green_pose'],
    ['eggies', 'red_std'],
    ['eggies', 'red_cheer'],
    ['eggies', 'black_std'],
    ['eggies', 'black_pose'],
  ]);

  let viewW = 390;
  let viewH = 844;
  let t = 0;

  let customerIdx = 0;
  let beautyScore = 0;
  let wishBonusTotal = 0;
  let wishCompleted = 0;
  let wishLv = 4;
  let mergeCount = 0;
  let mergeStreak = 0;
  let streakTimer = 0;
  let uvSweepTimer = 0;
  let refreshCount = 0;
  let highestUnlocked = 3;
  const unlockedSet = new Set([1, 2, 3]);
  let showcaseOpen = false;
  let luckyBoxActive = false;

  // 10 nail sockets (0 = empty, 1..16 = charm tier)
  const sockets = new Int16Array(TOTAL_SOCKETS);
  const socketPop = new Float32Array(TOTAL_SOCKETS);
  const socketCenters = Array.from({ length: TOTAL_SOCKETS }, () => ({ x: 0, y: 0 }));
  const nailRects = Array.from({ length: NAIL_COUNT }, () => ({ cx: 0, cy: 0, w: 58, h: 108 }));

  // 4 refreshing blind-box tray slots (0 = picked/empty, 1..15 = charm tier, -1 = Wildcard Rainbow +1 Gem!)
  const boxItems = new Int16Array(BOX_SLOTS);
  const boxPop = new Float32Array(BOX_SLOTS);
  const boxRects = Array.from({ length: BOX_SLOTS }, () => ({ x: 0, y: 0, w: 68, h: 68 }));

  // Flying charm animations [{ fromX, fromY, toX, toY, lv, prog, onDone }]
  const flyingCharms = [];

  // Drag-and-drop state (supports dragging from box OR rearranging/merging directly between nails!)
  const drag = {
    active: false,
    pointerId: -1,
    sourceType: '', // 'box' | 'socket'
    sourceIdx: -1,
    lv: 0,
    startX: 0,
    startY: 0,
    x: 0,
    y: 0,
    moved: false,
  };

  let eggyCheerTimer = 0;
  let eggySpeech = '💅 点盒里饰品贴指甲，同款合成解锁16阶高定大钻！';
  let banner = { text: '', color: '#9D174D', border: '#F472B6', timer: 0 };

  // Hitboxes (preserve exact rects for automated action tests)
  let refreshBtnRect = { x: 16, y: 740, w: 112, h: 46 };
  let autoMergeBtnRect = { x: 134, y: 740, w: 104, h: 46 };
  let themeBtnRect = { x: 244, y: 740, w: 84, h: 46 };
  let showcaseBtnRect = { x: 280, y: 54, w: 94, h: 28 };
  let resultBtns = null;

  function showBanner(text, color = '#9D174D', border = '#F472B6', duration = 2.0) {
    banner = { text, color, border, timer: duration };
  }

  function recalcBeautyScore() {
    let sum = mergeCount * 45 + wishBonusTotal;
    for (let i = 0; i < TOTAL_SOCKETS; i++) {
      const lv = sockets[i];
      if (lv > 0) sum += Math.round(25 * Math.pow(1.62, lv - 1));
    }
    beautyScore = Math.max(beautyScore, sum);
    progress.bestNailScore = Math.max(progress.bestNailScore || 0, beautyScore);
    progress.score = Math.max(progress.score || 0, beautyScore);
  }

  function checkWishCompletion(lv, sx, sy) {
    if (lv < wishLv) return false;
    const completedLv = wishLv;
    const bonus = 300 + completedLv * 90;
    wishBonusTotal += bonus;
    wishCompleted++;
    wishLv = Math.min(16, Math.max(wishLv + 1, lv + 1));
    uvSweepTimer = 0.78;
    eggyCheerTimer = 1.6;
    const doneName = CHARM_TIERS[completedLv - 1].name;
    const nextName = CHARM_TIERS[wishLv - 1].name;
    eggySpeech = `🎉 心愿达成 +${bonus}！下个想做 Lv.${wishLv} ${nextName}`;
    salonAudio.playSfx('evolve', 0.92, 1.12, 20);
    audio.play('win', 0.65, 1.08);
    juice.hitStop(0.042);
    juice.flash('#FCE7F3', 0.34, 0.24);
    juice.punch(7.5, 0, -1, 0.018);
    if (sx && sy) {
      juice.ring(sx, sy, 98, '#EC4899');
      juice.burst(sx, sy, 24, ['#F59E0B', '#EC4899', '#38BDF8', '#A855F7', '#FFFFFF'], 255, 6.2);
      juice.floatText(sx, sy - 38, `✨ UV固色心愿达成 +${bonus}!`, '#FEF08A', 15);
    }
    showBanner(`👑 VIP心愿达成【${doneName}】+${bonus}魅力 · 下一目标 Lv.${wishLv}【${nextName}】!`, '#B45309', '#F59E0B', 2.6);
    recalcBeautyScore();
    return true;
  }

  function unlockTier(lv, sx, sy) {
    if (lv < 1 || lv > 16) return;
    const isNew = !unlockedSet.has(lv);
    unlockedSet.add(lv);
    if (lv > highestUnlocked) highestUnlocked = lv;
    const fulfilledWish = checkWishCompletion(lv, sx, sy);
    if (isNew && lv >= 4 && !fulfilledWish) {
      const info = CHARM_TIERS[lv - 1];
      uvSweepTimer = 0.62;
      eggyCheerTimer = 1.4;
      eggySpeech = `💖 哇！新变化 Lv.${lv}【${info.name}】好闪耀！`;
      salonAudio.playSfx('evolve', 0.88, 1.04 + Math.min(0.28, lv * 0.016), 25);
      juice.hitStop(0.032);
      juice.flash('#FFF1F2', 0.25, 0.18);
      showBanner(`🎉 解锁第 ${unlockedSet.size}/16 种新饰品：Lv.${lv}【${info.name}】!`, '#B45309', '#F59E0B', 2.3);
      if (sx && sy) {
        juice.ring(sx, sy, 86, '#F59E0B');
        juice.burst(sx, sy, 20, ['#F59E0B', '#EC4899', '#38BDF8', '#FFFFFF'], 240, 6);
      }
    }
  }

  function refreshBlindBox(isFreeAuto = false) {
    refreshCount++;
    luckyBoxActive = (refreshCount % 4 === 0);

    const presentLevels = [];
    let emptyCount = 0;
    for (let i = 0; i < TOTAL_SOCKETS; i++) {
      if (sockets[i] > 0 && sockets[i] < 16) presentLevels.push(sockets[i]);
      else if (sockets[i] === 0) emptyCount++;
    }

    const baseMin = clamp(Math.floor(highestUnlocked * 0.35), 1, 8);
    const baseSpan = clamp(Math.max(3, Math.floor(highestUnlocked * 0.55)), 3, 6);

    for (let s = 0; s < BOX_SLOTS; s++) {
      boxPop[s] = 1.0;
      if (luckyBoxActive && s === BOX_SLOTS - 1 && presentLevels.length > 0) {
        boxItems[s] = -1;
        continue;
      }
      const forceMatch = presentLevels.length > 0 && (s < 2 || (emptyCount <= 2 && s < 3));
      if (forceMatch) {
        const sorted = presentLevels.slice().sort((a, b) => a - b);
        const pickPool = sorted.slice(0, Math.min(4, sorted.length));
        boxItems[s] = pickPool[(s + refreshCount) % pickPool.length];
      } else {
        const bonus = luckyBoxActive ? 1 : 0;
        const lv = clamp(baseMin + bonus + Math.floor(Math.random() * baseSpan), 1, Math.min(15, highestUnlocked));
        boxItems[s] = lv;
      }
    }

    if (!isFreeAuto) {
      vibrateShortSafe();
      salonAudio.playSfx(luckyBoxActive ? 'evolve' : 'chime', 0.78, luckyBoxActive ? 1.15 : 1.04);
      if (luckyBoxActive) {
        showBanner('🌈 刷出【欧皇闪耀盲盒】！内含高阶大钻与万能+1星钻！', '#B45309', '#F59E0B', 2.2);
      }
    }
  }

  function findPairOnNails() {
    for (let i = 0; i < TOTAL_SOCKETS; i++) {
      const lv = sockets[i];
      if (lv <= 0 || lv >= 16) continue;
      for (let j = i + 1; j < TOTAL_SOCKETS; j++) {
        if (sockets[j] === lv) return [i, j];
      }
    }
    return null;
  }

  function bumpMergeStreak() {
    mergeStreak = streakTimer > 0 ? Math.min(18, mergeStreak + 1) : 1;
    streakTimer = 4.6;
  }

  function executeSocketMerge(targetIdx, incomingLv) {
    const curLv = sockets[targetIdx];
    const dest = socketCenters[targetIdx];

    if (incomingLv === -1) {
      if (curLv <= 0 || curLv >= 16) return false;
      const newLv = Math.min(16, curLv + 1);
      sockets[targetIdx] = newLv;
      socketPop[targetIdx] = 1.0;
      mergeCount++;
      bumpMergeStreak();
      eggyCheerTimer = 1.1;
      const info = CHARM_TIERS[newLv - 1];
      eggySpeech = `🪄 万能星钻点化！直升 Lv.${newLv}【${info.name}】！`;
      vibrateShortSafe();
      salonAudio.playSfx('evolve', 0.88, 1.0 + Math.min(0.45, (mergeStreak - 1) * 0.08));
      juice.hitStop(0.025);
      juice.punch(5.5, 0, -1, 0.014);
      juice.ring(dest.x, dest.y, 68, '#F59E0B');
      juice.burst(dest.x, dest.y, 18, ['#F43F5E', '#F59E0B', '#34D399', '#38BDF8', '#FFFFFF'], 220, 5.5);
      juice.floatText(
        dest.x,
        dest.y - 26,
        mergeStreak >= 2 ? `🪄 直升 Lv.${newLv} · 连合×${mergeStreak}!` : `🪄 直升 Lv.${newLv} ${info.name}!`,
        '#FEF08A',
        13.5,
      );
      unlockTier(newLv, dest.x, dest.y);
      recalcBeautyScore();
      return true;
    }

    if (curLv === incomingLv && curLv < 16) {
      const newLv = curLv + 1;
      sockets[targetIdx] = newLv;
      socketPop[targetIdx] = 1.0;
      mergeCount++;
      bumpMergeStreak();
      eggyCheerTimer = 0.95;
      const info = CHARM_TIERS[newLv - 1];
      eggySpeech = mergeStreak >= 2
        ? `🔥 丝滑连合 ×${mergeStreak}！进化 Lv.${newLv}【${info.name}】！`
        : `✨ 合成升级 Lv.${newLv}【${info.name}】！太显白啦~`;
      vibrateShortSafe();
      salonAudio.playSfx('evolve', 0.84, 0.98 + Math.min(0.48, (mergeStreak - 1) * 0.08));
      salonAudio.playSfx('chime', 0.62, 1.10 + Math.min(0.32, newLv * 0.02));
      juice.hitStop(0.020);
      juice.punch(4.8, 0, -1, 0.012);
      juice.ring(dest.x, dest.y, 62, '#EC4899');
      juice.burst(dest.x, dest.y, 15, ['#F59E0B', '#EC4899', '#A855F7', '#FFFFFF'], 200, 5.2);
      juice.floatText(
        dest.x,
        dest.y - 24,
        mergeStreak >= 2 ? `✨ Lv.${newLv} ${info.name} ×${mergeStreak}!` : `✨ Lv.${newLv} ${info.name}!`,
        '#FEF08A',
        13.2,
      );
      unlockTier(newLv, dest.x, dest.y);
      recalcBeautyScore();
      return true;
    }

    if (curLv === 0) {
      sockets[targetIdx] = incomingLv;
      socketPop[targetIdx] = 0.88;
      vibrateShortSafe();
      salonAudio.playSfx('chime', 0.78, 0.96 + Math.min(0.35, incomingLv * 0.025));
      juice.ring(dest.x, dest.y, 40, '#F472B6');
      juice.burst(dest.x, dest.y, 7, ['#F9A8D4', '#FDE68A', '#FFFFFF'], 125, 3.8);
      unlockTier(incomingLv, dest.x, dest.y);
      recalcBeautyScore();
      return true;
    }

    return false;
  }

  function checkAutoBoxRefill() {
    let anyLeft = false;
    for (let i = 0; i < BOX_SLOTS; i++) {
      if (boxItems[i] !== 0) {
        anyLeft = true;
        break;
      }
    }
    if (!anyLeft && flyingCharms.length === 0) {
      refreshBlindBox(true);
      salonAudio.playSfx('chime', 0.72, 1.20);
      showBanner('🎁 饰品盲盒已自动上新！继续挑同款冲心愿大钻~', '#9D174D', '#F472B6', 1.7);
    }
  }

  function pickBoxSlotSmart(slotIdx) {
    const lv = boxItems[slotIdx];
    if (lv === 0) return;

    const bRect = boxRects[slotIdx];
    const startX = bRect.x + bRect.w * 0.5;
    const startY = bRect.y + bRect.h * 0.5;

    let targetSocket = -1;

    if (lv === -1) {
      let bestLv = 0;
      for (let i = 0; i < TOTAL_SOCKETS; i++) {
        if (sockets[i] > bestLv && sockets[i] < 16) {
          bestLv = sockets[i];
          targetSocket = i;
        }
      }
      if (targetSocket === -1) {
        targetSocket = 4;
        boxItems[slotIdx] = 0;
        executeSocketMerge(targetSocket, 4);
        checkAutoBoxRefill();
        return;
      }
    } else {
      for (let i = 0; i < TOTAL_SOCKETS; i++) {
        if (sockets[i] === lv && lv < 16) {
          targetSocket = i;
          break;
        }
      }
      if (targetSocket === -1) {
        const order = [4, 2, 6, 5, 3, 7, 0, 8, 1, 9];
        for (let k = 0; k < order.length; k++) {
          if (sockets[order[k]] === 0) {
            targetSocket = order[k];
            break;
          }
        }
      }
    }

    if (targetSocket === -1) {
      const pair = findPairOnNails();
      if (pair) {
        const [a, b] = pair;
        const lvPair = sockets[a];
        sockets[b] = 0;
        executeSocketMerge(a, lvPair);
        targetSocket = b;
      } else {
        audio.play('click', 0.5, 0.85);
        showBanner('💡 指甲已满！点左下【刷新饰品盒】必出同款可合饰品！', '#B45309', '#F59E0B', 2.0);
        return;
      }
    }

    boxItems[slotIdx] = 0;
    const dest = socketCenters[targetSocket];
    audio.play('click', 0.45, 1.18);

    flyingCharms.push({
      fromX: startX,
      fromY: startY,
      toX: dest.x,
      toY: dest.y,
      lv,
      prog: 0,
      onDone: () => {
        if (lv === -1 && sockets[targetSocket] > 0 && sockets[targetSocket] < 16) {
          executeSocketMerge(targetSocket, -1);
        } else if (sockets[targetSocket] === lv && lv < 16) {
          executeSocketMerge(targetSocket, lv);
        } else if (sockets[targetSocket] === 0) {
          executeSocketMerge(targetSocket, lv === -1 ? 4 : lv);
        } else {
          for (let i = 0; i < TOTAL_SOCKETS; i++) {
            if ((sockets[i] === lv && lv < 16) || sockets[i] === 0) {
              executeSocketMerge(i, lv === -1 ? 4 : lv);
              break;
            }
          }
        }
        checkAutoBoxRefill();
      },
    });
  }

  function triggerOneTapChainMerge() {
    let mergedAny = false;
    let guard = 0;
    while (guard++ < 12) {
      const pair = findPairOnNails();
      if (!pair) break;
      const [a, b] = pair;
      const lv = sockets[a];
      sockets[b] = 0;
      executeSocketMerge(a, lv);
      mergedAny = true;
    }
    if (mergedAny) {
      uvSweepTimer = Math.max(uvSweepTimer, 0.55);
      showBanner('✨ 指甲同款已一键连环合成！腾出空位继续冲高阶大钻~', '#9D174D', '#EC4899', 1.9);
    } else {
      audio.play('click', 0.45, 0.9);
      showBanner('👇 从下方饰品盒点选发光同款，飞入指甲即可合成升级！', '#9D174D', '#F472B6', 1.7);
    }
  }

  function resetSalon() {
    sockets.fill(0);
    socketPop.fill(0);
    flyingCharms.length = 0;
    beautyScore = 0;
    wishBonusTotal = 0;
    wishCompleted = 0;
    wishLv = 4;
    mergeCount = 0;
    mergeStreak = 0;
    streakTimer = 0;
    uvSweepTimer = 0;
    refreshCount = 0;
    highestUnlocked = 3;
    unlockedSet.clear();
    unlockedSet.add(1);
    unlockedSet.add(2);
    unlockedSet.add(3);
    showcaseOpen = false;

    // Starter manicure setup so the player sees gorgeous charms & immediate merge pairs right away!
    sockets[2] = 2; // Index tip: Cream Pearl Lv.2
    sockets[4] = 3; // Middle tip: Sakura Flower Lv.3
    sockets[6] = 1; // Ring tip: Diamond Stud Lv.1
    recalcBeautyScore();

    boxItems[0] = 3; // Matches Middle finger Lv.3 -> instant Lv.4 Heart Gem (completes first VIP Wish!)
    boxItems[1] = 2; // Matches Index finger Lv.2 -> instant Lv.3 Sakura!
    boxItems[2] = 1; // Matches Ring finger Lv.1 -> instant Lv.2 Pearl!
    boxItems[3] = 2;
    for (let i = 0; i < BOX_SLOTS; i++) boxPop[i] = 1.0;

    eggySpeech = '💅 点盒里发光同款贴指甲，先帮我合出 Lv.4【蜜桃爱心钻】吧！';
    showBanner('🎁 点下方【可合成!】饰品飞入升级 · 拖动指甲可自由换位排版', '#9D174D', '#F472B6', 2.6);
  }

  function computeLayout(w, h) {
    viewW = w;
    viewH = h;
    const safe = bridge.getSafeRect();
    const cx = w * 0.5;

    // Bottom Action Bar (strictly clearing Douyin's bottom-right native 🔊 icon!)
    const btnH = 44;
    const btnY = Math.round(safe.bottom - btnH - 10);
    const leftX = Math.max(12, Math.round(safe.left + 4));
    const rightSafe = Math.min(w - 48, Math.round(bridge.getRightSafeX(btnY + btnH * 0.5, 46)));
    const barW = Math.max(236, rightSafe - leftX);
    const gap = 7;
    const w1 = Math.floor((barW - gap * 2) * 0.36);
    const w2 = Math.floor((barW - gap * 2) * 0.33);
    const w3 = barW - gap * 2 - w1 - w2;

    refreshBtnRect = { x: leftX, y: btnY, w: w1, h: btnH };
    autoMergeBtnRect = { x: leftX + w1 + gap, y: btnY, w: w2, h: btnH };
    themeBtnRect = { x: leftX + w1 + gap + w2 + gap, y: btnY, w: w3, h: btnH };

    // 4-Slot Refreshing Blind-Box Tray above Action Bar
    const boxTrayH = 92;
    const boxTrayY = btnY - boxTrayH - 10;
    const traySymW = bridge.getSymSafeWidth(boxTrayY + boxTrayH * 0.5, 12);
    const trayW = Math.min(356, Math.max(276, traySymW));
    const trayX = Math.round(cx - trayW * 0.5);
    const slotGap = 8;
    const slotPad = 12;
    const slotW = Math.floor((trayW - slotPad * 2 - slotGap * 3) / 4);
    const slotH = 58;
    for (let i = 0; i < BOX_SLOTS; i++) {
      boxRects[i] = {
        x: trayX + slotPad + i * (slotW + slotGap),
        y: boxTrayY + 26,
        w: slotW,
        h: slotH,
      };
    }

    // Top Header + 16-Tier Codex Strip + Showcase Button
    const headerTop = safe.top + 8;
    showcaseBtnRect = {
      x: Math.round(safe.right - 96),
      y: headerTop + 2,
      w: 88,
      h: 28,
    };

    // VIP Eggy Customer + K-Beauty Porcelain Hand & 5 Almond Nails Stage!
    const stageTop = headerTop + 68;
    const stageBot = boxTrayY - 10;

    const cardTop = stageTop + 60;
    const cardH = Math.max(176, stageBot - cardTop);
    const nailsCenterY = Math.round(cardTop + cardH * 0.30);
    const handSpanW = Math.min(282, safe.width - 52);
    const nailSpacing = handSpanW / NAIL_COUNT;
    const baseNailW = clamp(nailSpacing * 0.65, 31, 38);
    const baseNailH = clamp(cardH * 0.34, 72, 86);
    const archOffsets = [30, 8, -6, 9, 32];
    const wScales = [0.85, 0.95, 1.00, 0.95, 0.93];
    const hScales = [0.88, 0.96, 1.02, 0.96, 0.90];
    const fingerAngles = [-0.105, -0.046, 0, 0.046, 0.110];

    for (let n = 0; n < NAIL_COUNT; n++) {
      const ang = fingerAngles[n];
      const nailW = Math.round(baseNailW * wScales[n]);
      const nailH = Math.round(baseNailH * hScales[n]);
      const ncx = Math.round(cx + (n - 2) * nailSpacing);
      const ncy = Math.round(nailsCenterY + archOffsets[n]);
      nailRects[n] = { cx: ncx, cy: ncy, w: nailW, h: nailH, angle: ang };

      const upDist = nailH * 0.19;
      const dnDist = nailH * 0.21;
      socketCenters[n * 2] = {
        x: Math.round(ncx + Math.sin(ang) * upDist),
        y: Math.round(ncy - Math.cos(ang) * upDist),
      };
      socketCenters[n * 2 + 1] = {
        x: Math.round(ncx - Math.sin(ang) * dnDist),
        y: Math.round(ncy + Math.cos(ang) * dnDist),
      };
    }

    return {
      safe,
      cx,
      headerTop,
      stageTop,
      stageBot,
      cardTop,
      cardH,
      nailsCenterY,
      trayX,
      trayY: boxTrayY,
      trayW,
      trayH: boxTrayH,
    };
  }

  function findHitSocket(pt, maxDist = 28) {
    let best = -1;
    let bestD = maxDist;
    for (let i = 0; i < TOTAL_SOCKETS; i++) {
      const sc = socketCenters[i];
      const d = Math.hypot(pt.x - sc.x, pt.y - sc.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  function update(dt) {
    t += dt;
    const simDt = juice.consumeDt(dt);
    juice.update(dt);
    if (simDt <= 0) return;

    if (eggyCheerTimer > 0) eggyCheerTimer = Math.max(0, eggyCheerTimer - simDt);
    if (banner.timer > 0) banner.timer = Math.max(0, banner.timer - simDt);
    if (uvSweepTimer > 0) uvSweepTimer = Math.max(0, uvSweepTimer - simDt);
    if (streakTimer > 0) {
      streakTimer = Math.max(0, streakTimer - simDt);
      if (streakTimer === 0) mergeStreak = 0;
    }
    for (let i = 0; i < TOTAL_SOCKETS; i++) {
      if (socketPop[i] > 0) socketPop[i] = Math.max(0, socketPop[i] - simDt * 4.5);
    }
    for (let i = 0; i < BOX_SLOTS; i++) {
      if (boxPop[i] > 0) boxPop[i] = Math.max(0, boxPop[i] - simDt * 4.5);
    }
    for (let i = flyingCharms.length - 1; i >= 0; i--) {
      const fc = flyingCharms[i];
      fc.prog += simDt * 4.6;
      if (fc.prog >= 1) {
        flyingCharms.splice(i, 1);
        fc.onDone();
      }
    }
  }

  function pointer(type, pt) {
    computeLayout(viewW, viewH);

    if (type === 'pointerdown') {
      audio.unlock();
      salonAudio.preloadAll();
      salonAudio.ensureBgm(0.50);

      if (showcaseOpen) {
        if (resultBtns?.btnRect && hitRect(pt, resultBtns.btnRect)) {
          salonAudio.playSfx('chime', 0.72, 1.08);
          showcaseOpen = false;
          return;
        }
        if (resultBtns?.extraRect && hitRect(pt, resultBtns.extraRect)) {
          salonAudio.playSfx('evolve', 0.80, 1.06);
          customerIdx = (customerIdx + 1) % SALON_CUSTOMERS.length;
          resetSalon();
          return;
        }
        return;
      }

      if (hitRect(pt, showcaseBtnRect)) {
        vibrateShortSafe();
        salonAudio.playSfx('evolve', 0.82, 1.06);
        showcaseOpen = true;
        return;
      }

      if (hitRect(pt, refreshBtnRect)) {
        refreshBlindBox(false);
        return;
      }

      if (hitRect(pt, autoMergeBtnRect)) {
        triggerOneTapChainMerge();
        return;
      }

      if (hitRect(pt, themeBtnRect)) {
        customerIdx = (customerIdx + 1) % SALON_CUSTOMERS.length;
        const cust = SALON_CUSTOMERS[customerIdx];
        uvSweepTimer = 0.48;
        eggyCheerTimer = 0.9;
        eggySpeech = `🎨 换上【${cust.name}】新甲油底色！超级显白~`;
        vibrateShortSafe();
        salonAudio.playSfx('chime', 0.76, 1.15);
        juice.ring(viewW * 0.5, nailRects[2].cy, 92, cust.nailBase);
        return;
      }

      for (let i = 0; i < BOX_SLOTS; i++) {
        if (boxItems[i] !== 0 && hitRect(pt, boxRects[i])) {
          drag.active = true;
          drag.pointerId = pt.id ?? 0;
          drag.sourceType = 'box';
          drag.sourceIdx = i;
          drag.lv = boxItems[i];
          drag.startX = pt.x;
          drag.startY = pt.y;
          drag.x = pt.x;
          drag.y = pt.y;
          drag.moved = false;
          return;
        }
      }

      const hitSock = findHitSocket(pt, 30);
      if (hitSock !== -1 && sockets[hitSock] > 0) {
        drag.active = true;
        drag.pointerId = pt.id ?? 0;
        drag.sourceType = 'socket';
        drag.sourceIdx = hitSock;
        drag.lv = sockets[hitSock];
        drag.startX = pt.x;
        drag.startY = pt.y;
        drag.x = pt.x;
        drag.y = pt.y;
        drag.moved = false;
      }
      return;
    }

    if (type === 'pointermove') {
      if (!drag.active || (pt.id ?? 0) !== drag.pointerId) return;
      drag.x = pt.x;
      drag.y = pt.y;
      if (Math.hypot(pt.x - drag.startX, pt.y - drag.startY) > 9) {
        drag.moved = true;
      }
      return;
    }

    if (type === 'pointerup' || type === 'pointercancel') {
      if (!drag.active || (pt.id ?? 0) !== drag.pointerId) return;
      const wasMoved = drag.moved;
      const srcType = drag.sourceType;
      const srcIdx = drag.sourceIdx;
      const lv = drag.lv;
      drag.active = false;

      if (!wasMoved) {
        if (srcType === 'box') {
          pickBoxSlotSmart(srcIdx);
        } else if (srcType === 'socket') {
          for (let j = 0; j < TOTAL_SOCKETS; j++) {
            if (j !== srcIdx && sockets[j] === lv && lv < 16) {
              sockets[srcIdx] = 0;
              executeSocketMerge(j, lv);
              return;
            }
          }
          socketPop[srcIdx] = 0.7;
          salonAudio.playSfx('chime', 0.55, 1.12);
        }
        return;
      }

      const dropSock = findHitSocket(pt, 36);
      if (dropSock === -1) return;

      if (srcType === 'box') {
        if (executeSocketMerge(dropSock, lv)) {
          boxItems[srcIdx] = 0;
          checkAutoBoxRefill();
        } else if (lv > 0 && sockets[dropSock] > 0) {
          const sibling = dropSock % 2 === 0 ? dropSock + 1 : dropSock - 1;
          if (executeSocketMerge(sibling, lv)) {
            boxItems[srcIdx] = 0;
            checkAutoBoxRefill();
          }
        }
      } else if (srcType === 'socket' && dropSock !== srcIdx) {
        if (sockets[dropSock] === lv && lv < 16) {
          sockets[srcIdx] = 0;
          executeSocketMerge(dropSock, lv);
        } else {
          const tmp = sockets[dropSock];
          sockets[dropSock] = lv;
          sockets[srcIdx] = tmp;
          socketPop[dropSock] = 0.8;
          socketPop[srcIdx] = 0.6;
          salonAudio.playSfx('chime', 0.60, 1.06);
        }
      }
    }
  }

  function buildShowcaseInfo() {
    const cust = SALON_CUSTOMERS[customerIdx];
    const wishNote = wishCompleted > 0 ? ` · 达成 ${wishCompleted} 次VIP心愿` : '';
    if (highestUnlocked >= 12 || beautyScore >= 8000) {
      return {
        title: '👑 SSS · 蛋仔岛殿堂美甲宗师!',
        badge: `解锁 ${unlockedSet.size}/16 种百变饰品${wishNote}`,
        subtitle: `最高进化 Lv.${highestUnlocked}【${CHARM_TIERS[highestUnlocked - 1].name}】· 全岛蛋仔排队预约!`,
        img: assets.getEggy(cust.eggyId, cust.eggyId === 'red' ? 'pose' : (cust.eggyId === 'green' ? 'happy' : 'pose')),
        accent: '#D97706',
      };
    }
    if (highestUnlocked >= 7 || beautyScore >= 2000) {
      return {
        title: '💎 SS · 闪耀高定美甲主理人!',
        badge: `解锁 ${unlockedSet.size}/16 种百变饰品${wishNote}`,
        subtitle: `最高进化 Lv.${highestUnlocked}【${CHARM_TIERS[highestUnlocked - 1].name}】· 继续合成冲传世神钻!`,
        img: assets.getEggy(cust.eggyId, cust.eggyId === 'green' ? 'happy' : 'pose'),
        accent: '#EC4899',
      };
    }
    return {
      title: '💅 S · 甜心盲盒美甲师!',
      badge: `解锁 ${unlockedSet.size}/16 种百变饰品${wishNote}`,
      subtitle: `最高进化 Lv.${highestUnlocked}【${CHARM_TIERS[highestUnlocked - 1].name}】· 还有 ${16 - unlockedSet.size} 种惊喜变化等你合!`,
      img: assets.getEggy(cust.eggyId, 'std'),
      accent: '#0284C7',
    };
  }

  function draw(ctx, w, h) {
    const m = computeLayout(w, h);
    const cust = SALON_CUSTOMERS[customerIdx];
    // High-key sunlit sakura-cream K-Beauty pastel daylight table!
    drawCachedBg(ctx, w, h, '#FFF5F8', '#FFE4EE', '#FCE7F3');

    ctx.save();
    // Soft diagonal sunlit boutique window rays (zero CanvasGradient!)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.beginPath();
    ctx.moveTo(w * 0.06, 0);
    ctx.lineTo(w * 0.34, 0);
    ctx.lineTo(w * 0.04, h * 0.52);
    ctx.lineTo(-w * 0.16, h * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w * 0.66, 0);
    ctx.lineTo(w * 0.92, 0);
    ctx.lineTo(w * 0.56, h * 0.62);
    ctx.lineTo(w * 0.34, h * 0.54);
    ctx.closePath();
    ctx.fill();

    // Floating pastel pearl bokeh & golden star dust
    for (let gy = 30; gy < h; gy += 52) {
      for (let gx = 24; gx < w; gx += 52) {
        const px = gx + ((gy / 52) % 2) * 24;
        ctx.fillStyle = (gx + gy) % 3 === 0 ? 'rgba(244, 114, 182, 0.15)' : 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.arc(px, gy, (gx + gy) % 3 === 0 ? 2.5 : 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    juice.applyShake(ctx, w, h);

    // === 1. TOP HEADER: Frosted Rose Status Veil + Porcelain-White Beauty Badges + 16-Tier Codex + 📸成品秀 ===
    const { safe, cx, headerTop } = m;
    ctx.fillStyle = 'rgba(190, 24, 93, 0.22)';
    ctx.fillRect(0, 0, w, Math.max(0, safe.top - 4));
    drawBadge(ctx, safe.left + 64, headerTop + 16, `💖 魅力 ${beautyScore.toLocaleString()}`, {
      bg: '#FFFFFF',
      color: '#BE185D',
      border: '#F472B6',
      fontSize: 12.5,
      h: 27,
      padX: 10,
      maxWidth: 124,
    });

    drawBadge(ctx, cx + 10, headerTop + 16, `✨变化图鉴 ${unlockedSet.size}/16`, {
      bg: '#FFFFFF',
      color: '#7E22CE',
      border: '#C084FC',
      fontSize: 11.5,
      h: 27,
      padX: 9,
      maxWidth: 118,
    });

    drawPillButton(ctx, showcaseBtnRect, '📸 成品秀', {
      bg: '#F59E0B',
      bgBottom: '#D97706',
      text: '#FFFFFF',
      border: '#FEF08A',
      fontSize: 12.5,
    });

    // 16-Tier Evolution Progress Mini-Gem Strip (Porcelain Pearl Track)
    const stripW = Math.min(352, safe.width - 14);
    const stripX = Math.round(cx - stripW * 0.5);
    const stripY = headerTop + 38;
    const cellW = stripW / 16;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
    roundRectPath(ctx, stripX - 3, stripY - 2, stripW + 6, 24, 9);
    ctx.fill();
    ctx.strokeStyle = '#F9A8D4';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    for (let lv = 1; lv <= 16; lv++) {
      const gx = stripX + (lv - 0.5) * cellW;
      const gy = stripY + 10;
      if (lv === wishLv) {
        // Pulsing VIP Wish Target Ring on the 16-tier strip!
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(gx, gy, 8.8 + Math.sin(t * 7) * 1.1, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (unlockedSet.has(lv)) {
        drawNailCharm(ctx, gx, gy, 7.6, lv, t, assets, false);
      } else {
        ctx.fillStyle = lv === wishLv ? 'rgba(245, 158, 11, 0.45)' : 'rgba(219, 39, 119, 0.20)';
        ctx.beginPath();
        ctx.arc(gx, gy, lv === wishLv ? 4.4 : 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // === 2. EGGY VIP CUSTOMER BOOTH + ACTIVE WISH ORDER ===
    const eggyAreaY = m.stageTop + 30;
    const eggyX = safe.left + 50;
    const bounce = eggyCheerTimer > 0 ? Math.abs(Math.sin(t * 14)) * 7 : Math.sin(t * 3.8) * 2.5;
    const poseName = eggyCheerTimer > 0
      ? (cust.eggyId === 'green' ? 'happy' : 'pose')
      : (cust.eggyId === 'green' ? 'pose' : 'std');

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(eggyX, eggyAreaY - bounce + 2, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F9A8D4';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    drawSprite(ctx, assets.getEggy(cust.eggyId, poseName), eggyX, eggyAreaY - bounce, 56, 56, {
      rot: Math.sin(t * 4.2) * 0.05,
      shadow: true,
    });

    // Porcelain-White VIP Speech Bubble with Active Wish Goal
    const bubX = eggyX + 36;
    const bubW = Math.max(160, safe.right - bubX - 10);
    ctx.fillStyle = 'rgba(190, 24, 93, 0.09)';
    roundRectPath(ctx, bubX + 1, eggyAreaY - 19, bubW, 43, 13);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    roundRectPath(ctx, bubX, eggyAreaY - 22, bubW, 43, 13);
    ctx.fill();
    ctx.strokeStyle = '#F472B6';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const wishName = CHARM_TIERS[wishLv - 1].name;
    fillFittedText(ctx, `👑 ${cust.name} · 🎯心愿:Lv.${wishLv} ${wishName}`, bubX + 10, eggyAreaY - 10, bubW - 22, 10.4, {
      weight: 900,
      align: 'left',
      minSize: 8.2,
      color: '#BE185D',
    });
    fillFittedText(ctx, eggySpeech, bubX + 10, eggyAreaY + 8, bubW - 22, 10.6, {
      weight: 800,
      align: 'left',
      minSize: 8.2,
      color: '#6B2148',
    });

    // === 3. K-BEAUTY VANITY MAT + QUILTED SILK HAND-PILLOW + PORCELAIN HAND & 5 ALMOND NAILS ===
    const cushionW = Math.min(356, safe.width - 12);
    const cushionY = m.cardTop;
    const cushionH = m.cardH;
    const stageRect = { x: Math.round(cx - cushionW * 0.5), y: cushionY, w: cushionW, h: cushionH };

    const highestLvs = [];
    for (let n = 0; n < NAIL_COUNT; n++) {
      highestLvs.push(Math.max(sockets[n * 2], sockets[n * 2 + 1]));
    }
    drawManicureHandStage(ctx, stageRect, nailRects, cust, highestLvs, t);

    // UV Nail Lamp Shimmer Sweep on VIP Wish / New Tier / Chain Merge!
    if (uvSweepTimer > 0) {
      const p = 1 - uvSweepTimer / 0.78;
      const sx = stageRect.x - 40 + (stageRect.w + 80) * p;
      ctx.save();
      ctx.globalAlpha = Math.sin(clamp(p, 0, 1) * Math.PI) * 0.34;
      ctx.fillStyle = '#C084FC';
      ctx.beginPath();
      ctx.moveTo(sx - 24, stageRect.y + 8);
      ctx.lineTo(sx + 28, stageRect.y + 8);
      ctx.lineTo(sx - 8, stageRect.y + stageRect.h - 8);
      ctx.lineTo(sx - 60, stageRect.y + stageRect.h - 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Merge Combo Streak Pill at top-center of vanity mat when active (`mergeStreak >= 2`)
    if (mergeStreak >= 2 && streakTimer > 0 && banner.timer <= 0) {
      drawBadge(ctx, cx, cushionY + 14, `🔥 丝滑连合 ×${mergeStreak} · 手感火热!`, {
        bg: '#FFF1F2',
        color: '#BE185D',
        border: '#F472B6',
        fontSize: 11.2,
        h: 22,
        padX: 10,
        maxWidth: 196,
      });
    }

    // Highlight matching pair on nails if present!
    const nailPair = findPairOnNails();

    for (let n = 0; n < NAIL_COUNT; n++) {
      for (let s = 0; s < SOCKETS_PER_NAIL; s++) {
        const sIdx = n * 2 + s;
        const sc = socketCenters[sIdx];
        const lv = sockets[sIdx];
        const isDraggingThis = drag.active && drag.moved && drag.sourceType === 'socket' && drag.sourceIdx === sIdx;

        if (lv === 0 || isDraggingThis) {
          if (drag.active && drag.moved) {
            ctx.strokeStyle = 'rgba(236, 72, 153, 0.55)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(sc.x, sc.y, 9.0, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else {
          const matchesBox = boxItems.includes(lv) && lv < 16;
          const inNailPair = nailPair && (nailPair[0] === sIdx || nailPair[1] === sIdx);
          if (matchesBox || inNailPair) {
            ctx.strokeStyle = inNailPair ? '#059669' : '#F59E0B';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(sc.x, sc.y, 17.5 + Math.sin(t * 7) * 1.8, 0, Math.PI * 2);
            ctx.stroke();
          }

          const pop = 1 + Math.sin(socketPop[sIdx] * Math.PI) * 0.28;
          ctx.save();
          ctx.translate(sc.x, sc.y);
          ctx.scale(pop, pop);
          drawNailCharm(ctx, 0, 0, 16.5, lv, t, assets, true);
          ctx.restore();
        }
      }
    }

    // Dashed glowing link line between two matching charms on nails
    if (nailPair && !drag.moved) {
      const p0 = socketCenters[nailPair[0]];
      const p1 = socketCenters[nailPair[1]];
      ctx.save();
      ctx.strokeStyle = '#059669';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo((p0.x + p1.x) * 0.5, Math.min(p0.y, p1.y) - 22, p1.x, p1.y);
      ctx.stroke();
      ctx.restore();
    }

    // === 4. PORCELAIN-PEARL REFRESHING 4-SLOT JEWELRY BLIND BOX TRAY ===
    ctx.fillStyle = 'rgba(190, 24, 93, 0.09)';
    roundRectPath(ctx, m.trayX + 2, m.trayY + 4, m.trayW, m.trayH, 16);
    ctx.fill();

    ctx.fillStyle = luckyBoxActive ? '#FFFBEB' : '#FFFFFF';
    roundRectPath(ctx, m.trayX, m.trayY, m.trayW, m.trayH, 16);
    ctx.fill();
    ctx.strokeStyle = luckyBoxActive ? '#F59E0B' : '#F472B6';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    fillFittedText(
      ctx,
      luckyBoxActive
        ? '🌈 欧皇闪耀饰品盒（点选自动合成 · 也可拖到指定指甲）'
        : '🎁 刷新饰品盲盒（点选自动飞入镶嵌/合成 · 同款升1阶!）',
      cx,
      m.trayY + 13,
      m.trayW - 20,
      10.8,
      { weight: 900, color: luckyBoxActive ? '#B45309' : '#9D174D' },
    );

    for (let i = 0; i < BOX_SLOTS; i++) {
      const br = boxRects[i];
      const lv = boxItems[i];
      const isDraggingBox = drag.active && drag.moved && drag.sourceType === 'box' && drag.sourceIdx === i;
      const matchesNail = lv === -1 || (lv > 0 && lv < 16 && sockets.includes(lv));

      ctx.fillStyle = lv === 0
        ? '#F9FAFB'
        : (matchesNail ? '#FFF1F2' : '#FFF8FB');
      roundRectPath(ctx, br.x, br.y, br.w, br.h, 11);
      ctx.fill();
      ctx.strokeStyle = (lv !== 0 && matchesNail) ? '#F59E0B' : '#FBCFE8';
      ctx.lineWidth = (lv !== 0 && matchesNail) ? 2.2 : 1.2;
      ctx.stroke();

      if (lv !== 0 && !isDraggingBox) {
        const sc = 1 + Math.sin(boxPop[i] * Math.PI) * 0.24;
        ctx.save();
        ctx.translate(br.x + br.w * 0.5, br.y + br.h * 0.50);
        ctx.scale(sc, sc);
        drawNailCharm(ctx, 0, 0, 19, lv, t, assets, true);
        ctx.restore();

        if (matchesNail && lv > 0) {
          fillFittedText(ctx, '可合成!', br.x + br.w * 0.5, br.y + 8, br.w - 6, 8.8, {
            weight: 900,
            color: '#FFFBEB',
            strokeColor: '#BE185D',
            strokeWidth: 3.0,
          });
        }
      }
    }

    // === 5. BOTTOM ERGONOMIC ACTION BAR (Clears Douyin bottom-right native 🔊!) ===
    drawPillButton(ctx, refreshBtnRect, '🔄 刷新饰品盒', {
      bg: '#EC4899',
      bgBottom: '#BE185D',
      text: '#FFFFFF',
      border: '#FBCFE8',
      fontSize: 13,
      shimmer: t,
    });

    drawPillButton(ctx, autoMergeBtnRect, nailPair ? '✨ 一键合同款' : '✨ 合全甲同款', {
      bg: nailPair ? '#10B981' : '#8B5CF6',
      bgBottom: nailPair ? '#047857' : '#6D28D9',
      text: '#FFFFFF',
      border: nailPair ? '#A7F3D0' : '#DDD6FE',
      fontSize: 12.5,
      shimmer: nailPair ? t : 0,
    });

    drawPillButton(ctx, themeBtnRect, '🎨 换甲油', {
      bg: '#0EA5E9',
      bgBottom: '#0284C7',
      text: '#FFFFFF',
      border: '#BAE6FD',
      fontSize: 12.5,
    });

    // === 6. FLYING & DRAGGED CHARMS + PORCELAIN BANNER ===
    for (let i = 0; i < flyingCharms.length; i++) {
      const fc = flyingCharms[i];
      const p = clamp(fc.prog, 0, 1);
      const fx = fc.fromX + (fc.toX - fc.fromX) * p;
      const fy = fc.fromY + (fc.toY - fc.fromY) * p - Math.sin(p * Math.PI) * 44;
      drawNailCharm(ctx, fx, fy, 20, fc.lv, t, assets, true);
    }

    if (drag.active && drag.moved && drag.lv !== 0) {
      drawNailCharm(ctx, drag.x, drag.y - 18, 23, drag.lv, t, assets, true);
    }

    if (banner.timer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, banner.timer * 2.4);
      drawBadge(ctx, cx, cushionY + 14, banner.text, {
        bg: 'rgba(255, 255, 255, 0.96)',
        color: banner.color,
        border: banner.border,
        fontSize: 11.2,
        h: 25,
        padX: 11,
        maxWidth: safe.width - 18,
      });
      ctx.restore();
    }

    ctx.restore();
    juice.draw(ctx);

    if (showcaseOpen) {
      const info = buildShowcaseInfo();
      resultBtns = drawResultCard(ctx, w, h, {
        title: info.title,
        scoreText: `魅力值 ${beautyScore.toLocaleString()}`,
        badge: info.badge,
        subtitle: info.subtitle,
        img: info.img,
        accent: info.accent,
        btnLabel: '继续美甲 DIY!',
        extraBtnLabel: '🎨 换下一位蛋仔做全新美甲',
        theme: 'light',
      });
    } else {
      resultBtns = null;
    }
  }

  resetSalon();

  return {
    playable() { return true; },
    layout(w, h) { computeLayout(w, h); },
    update,
    pointer,
    draw,
    restart() { resetSalon(); },
    cancel() {
      drag.active = false;
      salonAudio.stopBgm();
    },
  };
}
