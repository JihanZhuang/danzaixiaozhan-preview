import * as THREE from 'three';
import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, EGGY_IDS } from '../../../shared/assets.js';
import {
  createJuice,
  drawBadge,
  drawResultCard,
  drawSoundButton,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';
import {
  createEggyStage,
  TOTAL_MUTATIONS,
} from '../eggy3d.js';

const ROUND_SECONDS = 10.0;
const FREEZE_SECONDS = 0.58;
const TAP_SFX_CYCLE = ['squish', 'boing', 'pop', 'giggle'];

function getSpeedRank(taps) {
  if (taps < 18) return '🌱 佛系揉面手';
  if (taps <= 32) return '⚡ Q弹捏蛋达人';
  if (taps <= 49) return '🔥 幻影无影神手';
  return '👑 百变捏蛋大宗师';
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
  const _fallbackHit = new THREE.Vector3(0, 0.1, 1.05);

  let w = 390;
  let h = 844;
  let t = 0;

  // 'ready' | 'playing' | 'finish_freeze' | 'result'
  let gameState = 'ready';
  let timeLeft = ROUND_SECONDS;
  let freezeTimer = 0;
  let tapCount = 0;
  let bestTaps = progress.bestSquish10s || 0;
  const roundSet = new Set();

  let lastMutation = stage.currentMutation;
  let lastWasNew = false;
  let counterPop = 0;
  let mutBannerPop = 0;
  let lastUrgentSec = 4;

  // Single-slot replaceable pop callout (zero text stacking even at 14 taps/sec!)
  const pokeCallout = { text: '', color: '#FEF08A', timer: 0, pop: 0 };

  // Interactive hitboxes (ONLY mute button during gameplay, plus result card button on result!)
  let soundRect = { x: 0, y: 0, w: 0, h: 0 };
  let resultBtns = { btnRect: null, extraRect: null };

  function setCallout(text, color = '#FEF08A') {
    pokeCallout.text = text;
    pokeCallout.color = color;
    pokeCallout.timer = 0.65;
    pokeCallout.pop = 1.0;
  }

  function resetToReady() {
    gameState = 'ready';
    timeLeft = ROUND_SECONDS;
    freezeTimer = 0;
    tapCount = 0;
    roundSet.clear();
    lastWasNew = false;
    counterPop = 0;
    mutBannerPop = 0;
    lastUrgentSec = 4;
    pokeCallout.timer = 0;
    pokeCallout.pop = 0;
    juice.clear();
  }

  function enterFinishFreeze() {
    timeLeft = 0;
    gameState = 'finish_freeze';
    freezeTimer = FREEZE_SECONDS;
    if (tapCount > bestTaps) {
      bestTaps = tapCount;
      progress.bestSquish10s = bestTaps;
    }

    stage.celebrateFinish();
    audio.play('win', 0.90, 1.04);
    audio.play('firework', 0.92, 1.0);

    const eg = stage.projectEggyScreen(w, h);
    juice.flash('#FEF08A', 0.22, 0.10);
    juice.punch(9, 0, -1, 0.022);
    juice.ring(eg.x, eg.y, 148, '#FFD43B');
    juice.slash(eg.x, eg.y, Math.PI * 0.25, 108, '#FEF08A', 8);
    juice.burst(eg.x, eg.y, 26, ['#FFD43B', '#FEF08A', '#FF85B8', '#22D3EE', '#FFFFFF'], 350, 7.8);
    setCallout('⏰ 时间到! 定格最终奇葩形态!', '#FFD43B');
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

    const isMilestone = tapCount > 0 && tapCount % 10 === 0;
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

    // Crisp pitch-climbing preloaded SFX (rotating across 4 buffers so rapid 15 CPS tapping never drops!)
    const sfxName = TAP_SFX_CYCLE[(tapCount - 1) % TAP_SFX_CYCLE.length];
    const climb = 0.94 + Math.min(0.50, tapCount * 0.0085);
    const pitchRate = Math.max(0.72, Math.min(1.76, climb * (0.58 + mut.pitch * 0.42)));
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

    if (isMilestone) {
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
      topPx: safe.top + 124,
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
      if (pokeCallout.timer > 0) pokeCallout.timer = Math.max(0, pokeCallout.timer - dt);
      if (pokeCallout.pop > 0) pokeCallout.pop = Math.max(0, pokeCallout.pop - dt * 6.5);

      if (gameState === 'playing') {
        timeLeft = Math.max(0, timeLeft - dt);
        if (timeLeft <= 3.0 && timeLeft > 0) {
          const whole = Math.ceil(timeLeft);
          if (whole < lastUrgentSec && whole >= 1) {
            lastUrgentSec = whole;
            audio.play('heartbeat', 0.78, 1.0 + (3 - whole) * 0.12);
          }
        }
        if (timeLeft <= 0) {
          enterFinishFreeze();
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

      // Absorb frantic overflow taps during the 0.58s finish freeze!
      if (gameState === 'finish_freeze') {
        return;
      }

      if (gameState === 'result') {
        if (resultBtns.btnRect && hitRect(pt, resultBtns.btnRect)) {
          audio.play('boing', 0.80, 1.12);
          resetToReady();
        }
        return;
      }

      // First tap anywhere immediately starts the 10.00s countdown AND executes Tap #1!
      if (gameState === 'ready') {
        gameState = 'playing';
        timeLeft = ROUND_SECONDS;
        tapCount = 0;
        roundSet.clear();
        lastUrgentSec = 4;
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

      // =======================================================================
      // Top-Right Mute Button (ONLY UI button during gameplay!)
      // =======================================================================
      const soundX = Math.min(width - 32, safe.right - 22);
      const soundY = safe.top + 25;

      // =======================================================================
      // Row 1: Giant Central-Top 10.00s Timer Bar & Countdown (C2D-06 safe solid fills)
      // =======================================================================
      const barX = Math.max(14, safe.left);
      const barW = Math.max(180, soundX - 34 - barX);
      const barH = 34;
      const barY = safe.top + 8;

      const isUrgent = gameState === 'playing' && timeLeft <= 3.0;
      const pct = gameState === 'ready'
        ? 1.0
        : gameState === 'playing'
          ? Math.max(0, Math.min(1, timeLeft / ROUND_SECONDS))
          : 0.0;

      // Outer dark capsule
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      roundRectPath(ctx, barX, barY, barW, barH, 17);
      ctx.fill();

      // Layered 3D toy progress fill (zero CanvasGradient -> 100% immune to C2D-06 alpha bleed!)
      const innerPad = 3;
      const maxFillW = barW - innerPad * 2;
      const fillW = maxFillW * pct;
      if (fillW > 2) {
        const drawW = Math.min(maxFillW, Math.max(barH - innerPad * 2, fillW));
        const fillBase = isUrgent ? '#E11D48' : '#F59E0B';
        const fillTop = isUrgent ? '#FF4D6D' : '#FFD43B';

        ctx.fillStyle = fillBase;
        roundRectPath(ctx, barX + innerPad, barY + innerPad, drawW, barH - innerPad * 2, 14);
        ctx.fill();

        ctx.fillStyle = fillTop;
        roundRectPath(ctx, barX + innerPad, barY + innerPad, drawW, Math.max(12, barH - innerPad * 2 - 4), 14);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        roundRectPath(ctx, barX + innerPad + 6, barY + innerPad + 3, Math.max(6, drawW - 12), 8, 4);
        ctx.fill();
      }

      ctx.strokeStyle = isUrgent ? '#FF4D6D' : '#FFD43B';
      ctx.lineWidth = isUrgent ? 2.6 : 2.0;
      roundRectPath(ctx, barX, barY, barW, barH, 17);
      ctx.stroke();

      // Countdown text with urgent final-3.0s heartbeat scale pulse
      const timerPulse = isUrgent ? 1 + Math.abs(Math.sin(t * 14)) * 0.11 : 1;
      const timeStr = gameState === 'finish_freeze' || gameState === 'result'
        ? '⏱️ 0.00s'
        : `⏱️ ${timeLeft.toFixed(2)}s`;
      const barCx = barX + barW * 0.5;
      const barCy = barY + barH * 0.5;

      ctx.save();
      ctx.translate(barCx, barCy);
      ctx.scale(timerPulse, timerPulse);
      ctx.font = '900 19px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeText(timeStr, 0, 1);
      ctx.fillStyle = isUrgent ? '#FFF0F3' : '#FFFFFF';
      ctx.fillText(timeStr, 0, 1);
      ctx.restore();

      // =======================================================================
      // Row 2: Sleek Top Mutation Title / Catalog Unlock Capsule
      // =======================================================================
      const row2Y = safe.top + 60;
      const symW = Math.min(width - 20, bridge.getSymSafeWidth(row2Y, 12));

      if (gameState === 'ready') {
        drawBadge(ctx, cx, row2Y, `📚 百变图鉴已解锁 ${unlockedSet.size}/${TOTAL_MUTATIONS} 种`, {
          bg: 'rgba(15, 23, 42, 0.80)',
          color: '#FFD43B',
          border: 'rgba(255, 212, 59, 0.65)',
          fontSize: 14,
          h: 30,
          padX: 14,
          maxWidth: symW,
        });
      } else {
        const bPop = 1 + Math.sin(mutBannerPop * Math.PI) * 0.10;
        const suffix = lastWasNew ? '新解锁!' : `图鉴 ${unlockedSet.size}/${TOTAL_MUTATIONS}`;
        const mutLabel = `${lastMutation.name} · ${suffix}`;
        ctx.save();
        ctx.translate(cx, row2Y);
        ctx.scale(bPop, bPop);
        ctx.translate(-cx, -row2Y);
        drawBadge(ctx, cx, row2Y, mutLabel, {
          bg: lastWasNew ? 'rgba(180, 83, 9, 0.90)' : 'rgba(15, 23, 42, 0.84)',
          color: lastWasNew ? '#FEF08A' : '#FFFFFF',
          border: lastWasNew ? '#FFD43B' : 'rgba(255, 255, 255, 0.42)',
          fontSize: 14.5,
          h: 31,
          padX: 14,
          maxWidth: symW,
        });
        ctx.restore();
      }

      // =======================================================================
      // Row 3: Giant Bouncy Tap Counter (`已捏 37 下!`)
      // =======================================================================
      const row3Y = safe.top + 103;
      if (gameState === 'ready') {
        drawBadge(ctx, cx, row3Y - 3, `${lastMutation.icon} 当前形态：${lastMutation.name}`, {
          bg: 'rgba(15, 23, 42, 0.58)',
          color: '#F8FAFC',
          border: 'rgba(255, 255, 255, 0.25)',
          fontSize: 12.5,
          h: 26,
          padX: 12,
          maxWidth: symW,
        });
      } else if (gameState === 'playing' || gameState === 'finish_freeze') {
        const cScale = 1 + Math.sin(counterPop * Math.PI) * 0.24;
        const counterText = `已捏 ${tapCount} 下!`;
        ctx.save();
        ctx.translate(cx, row3Y);
        ctx.scale(cScale, cScale);
        ctx.font = '900 32px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 7;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.90)';
        ctx.strokeText(counterText, 0, 0, symW);
        ctx.fillStyle = tapCount >= 33 ? '#FFD43B' : '#FFFFFF';
        ctx.fillText(counterText, 0, 0, symW);
        ctx.restore();
      }

      // =======================================================================
      // Ready State Pulsing Finger Cue & Single-Tap Prompt (crisp solid vector rendering)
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
        ctx.save();
        ctx.translate(cx, promptY);
        ctx.scale(promptPulse, promptPulse);
        ctx.translate(-cx, -promptY);
        drawBadge(ctx, cx, promptY, '👆 狂点任意处开捏 · 捏1下变1种奇葩蛋!', {
          bg: 'rgba(15, 23, 42, 0.86)',
          color: '#FEF08A',
          border: '#FFD43B',
          fontSize: 13.5,
          h: 34,
          padX: 14,
          maxWidth: Math.min(width - 96, bridge.getSymSafeWidth(promptY, 48)),
        });
        ctx.restore();
      }

      // =======================================================================
      // Finish-Freeze Dramatic Banner (`时间到! 定格最终形态!`)
      // =======================================================================
      if (gameState === 'finish_freeze') {
        const freezeY = Math.min(height - 32, safe.bottom - 30);
        drawBadge(ctx, cx, freezeY, '⏰ 时间到! 定格最终形态!', {
          bg: 'rgba(180, 83, 9, 0.94)',
          color: '#FFFBEB',
          border: '#FFD43B',
          fontSize: 17,
          h: 38,
          padX: 18,
          maxWidth: Math.min(width - 20, bridge.getSymSafeWidth(freezeY, 12)),
        });
      }

      // =======================================================================
      // Single-Slot Replaceable Pop Callout (below podium, zero face/HUD overlap!)
      // =======================================================================
      if (gameState === 'playing' && pokeCallout.timer > 0) {
        const sc = 1 + Math.sin(pokeCallout.pop * Math.PI) * 0.16;
        const alpha = Math.min(1, pokeCallout.timer * 3.5);
        const calloutY = Math.min(height - 28, safe.bottom - 28);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(cx, calloutY);
        ctx.scale(sc, sc);
        ctx.font = '900 20px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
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
      // 10-Second Result Card
      // =======================================================================
      if (gameState === 'result') {
        const rank = getSpeedRank(tapCount);
        const cps = (tapCount / ROUND_SECONDS).toFixed(1);
        const roundUnique = roundSet.size;
        resultBtns = drawResultCard(ctx, width, height, {
          title: '10秒百变狂捏战报',
          scoreText: `${tapCount} 下`,
          badge: `${rank} · ${cps}下/秒`,
          subtitle: `本局变出 ${roundUnique} 种 · 累计图鉴 ${unlockedSet.size}/${TOTAL_MUTATIONS} 种（定格：${lastMutation.name}）`,
          img: assets.getEggy(lastMutation.assetSkinId, lastMutation.assetPose),
          accent: '#FFD43B',
          btnLabel: '再来10秒狂捏!',
        });
        // Keep top-right mute button accessible on result screen too
        soundRect = drawSoundButton(ctx, soundX, soundY, audio.muted);
      }
    },
  };
}
