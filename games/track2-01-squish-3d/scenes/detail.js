import * as THREE from 'three';
import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, EGGY_IDS } from '../../../shared/assets.js';
import {
  createEndlessGoal,
  createJuice,
  drawBadge,
  drawCashOutChip,
  drawResultCard,
  drawSoundButton,
  drawZeigarnikBar,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';
import {
  createEggyStage,
  TOTAL_MUTATIONS,
} from '../eggy3d.js';

const ROUND_SECONDS = 10.0;
const ENDLESS_MAX_SECONDS = 12.0;
const ENDLESS_BASE_STEP = 18;
const ENDLESS_REFILL_SEC = 4.5;
const FREEZE_SECONDS = 0.52;
const TAP_SFX_CYCLE = ['squish', 'boing', 'pop', 'giggle'];

const SQUISH_TITLES = [
  '🌱佛系揉面手',
  '⚡Q弹捏蛋达人',
  '🔥幻影无影神手',
  '👑百变捏蛋宗师',
  '🌌千手观音蛋神',
];

function getSpeedRank(taps, isEndless) {
  if (isEndless) {
    if (taps < 25) return '🌱 佛系揉面手';
    if (taps < 65) return '⚡ Q弹捏蛋达人';
    if (taps < 130) return '🔥 幻影无影神手';
    if (taps < 220) return '👑 百变捏蛋宗师';
    return '🌌 千手观音蛋神';
  }
  if (taps < 18) return '🌱 佛系揉面手';
  if (taps <= 32) return '⚡ Q弹捏蛋达人';
  if (taps <= 49) return '🔥 幻影无影神手';
  return '👑 百变捏蛋大宗师';
}

function drawModeChip(ctx, cx, cy, isEndless, chipW = 166) {
  const h = 28;
  const rx = cx - chipW * 0.5;
  const ry = cy - h * 0.5;
  const bgTop = isEndless ? '#B45309' : '#0369A1';
  const bgBot = isEndless ? '#78350F' : '#0C4A6E';
  const border = isEndless ? '#FFD43B' : '#38BDF8';
  const label = isEndless ? '♾️ 狂捏续命无尽 ⇄' : '⚡ 纯10秒测速 ⇄';

  ctx.save();
  ctx.fillStyle = bgBot;
  roundRectPath(ctx, rx, ry, chipW, h, h * 0.5);
  ctx.fill();
  ctx.fillStyle = bgTop;
  roundRectPath(ctx, rx, ry, chipW, h - 3, h * 0.5);
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.8;
  roundRectPath(ctx, rx, ry, chipW, h, h * 0.5);
  ctx.stroke();

  ctx.fillStyle = '#FFFBEB';
  ctx.font = '800 12.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + 0.5, chipW - 14);
  ctx.restore();

  return { x: rx - 2, y: cy - 18, w: chipW + 4, h: 36 };
}

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  assets.preload(
    EGGY_IDS.map((id) => ['eggies', id === 'green' ? 'green_happy' : id === 'red' ? 'red_cheer' : `${id}_pose`])
  );

  const unlockedSet = progress.unlockedSet || (progress.unlockedSet = new Set([1]));
  const startMutId = progress.lastMutationId || 1;
  unlockedSet.add(startMutId);

  const stage = createEggyStage(startMutId);
  const juice = createJuice();
  const endlessGoal = createEndlessGoal(progress, 't2_squish', 25, SQUISH_TITLES, '下');
  const _fallbackHit = new THREE.Vector3(0, 0.1, 1.05);

  let w = 390;
  let h = 844;
  let t = 0;

  // Default to nonstop endless mode (`♾️ 狂捏续命无尽`), toggleable anytime to `⚡ 纯10秒测速`!
  let endlessMode = progress.squishMode !== 'sprint';

  // 'ready' | 'playing' | 'finish_freeze' | 'result'
  let gameState = 'ready';
  let timeLeft = ROUND_SECONDS;
  let runElapsed = 0;
  let freezeTimer = 0;
  let tapCount = 0;
  let feverStage = 0;
  let nextRefillTap = ENDLESS_BASE_STEP;
  let refillFlash = 0;
  let voluntaryFinish = false;
  const roundSet = new Set();

  let lastMutation = stage.currentMutation;
  let lastWasNew = false;
  let counterPop = 0;
  let mutBannerPop = 0;
  let lastUrgentSec = 4;

  // Single-slot replaceable pop callout (zero text stacking even at 14 taps/sec!)
  const pokeCallout = { text: '', color: '#FEF08A', timer: 0, pop: 0 };

  // Interactive hitboxes
  let soundRect = { x: 0, y: 0, w: 0, h: 0 };
  let modeRect = null;
  let cashOutRect = null;
  let resultBtns = { btnRect: null, extraRect: null };

  function setCallout(text, color = '#FEF08A', dur = 0.72) {
    pokeCallout.text = text;
    pokeCallout.color = color;
    pokeCallout.timer = dur;
    pokeCallout.pop = 1.0;
  }

  function resetToReady() {
    gameState = 'ready';
    timeLeft = ROUND_SECONDS;
    runElapsed = 0;
    freezeTimer = 0;
    tapCount = 0;
    feverStage = 0;
    nextRefillTap = ENDLESS_BASE_STEP;
    refillFlash = 0;
    voluntaryFinish = false;
    roundSet.clear();
    lastWasNew = false;
    counterPop = 0;
    mutBannerPop = 0;
    lastUrgentSec = 4;
    pokeCallout.timer = 0;
    pokeCallout.pop = 0;
    cashOutRect = null;
    endlessGoal.reset();
    juice.clear();
  }

  function enterFinishFreeze(voluntary = false) {
    voluntaryFinish = voluntary;
    if (!voluntary) timeLeft = 0;
    gameState = 'finish_freeze';
    freezeTimer = voluntary ? 0.38 : FREEZE_SECONDS;
    cashOutRect = null;

    if (endlessMode) {
      progress.bestSquishEndless = Math.max(progress.bestSquishEndless || 0, tapCount);
    } else {
      progress.bestSquish10s = Math.max(progress.bestSquish10s || 0, tapCount);
    }
    progress.score = Math.max(progress.score || 0, tapCount);
    endlessGoal.updateScore(tapCount);

    stage.celebrateFinish();
    audio.play('win', 0.90, 1.04);
    audio.play('firework', 0.92, 1.0);

    const eg = stage.projectEggyScreen(w, h);
    juice.flash('#FEF08A', 0.22, 0.10);
    juice.punch(9, 0, -1, 0.022);
    juice.ring(eg.x, eg.y, 148, '#FFD43B');
    juice.slash(eg.x, eg.y, Math.PI * 0.25, 108, '#FEF08A', 8);
    juice.burst(eg.x, eg.y, 26, ['#FFD43B', '#FEF08A', '#FF85B8', '#22D3EE', '#FFFFFF'], 350, 7.8);
    setCallout(
      voluntary ? '🏆 完美收官! 定格最终奇葩形态!' : '⏰ 能量耗尽! 定格最终奇葩形态!',
      '#FFD43B',
      0.85
    );
  }

  function executeSquishTap(pt) {
    tapCount++;
    progress.squishes = (progress.squishes || 0) + 1;

    const eg = stage.projectEggyScreen(w, h);
    const ray = stage.raycastBody(pt.ndcX, pt.ndcY);
    let hitLocal = ray.hit ? ray.localPt : null;
    if (!hitLocal) {
      // Zero-miss off-mesh mapping: map any screen tap onto a lively front-belly spot with micro-jitter!
      const jitterX = (Math.random() - 0.5) * 0.34;
      const jitterY = (Math.random() - 0.5) * 0.28;
      const nx = Math.max(-0.82, Math.min(0.82, (pt.x - eg.x) / Math.max(52, eg.r * 1.15) + jitterX));
      const ny = Math.max(-0.78, Math.min(0.78, -(pt.y - eg.y) / Math.max(52, eg.r * 1.15) + jitterY));
      const nz = Math.sqrt(Math.max(0.32, 1.08 - nx * nx * 0.5 - ny * ny * 0.5));
      _fallbackHit.set(nx, ny, nz);
      hitLocal = _fallbackHit;
    }

    const isRefill = endlessMode && tapCount >= nextRefillTap;
    const isMilestone = isRefill || (tapCount > 0 && tapCount % 10 === 0);
    const mut = stage.triggerRandomMutationAndSquish(hitLocal, {
      unlockedSet,
      milestone: isMilestone,
    });

    lastWasNew = !unlockedSet.has(mut.id);
    unlockedSet.add(mut.id);
    roundSet.add(mut.id);
    lastMutation = mut;
    progress.lastMutationId = mut.id;

    counterPop = 1.0;
    mutBannerPop = 1.0;

    const gRes = endlessGoal.updateScore(tapCount);

    // Crisp pitch-climbing preloaded SFX (rotating across 4 buffers so rapid 15 CPS tapping never drops!)
    const sfxName = TAP_SFX_CYCLE[(tapCount - 1) % TAP_SFX_CYCLE.length];
    const climb = 0.94 + Math.min(0.55, tapCount * 0.0065);
    const pitchRate = Math.max(0.72, Math.min(1.78, climb * (0.58 + mut.pitch * 0.42)));
    audio.play(sfxName, 0.84, pitchRate, 14);

    if (mut.acc.id === 'fish') {
      audio.play('fish_slap', 0.90, 0.96 + Math.random() * 0.14, 18);
    }

    // Clamp visual impact FX toward Eggy silhouette while giving a touch ripple at exact finger position
    const dx = pt.x - eg.x;
    const dy = pt.y - eg.y;
    const dist = Math.hypot(dx, dy);
    const clampD = Math.min(dist, eg.r * 0.82);
    const fxX = dist > 1 ? eg.x + (dx / dist) * clampD : eg.x;
    const fxY = dist > 1 ? eg.y + (dy / dist) * clampD : eg.y;

    if (dist > eg.r * 0.95) {
      juice.ring(pt.x, pt.y, 36, mut.accent);
    }

    if (isRefill) {
      feverStage++;
      timeLeft = Math.min(ENDLESS_MAX_SECONDS, timeLeft + ENDLESS_REFILL_SEC);
      lastUrgentSec = 4;
      refillFlash = 1.0;
      const stepSize = ENDLESS_BASE_STEP + feverStage * 2;
      nextRefillTap += stepSize;

      audio.play('win', 0.82, 1.14, 14);
      audio.play('firework', 0.88, 1.08, 14);
      audio.play('combo', 0.86, 1.20, 14);
      juice.flash('#FEF08A', 0.20, 0.08);
      juice.punch(9.5, 0, -1, 0.022);
      juice.slash(fxX, fxY, (tapCount * 0.55) % Math.PI, 104, '#FFD43B', 8, true);
      juice.ring(eg.x, eg.y, 136, '#FFD43B');
      juice.burst(fxX, fxY, 18, ['#FFD43B', '#FEF08A', '#4ADE80', mut.accent, '#FFFFFF'], 325, 7.5);
      setCallout(`🔥 手速暴走! 续命 +4.5秒 & 升入${feverStage}阶!`, '#FFD43B', 1.05);
    } else if (gRes.leveledUp) {
      audio.play('coin', 0.86, 1.20, 16);
      audio.play('combo', 0.84, 1.18, 16);
      juice.flash('#FEF08A', 0.14, 0.06);
      juice.punch(8.0, 0, -1, 0.017);
      juice.ring(eg.x, eg.y, 122, '#FFD43B');
      juice.burst(fxX, fxY, 14, ['#FFD43B', '#FEF08A', mut.accent, '#FFFFFF'], 295, 7.0);
      setCallout(`🎖️ 晋升${gRes.unlockedTitle}!`, '#FFD43B', 0.9);
    } else if (isMilestone) {
      audio.play('coin', 0.86, 1.18, 16);
      audio.play('firework', 0.86, 1.08, 16);
      audio.play('combo', 0.82, 1.14, 16);
      juice.flash('#FEF08A', 0.16, 0.06);
      juice.punch(8.5, 0, -1, 0.018);
      juice.slash(fxX, fxY, (tapCount * 0.55) % Math.PI, 92, '#FFD43B', 7, true);
      juice.ring(eg.x, eg.y, 118, '#FFD43B');
      juice.burst(fxX, fxY, 15, ['#FFD43B', '#FEF08A', mut.accent, '#FF85B8', '#FFFFFF'], 310, 7.2);
      setCallout(`🔥 ${tapCount}连狂捏暴走!! ${mut.title}!`, '#FFD43B');
    } else {
      juice.punch(4.8, (eg.x - fxX) * 0.03, (eg.y - fxY) * 0.03 + 0.6, 0.011);
      juice.slash(fxX, fxY, (tapCount * 0.67) % Math.PI, 62, mut.accent, 5.5, tapCount % 2 === 0);
      juice.ring(fxX, fxY, 68, mut.accent);
      // Keep per-tap burst count compact (7) so active particles stay <= 40 even at 12 taps/sec!
      juice.burst(fxX, fxY, 7, [mut.accent, mut.bodyColor, '#FFD43B', '#FFFFFF'], 235, 6.0);
      setCallout(
        lastWasNew ? `✨ 新图鉴! ${mut.callout}` : mut.callout,
        lastWasNew ? '#FEF08A' : '#FFFFFF'
      );
    }
  }

  function computeLayout() {
    const safe = bridge.getSafeRect();
    stage.resize(w, h, {
      topPx: safe.top + 158,
      bottomPx: Math.max(64, h - safe.bottom + 54),
    });
  }

  return {
    fastHud: true,

    layout(width, height) {
      w = width;
      h = height;
      computeLayout();
    },

    restart() {
      resetToReady();
      audio.play('click', 0.6);
    },

    cancel() {},

    update(dt) {
      t += dt;
      juice.update(dt);

      if (counterPop > 0) counterPop = Math.max(0, counterPop - dt * 6.8);
      if (mutBannerPop > 0) mutBannerPop = Math.max(0, mutBannerPop - dt * 6.2);
      if (refillFlash > 0) refillFlash = Math.max(0, refillFlash - dt * 3.2);
      if (pokeCallout.timer > 0) pokeCallout.timer = Math.max(0, pokeCallout.timer - dt);
      if (pokeCallout.pop > 0) pokeCallout.pop = Math.max(0, pokeCallout.pop - dt * 6.5);

      if (gameState === 'playing') {
        runElapsed += dt;
        timeLeft = Math.max(0, timeLeft - dt);
        if (timeLeft <= 3.0 && timeLeft > 0) {
          const whole = Math.ceil(timeLeft);
          if (whole < lastUrgentSec && whole >= 1) {
            lastUrgentSec = whole;
            audio.play('heartbeat', 0.78, 1.0 + (3 - whole) * 0.12);
          }
        }
        if (timeLeft <= 0) {
          enterFinishFreeze(false);
        }
      } else if (gameState === 'finish_freeze') {
        freezeTimer -= dt;
        if (freezeTimer <= 0) {
          gameState = 'result';
        }
      }

      stage.update(dt);
    },

    render3D(renderer) {
      stage.render(renderer);
    },

    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();

      // Top-right mute toggle is always responsive
      if (hitRect(pt, soundRect)) {
        audio.toggleMute();
        audio.play('click', 0.5);
        return;
      }

      // Absorb frantic overflow taps during the short finish freeze!
      if (gameState === 'finish_freeze') {
        return;
      }

      if (gameState === 'result') {
        if (resultBtns.btnRect && hitRect(pt, resultBtns.btnRect)) {
          audio.play('boing', 0.80, 1.12);
          resetToReady();
          return;
        }
        if (resultBtns.extraRect && hitRect(pt, resultBtns.extraRect)) {
          endlessMode = !endlessMode;
          progress.squishMode = endlessMode ? 'endless' : 'sprint';
          audio.play('click', 0.75, 1.08);
          resetToReady();
          return;
        }
        return;
      }

      // Voluntary Cash-Out Chip during endless rush
      if (gameState === 'playing' && endlessMode && cashOutRect && hitRect(pt, cashOutRect)) {
        enterFinishFreeze(true);
        return;
      }

      // Mode Toggle Chip (`♾️ 狂捏续命无尽` <-> `⚡ 纯10秒测速`)
      if ((gameState === 'ready' || gameState === 'playing') && modeRect && hitRect(pt, modeRect)) {
        endlessMode = !endlessMode;
        progress.squishMode = endlessMode ? 'endless' : 'sprint';
        audio.play('click', 0.75, endlessMode ? 1.12 : 0.96);
        resetToReady();
        setCallout(
          endlessMode ? '♾️ 无尽狂捏模式：每18下续命+4.5秒!' : '⚡ 纯10秒测速模式：极限手速冲刺!',
          '#FEF08A',
          1.1
        );
        return;
      }

      // First tap anywhere immediately starts the timer AND executes Tap #1!
      if (gameState === 'ready') {
        gameState = 'playing';
        timeLeft = ROUND_SECONDS;
        runElapsed = 0;
        tapCount = 0;
        feverStage = 0;
        nextRefillTap = ENDLESS_BASE_STEP;
        roundSet.clear();
        lastUrgentSec = 4;
        endlessGoal.reset();
      }

      if (gameState === 'playing') {
        executeSquishTap(pt);
      }
    },

    drawHUD(ctx, width, height) {
      const safe = bridge.getSafeRect();
      const cx = width * 0.5;

      ctx.save();
      juice.applyShake(ctx, width, height);

      const soundX = Math.min(width - 32, safe.right - 22);
      const soundY = safe.top + 24;

      // =======================================================================
      // Row 1: Giant Central-Top Energy / 10.00s Timer Bar (C2D-06 safe solid fills)
      // =======================================================================
      const barX = Math.max(14, safe.left);
      const barW = Math.max(180, soundX - 34 - barX);
      const barH = 32;
      const barY = safe.top + 8;

      const isUrgent = gameState === 'playing' && timeLeft <= 3.0;
      const maxBarSec = endlessMode && (feverStage > 0 || timeLeft > ROUND_SECONDS)
        ? ENDLESS_MAX_SECONDS
        : ROUND_SECONDS;
      const pct = gameState === 'ready'
        ? 1.0
        : gameState === 'playing'
          ? Math.max(0, Math.min(1, timeLeft / maxBarSec))
          : 0.0;

      // Outer dark capsule
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      roundRectPath(ctx, barX, barY, barW, barH, 16);
      ctx.fill();

      // Layered 3D toy progress fill (zero CanvasGradient -> 100% immune to C2D-06 alpha bleed!)
      const innerPad = 3;
      const maxFillW = barW - innerPad * 2;
      const fillW = maxFillW * pct;
      if (fillW > 2) {
        const drawW = Math.min(maxFillW, Math.max(barH - innerPad * 2, fillW));
        const fillBase = refillFlash > 0.25 ? '#16A34A' : (isUrgent ? '#E11D48' : '#F59E0B');
        const fillTop = refillFlash > 0.25 ? '#4ADE80' : (isUrgent ? '#FF4D6D' : '#FFD43B');

        ctx.fillStyle = fillBase;
        roundRectPath(ctx, barX + innerPad, barY + innerPad, drawW, barH - innerPad * 2, 13);
        ctx.fill();

        ctx.fillStyle = fillTop;
        roundRectPath(ctx, barX + innerPad, barY + innerPad, drawW, Math.max(12, barH - innerPad * 2 - 4), 13);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        roundRectPath(ctx, barX + innerPad + 6, barY + innerPad + 3, Math.max(6, drawW - 12), 7, 3.5);
        ctx.fill();
      }

      ctx.strokeStyle = refillFlash > 0.25 ? '#86EFAC' : (isUrgent ? '#FF4D6D' : '#FFD43B');
      ctx.lineWidth = isUrgent || refillFlash > 0.25 ? 2.6 : 2.0;
      roundRectPath(ctx, barX, barY, barW, barH, 16);
      ctx.stroke();

      // Countdown text (+ endless refill countdown right inside bar!)
      const timerPulse = isUrgent ? 1 + Math.abs(Math.sin(t * 14)) * 0.10 : (1 + refillFlash * 0.08);
      let timeStr;
      if (gameState === 'finish_freeze' || gameState === 'result') {
        timeStr = voluntaryFinish ? '🏆 完美收官' : '⏱️ 0.00s';
      } else if (endlessMode) {
        const tapsToRefill = Math.max(1, nextRefillTap - tapCount);
        timeStr = gameState === 'ready'
          ? '⏱️ 10.00s · 每18下+4.5s'
          : `⏱️ ${timeLeft.toFixed(2)}s · 差${tapsToRefill}下+4.5s`;
      } else {
        timeStr = `⏱️ ${timeLeft.toFixed(2)}s`;
      }
      const barCx = barX + barW * 0.5;
      const barCy = barY + barH * 0.5;

      ctx.save();
      ctx.translate(barCx, barCy);
      ctx.scale(timerPulse, timerPulse);
      ctx.font = `900 ${endlessMode ? 15.5 : 18.5}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeText(timeStr, 0, 1, barW - 18);
      ctx.fillStyle = isUrgent ? '#FFF0F3' : '#FFFFFF';
      ctx.fillText(timeStr, 0, 1, barW - 18);
      ctx.restore();

      // =======================================================================
      // Row 2: Mode Toggle Chip (`♾️ 狂捏续命无尽` vs `⚡ 纯10秒测速`) + Cash-Out Chip
      // =======================================================================
      const row2Y = safe.top + 56;
      const symW = Math.min(width - 20, bridge.getSymSafeWidth(row2Y, 12));

      if (gameState === 'playing' && endlessMode && tapCount > 0) {
        const modeW = Math.min(158, Math.max(132, symW - 96));
        const cashW = 76;
        const gap = 10;
        const totalW = modeW + gap + cashW;
        const leftEdge = cx - totalW * 0.5;
        const mRect = drawModeChip(ctx, leftEdge + modeW * 0.5, row2Y, endlessMode, modeW);
        cashOutRect = drawCashOutChip(ctx, leftEdge + modeW + gap + cashW * 0.5, row2Y, '🏆结算', {
          w: cashW,
          h: 28,
        });
        // Guarantee zero touch-target overlap between mode chip and cash-out chip
        modeRect = {
          x: mRect.x,
          y: mRect.y,
          w: Math.min(mRect.w, Math.max(80, cashOutRect.x - 2 - mRect.x)),
          h: mRect.h,
        };
      } else if (gameState === 'ready' || gameState === 'playing') {
        cashOutRect = null;
        modeRect = drawModeChip(ctx, cx, row2Y, endlessMode, Math.min(178, symW - 12));
      } else {
        modeRect = null;
        cashOutRect = null;
      }

      // =======================================================================
      // Row 3: Compact Zeigarnik Endless Milestone Bar (`🎯 差 X下 晋升...`)
      // =======================================================================
      const row3Y = safe.top + 84;
      drawZeigarnikBar(ctx, cx, row3Y, endlessGoal, tapCount, {
        w: Math.min(276, symW - 8),
        h: 21,
      });

      // =======================================================================
      // Row 4: Sleek Mutation Title / Catalog Unlock Capsule
      // =======================================================================
      const row4Y = safe.top + 112;
      if (gameState === 'ready') {
        drawBadge(ctx, cx, row4Y, `📚 百变图鉴已解锁 ${unlockedSet.size}/${TOTAL_MUTATIONS} 种`, {
          bg: 'rgba(15, 23, 42, 0.80)',
          color: '#FFD43B',
          border: 'rgba(255, 212, 59, 0.65)',
          fontSize: 13.5,
          h: 27,
          padX: 13,
          maxWidth: symW,
        });
      } else {
        const bPop = 1 + Math.sin(mutBannerPop * Math.PI) * 0.10;
        const suffix = lastWasNew ? '新解锁!' : `图鉴 ${unlockedSet.size}/${TOTAL_MUTATIONS}`;
        const mutLabel = `${lastMutation.name} · ${suffix}`;
        ctx.save();
        ctx.translate(cx, row4Y);
        ctx.scale(bPop, bPop);
        ctx.translate(-cx, -row4Y);
        drawBadge(ctx, cx, row4Y, mutLabel, {
          bg: lastWasNew ? 'rgba(180, 83, 9, 0.90)' : 'rgba(15, 23, 42, 0.84)',
          color: lastWasNew ? '#FEF08A' : '#FFFFFF',
          border: lastWasNew ? '#FFD43B' : 'rgba(255, 255, 255, 0.42)',
          fontSize: 13.5,
          h: 27,
          padX: 13,
          maxWidth: symW,
        });
        ctx.restore();
      }

      // =======================================================================
      // Row 5: Giant Bouncy Tap Counter (`已捏 87 下!`)
      // =======================================================================
      const row5Y = safe.top + 146;
      if (gameState === 'ready') {
        drawBadge(ctx, cx, row5Y - 4, `${lastMutation.icon} 当前形态：${lastMutation.name}`, {
          bg: 'rgba(15, 23, 42, 0.58)',
          color: '#F8FAFC',
          border: 'rgba(255, 255, 255, 0.25)',
          fontSize: 12,
          h: 24,
          padX: 11,
          maxWidth: symW,
        });
      } else if (gameState === 'playing' || gameState === 'finish_freeze') {
        const cScale = 1 + Math.sin(counterPop * Math.PI) * 0.22;
        const stageTag = endlessMode && feverStage > 0 ? ` 🔥${feverStage}阶` : '';
        const counterText = `已捏 ${tapCount} 下!${stageTag}`;
        ctx.save();
        ctx.translate(cx, row5Y);
        ctx.scale(cScale, cScale);
        ctx.font = '900 28px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 6.5;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.90)';
        ctx.strokeText(counterText, 0, 0, symW);
        ctx.fillStyle = tapCount >= 33 || feverStage > 0 ? '#FFD43B' : '#FFFFFF';
        ctx.fillText(counterText, 0, 0, symW);
        ctx.restore();
      }

      // =======================================================================
      // Ready State Pulsing Finger Cue & Single-Tap Prompt
      // =======================================================================
      if (gameState === 'ready') {
        const eg = stage.projectEggyScreen(width, height);
        const bellyX = eg.x;
        const bellyY = eg.y + eg.r * 0.06;

        ctx.save();
        for (let k = 0; k < 2; k++) {
          const ph = (t * 1.65 + k * 0.5) % 1;
          const rr = 16 + ph * Math.max(40, eg.r * 0.68);
          ctx.globalAlpha = (1 - ph) * 0.85;
          ctx.strokeStyle = k === 0 ? '#FFD43B' : '#FFFFFF';
          ctx.lineWidth = 3.0 - ph * 1.4;
          ctx.beginPath();
          ctx.arc(bellyX, bellyY, rr, 0, Math.PI * 2);
          ctx.stroke();
        }

        const pokeOffset = Math.max(0, Math.sin(t * 7.2)) * 10;
        ctx.globalAlpha = 1;
        ctx.font = '900 32px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('👆', bellyX + 5, bellyY + 22 + pokeOffset);
        ctx.restore();

        const promptY = Math.min(height - 28, safe.bottom - 26);
        const promptPulse = 1 + Math.sin(t * 5.4) * 0.025;
        const readyHint = endlessMode
          ? '👆 狂点开捏 · 每满18下暴走续命+4.5秒!'
          : '👆 狂点任意处开捏 · 挑战10秒极限手速!';
        ctx.save();
        ctx.translate(cx, promptY);
        ctx.scale(promptPulse, promptPulse);
        ctx.translate(-cx, -promptY);
        drawBadge(ctx, cx, promptY, readyHint, {
          bg: 'rgba(15, 23, 42, 0.86)',
          color: '#FEF08A',
          border: '#FFD43B',
          fontSize: 13.5,
          h: 34,
          padX: 14,
          maxWidth: Math.min(width - 24, bridge.getSymSafeWidth(promptY, 16)),
        });
        ctx.restore();
      }

      // =======================================================================
      // Finish-Freeze Dramatic Banner
      // =======================================================================
      if (gameState === 'finish_freeze') {
        const freezeY = Math.min(height - 32, safe.bottom - 30);
        drawBadge(
          ctx,
          cx,
          freezeY,
          voluntaryFinish ? '🏆 荣耀收官! 定格最终形态!' : '⏰ 时间到! 定格最终形态!',
          {
            bg: 'rgba(180, 83, 9, 0.94)',
            color: '#FFFBEB',
            border: '#FFD43B',
            fontSize: 17,
            h: 38,
            padX: 18,
            maxWidth: Math.min(width - 20, bridge.getSymSafeWidth(freezeY, 12)),
          }
        );
      }

      // =======================================================================
      // Single-Slot Replaceable Pop Callout (below podium, zero face/HUD overlap!)
      // =======================================================================
      if ((gameState === 'playing' || gameState === 'ready') && pokeCallout.timer > 0) {
        const sc = 1 + Math.sin(pokeCallout.pop * Math.PI) * 0.16;
        const alpha = Math.min(1, pokeCallout.timer * 3.5);
        const baseBotY = Math.min(height - 28, safe.bottom - 28);
        const calloutY = gameState === 'ready' ? baseBotY - 36 : baseBotY;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(cx, calloutY);
        ctx.scale(sc, sc);
        ctx.font = '900 19px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 5.5;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.strokeText(pokeCallout.text, 0, 0, width - 24);
        ctx.fillStyle = pokeCallout.color;
        ctx.fillText(pokeCallout.text, 0, 0, width - 24);
        ctx.restore();
      }

      // Draw crisp juice rings, slashes & compact particles
      juice.draw(ctx);

      // Draw Sound Button on top-right
      soundRect = drawSoundButton(ctx, soundX, soundY, audio.muted);
      ctx.restore();

      // =======================================================================
      // Result Card (Endless Rush Report or Pure 10s CPS Benchmark)
      // =======================================================================
      if (gameState === 'result') {
        const rank = getSpeedRank(tapCount, endlessMode);
        const denom = endlessMode ? Math.max(0.6, runElapsed) : ROUND_SECONDS;
        const cps = (tapCount / denom).toFixed(1);
        const roundUnique = roundSet.size;
        const stageInfo = endlessMode && feverStage > 0 ? ` · 续命${feverStage}阶` : '';
        resultBtns = drawResultCard(ctx, width, height, {
          title: endlessMode ? '♾️ 狂捏无尽暴走战报' : '⚡ 10秒纯测速战报',
          scoreText: `${tapCount} 下`,
          badge: `${rank} · ${cps}下/秒${stageInfo}`,
          subtitle: `本局变出 ${roundUnique} 种 · 累计图鉴 ${unlockedSet.size}/${TOTAL_MUTATIONS} 种（定格：${lastMutation.name}）`,
          img: assets.getEggy(lastMutation.assetSkinId, lastMutation.assetPose),
          accent: '#FFD43B',
          btnLabel: endlessMode ? '继续无尽狂捏!' : '再来10秒测速!',
          extraBtnLabel: endlessMode ? '⚡ 切换纯10秒测速' : '♾️ 切换狂捏续命无尽',
        });
        soundRect = drawSoundButton(ctx, soundX, soundY, audio.muted);
      }
    },
  };
}
