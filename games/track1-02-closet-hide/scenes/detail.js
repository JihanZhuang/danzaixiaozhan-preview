import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, HUNTERS } from '../../../shared/assets.js';
import {
  roundRectPath,
  hitRect,
  drawSprite,
  drawPillButton,
  drawBadge,
  drawSoundButton,
  createJuice,
  drawResultCard,
} from '../../../shared/canvas-ui.js';

const SPOT_KEYS = ['closet', 'frame', 'bed'];
const SPOT_NAMES = {
  closet: '衣柜',
  frame: '画后',
  bed: '床底',
};

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function hunterById(id) {
  return HUNTERS.find((h) => h.id === id) || HUNTERS[0];
}

export function createDetail(progress, bridge) {
  const audio = progress._audio || (progress._audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_look'], ['eggies', 'yellow_walk'], ['eggies', 'yellow_pose'], ['eggies', 'yellow_sit'],
    ['eggies', 'blue_sit'], ['eggies', 'pink_pose'], ['eggies', 'black_pose'],
    ['hunters', 'eileen'], ['hunters', 'belinda'], ['hunters', 'catgirl'],
    ['hunters', 'dorothy'], ['hunters', 'stella'],
    ['props', 'prop_fish'],
  ]);

  let W = 390;
  let H = 844;
  let t = 0;

  // Game phases: 'pick' | 'dive' | 'search' | 'hide' | 'roundClear' | 'caught' | 'bonus' | 'bonusAct' | 'result'
  let phase = 'pick';
  let phaseTimer = 0;
  let roundIdx = 0; // 0..2
  let patrolQueue = [];
  let chosenSpot = 'closet';
  let spotClues = { closet: 'safe', frame: 'safe', bed: 'footprints' };

  // Pick & Search phases
  let pickDuration = 4.8;
  let pickTimeLeft = 4.8;
  let stepBeepTimer = 0;
  const DIVE_DURATION = 0.40;
  const SEARCH_DURATION = 0.95;
  let searchResolved = false;

  // Hide phase (Flashlight Sweep Breath-Hold)
  const HIDE_DURATION = 3.4;
  let hideTimeLeft = HIDE_DURATION;
  let holding = false;
  let bpm = 52; // 0 (suffocate blue) .. 100 (panic red); safe zone 18..82
  let inBeam = false;
  let beamNorm = 1; // -1 (left) .. 0 (center on player) .. +1 (right)
  let dangerTimer = 0;
  let failReason = ''; // 'spot_bust' | 'panic' | 'oxygen'
  let heartbeatSfxTimer = 0;
  let ecgHistory = new Array(64).fill(0);
  let ecgAccum = 0;
  let safeHoldTime = 0;

  // Bonus choice phase
  const BONUS_DURATION = 4.2;
  let bonusTimeLeft = BONUS_DURATION;
  let bonusChoice = ''; // 'ticket' | 'fish' | 'sneak'

  // Score
  let score = 0;

  // Layout geometry & hitboxes
  let soundRect = null;
  let spotRects = { closet: null, bed: null, frame: null };
  let floorY = 540;
  let eggyWaitPos = { x: 195, y: 620 };
  let bonusLeftRect = null;
  let bonusRightRect = null;
  let resultBtnRect = null;

  function buildRun() {
    const others = shuffle(['eileen', 'belinda', 'catgirl', 'dorothy']);
    patrolQueue = [others[0], others[1], 'stella'];
    roundIdx = 0;
    score = 0;
    holding = false;
    failReason = '';
    bonusChoice = '';
    safeHoldTime = 0;
    ecgHistory = new Array(64).fill(0);
    juice.clear();
    startPickPhase();
  }

  function assignRoundClues() {
    const order = shuffle(SPOT_KEYS);
    spotClues = { closet: 'safe', frame: 'safe', bed: 'safe' };
    if (roundIdx === 0) {
      // Wave 1: 1 danger spot, 2 safe spots
      spotClues[order[0]] = Math.random() < 0.5 ? 'footprints' : 'noise';
    } else {
      // Waves 2-3: 2 danger spots (one footprints, one noise), 1 safe spot!
      spotClues[order[0]] = 'footprints';
      spotClues[order[1]] = 'noise';
    }
  }

  function startPickPhase() {
    assignRoundClues();
    phase = 'pick';
    phaseTimer = 0;
    pickDuration = roundIdx === 0 ? 4.8 : 3.8;
    pickTimeLeft = pickDuration;
    stepBeepTimer = 0.2;
    holding = false;
    searchResolved = false;
    audio.play('alarm', 0.48, 0.94 + roundIdx * 0.08);
  }

  function pickSpot(spot) {
    if (phase !== 'pick') return;
    chosenSpot = spot;
    phase = 'dive';
    phaseTimer = 0;
    audio.play('jump', 0.72, 1.15);
    const r = spotRects[spot];
    if (r) {
      juice.burst(r.x + r.w / 2, r.y + r.h / 2, 16, ['#38BDF8', '#FFD43B', '#FFFFFF'], 220, 6);
      juice.ring(r.x + r.w / 2, r.y + r.h / 2, 85, '#38BDF8');
    }
  }

  function startSearchPhase() {
    phase = 'search';
    phaseTimer = 0;
    searchResolved = false;
    audio.play('slam', 0.82, 0.95);
    audio.play('alarm', 0.62, 1.08);
    juice.addShake(15);
  }

  function startHidePhase() {
    phase = 'hide';
    phaseTimer = 0;
    hideTimeLeft = HIDE_DURATION;
    bpm = 50;
    inBeam = false;
    beamNorm = 1;
    dangerTimer = 0;
    heartbeatSfxTimer = 0.22;
    ecgHistory = new Array(64).fill(0);
  }

  function triggerCaught(reason) {
    phase = 'caught';
    phaseTimer = 0;
    holding = false;
    failReason = reason;
    audio.play('alarm', 0.86, 1.15);
    audio.play('fail', 0.82, 0.95);
    juice.addShake(22);
    juice.burst(W * 0.5, H * 0.42, 28, ['#EF4444', '#FFD43B', '#FFFFFF'], 320, 8);
    const msg = reason === 'spot_bust'
      ? `被当场揪出${SPOT_NAMES[chosenSpot]}!`
      : (reason === 'oxygen' ? '憋成河豚咳出声!' : '手电照出心跳声!');
    juice.floatText(W * 0.5, H * 0.33, msg, '#FF595E', 28);
  }

  function triggerBonus(choice) {
    if (phase !== 'bonus') return;
    bonusChoice = choice;
    phase = 'bonusAct';
    phaseTimer = 0;
    if (choice === 'ticket') {
      score += 400;
      audio.play('win', 0.85, 1.05);
      audio.play('firework', 0.75);
      juice.burst(W * 0.5, H * 0.42, 34, ['#FFD43B', '#FF7EB6', '#FFFFFF', '#38BDF8'], 310, 8);
      juice.floatText(W * 0.5, H * 0.32, '马戏团的约定 ✨', '#FFD43B', 28);
    } else if (choice === 'fish') {
      score += 320;
      audio.play('fish_slap', 0.88, 1.05);
      audio.play('boing', 0.72, 1.15);
      juice.addShake(16);
      juice.burst(W * 0.52, H * 0.44, 28, ['#4CC9F0', '#FFD43B', '#FFFFFF'], 340, 8);
      juice.floatText(W * 0.5, H * 0.32, '咸鱼一扔快跑!', '#4CC9F0', 28);
    } else {
      score += 220;
      audio.play('combo', 0.75);
      juice.floatText(W * 0.5, H * 0.34, '悄悄溜走...', '#8CE99A', 26);
    }
  }

  function computeEnding() {
    const hId = patrolQueue[roundIdx] || 'eileen';
    const hInfo = hunterById(hId);
    if (failReason === 'spot_bust') {
      return {
        title: `被当场揪出${SPOT_NAMES[chosenSpot]}`,
        badge: `🐾 ${hInfo.short} 直奔异响脚印点!`,
        subtitle: `第 ${roundIdx + 1} 波 · 避开有红脚印和嘎吱响的躲藏点!`,
        img: assets.getHunter(hId),
        accent: '#FF595E',
      };
    }
    if (failReason === 'panic') {
      return {
        title: '手电照出心跳',
        badge: `🔦 光束扫过没憋气 · 被 ${hInfo.short} 发现`,
        subtitle: `坚持到第 ${roundIdx + 1} 波 · 手电照到时记得按住屏息!`,
        img: assets.getHunter(hId),
        accent: '#FF595E',
      };
    }
    if (failReason === 'oxygen') {
      return {
        title: '憋气变河豚',
        badge: '🫧 光束移开没换气 · 憋出声啦',
        subtitle: `坚持到第 ${roundIdx + 1} 波 · 手电移开时记得松手换气!`,
        img: assets.getEggy('blue', 'sit'),
        accent: '#38BDF8',
      };
    }
    if (bonusChoice === 'ticket') {
      return {
        title: '隐藏IF：马戏团之约',
        badge: '🎫 救赎斯黛拉 · 真结局',
        subtitle: '识破线索 + 完美屏息3波 · 温暖了哑女的心!',
        img: assets.getHunter('stella'),
        accent: '#FFD43B',
      };
    }
    if (bonusChoice === 'fish') {
      return {
        title: '咸鱼大逃亡',
        badge: '🐟 逃生不忘耍贱',
        subtitle: '躲过3波搜查 · 甩条咸鱼扬长而去!',
        img: assets.getEggy('yellow', 'pose'),
        accent: '#4CC9F0',
      };
    }
    return {
      title: '暗影潜行大师',
      badge: '🥷 3波零失误识破线索',
      subtitle: '连追捕者搜房+手电筒都奈何不了你!',
      img: assets.getEggy('black', 'pose'),
      accent: '#8CE99A',
    };
  }

  function layout(w, h) {
    W = w;
    H = h;
    const safe = bridge.getSafeRect();

    // Reserve clean foreground zone at bottom for waiting Eggy so Eggy NEVER overlaps bed!
    const spotsTop = safe.top + 100;
    const maxSpotsBottom = safe.bottom - 148;
    const availH = Math.max(210, maxSpotsBottom - spotsTop);

    const leftW = Math.max(114, Math.floor(safe.width * 0.41));
    const rightW = Math.max(134, Math.floor(safe.width * 0.51));
    const frameH = Math.min(126, Math.max(92, Math.floor((availH - 16) * 0.43)));
    const bedH = Math.min(146, Math.max(104, Math.floor((availH - 16) * 0.53)));
    const closetH = Math.min(254, frameH + bedH + 14);

    spotRects = {
      closet: {
        x: safe.left + 8,
        y: spotsTop + 6,
        w: leftW,
        h: closetH,
      },
      frame: {
        x: safe.right - rightW - 8,
        y: spotsTop,
        w: rightW,
        h: frameH,
      },
      bed: {
        x: safe.right - rightW - 8,
        y: spotsTop + frameH + 16,
        w: rightW,
        h: bedH,
      },
    };

    const actualSpotsBottom = Math.max(
      spotRects.closet.y + spotRects.closet.h,
      spotRects.bed.y + spotRects.bed.h,
    );
    floorY = actualSpotsBottom + 16;
    eggyWaitPos = {
      x: w * 0.5,
      y: Math.min(safe.bottom - 62, Math.max(actualSpotsBottom + 76, floorY + 62)),
    };

    const bw = Math.min(168, Math.floor((safe.width - 14) / 2));
    const bh = 78;
    const by = safe.bottom - bh - 18;
    bonusLeftRect = { x: w / 2 - bw - 7, y: by, w: bw, h: bh };
    bonusRightRect = { x: w / 2 + 7, y: by, w: bw, h: bh };
  }

  function update(dt) {
    t += dt;
    juice.update(dt);

    if (phase === 'pick') {
      phaseTimer += dt;
      pickTimeLeft -= dt;
      stepBeepTimer -= dt;
      if (stepBeepTimer <= 0) {
        stepBeepTimer = Math.max(0.26, 0.56 - (1 - pickTimeLeft / pickDuration) * 0.26);
        audio.play('pop', 0.34, 0.65);
      }
      if (pickTimeLeft <= 0) {
        pickSpot(SPOT_KEYS[Math.floor(Math.random() * SPOT_KEYS.length)]);
      }
    } else if (phase === 'dive') {
      phaseTimer += dt;
      if (phaseTimer >= DIVE_DURATION) {
        startSearchPhase();
      }
    } else if (phase === 'search') {
      phaseTimer += dt;
      if (!searchResolved && phaseTimer >= 0.50) {
        searchResolved = true;
        const r = spotRects[chosenSpot];
        const cx = r ? r.x + r.w / 2 : W * 0.5;
        const cy = r ? r.y + r.h / 2 : H * 0.4;

        // Slam SFX on every danger spot ripped open
        for (const k of SPOT_KEYS) {
          if (spotClues[k] !== 'safe') {
            const dr = spotRects[k];
            juice.burst(dr.x + dr.w / 2, dr.y + dr.h / 2, 14, ['#EF4444', '#F97316', '#FFFFFF'], 230, 6);
          }
        }

        if (spotClues[chosenSpot] !== 'safe') {
          triggerCaught('spot_bust');
          return;
        }

        // Player read the clue and picked a SAFE spot!
        score += 180;
        audio.play('coin', 0.82, 1.16);
        juice.ring(cx, cy, 88, '#22C55E');
        juice.burst(cx, cy, 18, ['#22C55E', '#FEF08A', '#38BDF8'], 210, 6);
        juice.floatText(W * 0.5, cy - 12, '呼~ 幸好没躲那! +180', '#8CE99A', 23);
      }
      if (phaseTimer >= SEARCH_DURATION) {
        startHidePhase();
      }
    } else if (phase === 'hide') {
      phaseTimer += dt;
      hideTimeLeft -= dt;

      // Smooth left-and-right flashlight sweep across the room (2 passes over player!)
      const p = Math.min(1, phaseTimer / HIDE_DURATION);
      beamNorm = Math.cos(p * Math.PI * 2.4);
      const beamThreshold = 0.55 + roundIdx * 0.04;
      const nowInBeam = Math.abs(beamNorm) <= beamThreshold;
      if (nowInBeam && !inBeam) {
        audio.play('pop', 0.35, 1.35);
      }
      inBeam = nowInBeam;

      // Flashlight Sweep + Breath-Hold dynamics:
      // - When beam shines OVER you: BPM rises fast unless you HOLD to hold breath!
      // - When beam moves AWAY: release to recover oxygen calmly without panicking!
      if (inBeam) {
        if (holding) {
          bpm -= 15 * dt;
        } else {
          bpm += (54 + roundIdx * 6) * dt;
        }
      } else if (holding) {
        bpm -= 38 * dt;
      } else {
        bpm += (52 - bpm) * 2.6 * dt;
      }
      bpm = Math.max(0, Math.min(100, bpm));

      if (bpm >= 18 && bpm <= 82) {
        safeHoldTime += dt;
        dangerTimer = Math.max(0, dangerTimer - dt * 2.6);
      } else if (bpm >= 95) {
        dangerTimer += dt;
        juice.addShake(5);
        if (dangerTimer >= 0.42) {
          triggerCaught('panic');
          return;
        }
      } else if (bpm <= 5) {
        dangerTimer += dt;
        juice.addShake(5);
        if (dangerTimer >= 0.42) {
          triggerCaught('oxygen');
          return;
        }
      } else {
        dangerTimer = Math.max(0, dangerTimer - dt);
      }

      heartbeatSfxTimer -= dt;
      const beatInterval = Math.max(0.28, 0.88 - (bpm / 100) * 0.54);
      if (heartbeatSfxTimer <= 0) {
        heartbeatSfxTimer = beatInterval;
        if (bpm < 18) {
          audio.play('squish', 0.38, 1.25);
        } else {
          const vol = bpm > 72 ? 0.74 : (inBeam ? 0.55 : 0.32);
          audio.play('heartbeat', vol, 0.88 + (bpm / 100) * 0.4);
        }
      }

      ecgAccum += dt * 42;
      while (ecgAccum >= 1) {
        ecgAccum -= 1;
        ecgHistory.shift();
        const phasePulse = (t * (1.6 + (bpm / 100) * 3.8)) % 1;
        let sample = 0;
        if (phasePulse > 0.42 && phasePulse < 0.48) sample = -0.35;
        else if (phasePulse >= 0.48 && phasePulse < 0.54) sample = 1.0 * (0.45 + (bpm / 100) * 0.75);
        else if (phasePulse >= 0.54 && phasePulse < 0.60) sample = -0.6;
        else sample = Math.sin(t * 9) * 0.06;
        ecgHistory.push(sample);
      }

      if (hideTimeLeft <= 0) {
        holding = false;
        score += 220 + Math.round(safeHoldTime * 15);
        audio.play('coin', 0.75, 1.12);
        juice.burst(W * 0.5, H * 0.45, 22, ['#22C55E', '#FFD43B', '#FFFFFF'], 240, 7);
        juice.floatText(W * 0.5, H * 0.40, '躲过手电巡逻! ✓', '#8CE99A', 28);
        phase = 'roundClear';
        phaseTimer = 0;
      }
    } else if (phase === 'roundClear') {
      phaseTimer += dt;
      if (phaseTimer >= 0.90) {
        if (roundIdx >= 2) {
          phase = 'bonus';
          phaseTimer = 0;
          bonusTimeLeft = BONUS_DURATION;
          audio.play('pop', 0.65, 1.25);
        } else {
          roundIdx++;
          startPickPhase();
        }
      }
    } else if (phase === 'caught') {
      phaseTimer += dt;
      if (phaseTimer >= 1.45) {
        phase = 'result';
        phaseTimer = 0;
      }
    } else if (phase === 'bonus') {
      phaseTimer += dt;
      bonusTimeLeft -= dt;
      if (bonusTimeLeft <= 0) {
        triggerBonus('sneak');
      }
    } else if (phase === 'bonusAct') {
      phaseTimer += dt;
      if (phaseTimer >= 1.6) {
        phase = 'result';
        phaseTimer = 0;
      }
    }
  }

  function pointer(type, pt) {
    if (type === 'pointerdown') {
      audio.unlock();
      if (soundRect && hitRect(pt, soundRect)) {
        audio.toggleMute();
        if (!audio.muted) audio.play('click', 0.6);
        return;
      }
      if (phase === 'result') {
        if (resultBtnRect && hitRect(pt, resultBtnRect)) {
          audio.play('click', 0.7, 1.1);
          restart();
        }
        return;
      }
      if (phase === 'pick') {
        if (hitRect(pt, spotRects.closet)) { pickSpot('closet'); return; }
        if (hitRect(pt, spotRects.frame)) { pickSpot('frame'); return; }
        if (hitRect(pt, spotRects.bed)) { pickSpot('bed'); return; }
        return;
      }
      if (phase === 'hide') {
        holding = true;
        audio.play('click', 0.4, 0.9);
        return;
      }
      if (phase === 'bonus') {
        if (hitRect(pt, bonusLeftRect)) { triggerBonus('ticket'); return; }
        if (hitRect(pt, bonusRightRect)) { triggerBonus('fish'); return; }
      }
    } else if (type === 'pointerup' || type === 'pointercancel') {
      holding = false;
    }
  }

  function drawSpotDangerClue(ctx, key, rect) {
    const clue = spotClues[key];
    if (clue === 'safe') return;

    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    ctx.save();

    if (clue === 'footprints') {
      // Pulsing muddy red Hunter footprints trail + claw scratches on spot!
      const pulse = 0.55 + 0.4 * Math.sin(t * 10);
      const startX = W * 0.5;
      const startY = floorY + 8;
      for (let i = 1; i <= 4; i++) {
        const fp = i / 4.4;
        const fx = startX + (cx - startX) * fp + (i % 2 === 0 ? 8 : -8);
        const fy = startY + (rect.y + rect.h - 10 - startY) * fp;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(Math.atan2(cy - startY, cx - startX) + 1.57);
        ctx.fillStyle = `rgba(239, 68, 68, ${0.42 + pulse * 0.45})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, 6, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-5, -11, 2.5, 0, Math.PI * 2);
        ctx.arc(0, -13, 2.5, 0, Math.PI * 2);
        ctx.arc(5, -11, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Glowing red claw marks right across the spot
      ctx.strokeStyle = `rgba(248, 113, 113, ${0.55 + pulse * 0.4})`;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      for (let c = -1; c <= 1; c++) {
        ctx.beginPath();
        ctx.moveTo(cx - 22 + c * 11, cy - 22);
        ctx.lineTo(cx + 16 + c * 11, cy + 16);
        ctx.stroke();
      }
    } else if (clue === 'noise') {
      // Rattling dust puffs + noisy snoring mouse + sound-wave arcs!
      for (let i = 0; i < 4; i++) {
        const ang = t * 5 + i * 1.57;
        const dx = cx + Math.cos(ang) * (rect.w * 0.36);
        const dy = rect.y + rect.h - 16 + Math.sin(ang * 2) * 6;
        ctx.fillStyle = 'rgba(253, 224, 71, 0.26)';
        ctx.beginPath();
        ctx.arc(dx, dy, 8 + (i % 2) * 4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Sound-wave arcs pulsing outward
      const waveR = 20 + ((t * 48) % 28);
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(rect.x + rect.w - 22, rect.y + 24, waveR, -Math.PI * 0.85, Math.PI * 0.15);
      ctx.stroke();

      ctx.font = '900 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🐭💤', rect.x + rect.w - 26, rect.y + 26 + Math.sin(t * 18) * 3);
    }
    ctx.restore();
  }

  function drawRoomScene(ctx, w, h) {
    const safe = bridge.getSafeRect();
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#070b18');
    bg.addColorStop(0.62, '#161b33');
    bg.addColorStop(1, '#0b0e1c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Moonlit window in center background
    const winX = w * 0.46;
    const winY = spotRects.closet.y + 56;
    ctx.save();
    ctx.fillStyle = '#1E293B';
    roundRectPath(ctx, winX - 36, winY - 46, 72, 92, 36);
    ctx.fill();
    const moonGrad = ctx.createRadialGradient(winX + 8, winY - 10, 5, winX, winY, 52);
    moonGrad.addColorStop(0, 'rgba(186,230,253,0.42)');
    moonGrad.addColorStop(1, 'rgba(30,41,59,0)');
    ctx.fillStyle = moonGrad;
    roundRectPath(ctx, winX - 32, winY - 42, 64, 84, 32);
    ctx.fill();

    // Wooden floor + cozy foreground rug for waiting Eggy
    ctx.fillStyle = '#1C1427';
    ctx.fillRect(0, floorY, w, h - floorY);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    for (let y = floorY; y < h; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Foreground circular rug cleanly below all 3 hiding spots
    ctx.fillStyle = 'rgba(99, 102, 241, 0.22)';
    ctx.beginPath();
    ctx.ellipse(eggyWaitPos.x, eggyWaitPos.y + 38, 86, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(165, 180, 252, 0.32)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Shake offset helper for noisy danger spots
    const rattleOf = (key) => ((phase === 'pick' || phase === 'dive') && spotClues[key] === 'noise'
      ? Math.sin(t * 44) * 3.5
      : 0);

    // 1. Illustrated Closet (Left)
    const cl = spotRects.closet;
    const clShake = rattleOf('closet');
    ctx.save();
    ctx.translate(clShake, 0);
    ctx.fillStyle = '#3B2314';
    roundRectPath(ctx, cl.x, cl.y, cl.w, cl.h, 14);
    ctx.fill();
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = '#1F110A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cl.x + cl.w / 2, cl.y + 8);
    ctx.lineTo(cl.x + cl.w / 2, cl.y + cl.h - 8);
    ctx.stroke();
    for (let sy = cl.y + 22; sy < cl.y + cl.h - 28; sy += 16) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(cl.x + 12, sy, cl.w / 2 - 18, 5);
      ctx.fillRect(cl.x + cl.w / 2 + 6, sy, cl.w / 2 - 18, 5);
    }
    ctx.fillStyle = '#FBBF24';
    ctx.beginPath();
    ctx.arc(cl.x + cl.w / 2 - 8, cl.y + cl.h * 0.55, 4, 0, Math.PI * 2);
    ctx.arc(cl.x + cl.w / 2 + 8, cl.y + cl.h * 0.55, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Illustrated Ornate Painting Frame (Upper Right)
    const fr = spotRects.frame;
    const frShake = rattleOf('frame');
    ctx.save();
    ctx.translate(frShake, 0);
    ctx.fillStyle = '#92400E';
    roundRectPath(ctx, fr.x, fr.y, fr.w, fr.h, 12);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 5;
    ctx.stroke();
    const artGrad = ctx.createLinearGradient(fr.x + 10, fr.y + 10, fr.x + fr.w - 10, fr.y + fr.h - 10);
    artGrad.addColorStop(0, '#312E81');
    artGrad.addColorStop(1, '#581C87');
    ctx.fillStyle = artGrad;
    roundRectPath(ctx, fr.x + 10, fr.y + 10, fr.w - 20, fr.h - 20, 6);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(fr.x + fr.w * 0.65, fr.y + fr.h * 0.36, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. Illustrated Bed with Dark Underside (Lower Right — strictly above waiting Eggy!)
    const bd = spotRects.bed;
    const bdShake = rattleOf('bed');
    ctx.save();
    ctx.translate(bdShake, 0);
    ctx.fillStyle = '#451A03';
    roundRectPath(ctx, bd.x, bd.y, bd.w, bd.h * 0.62, 12);
    ctx.fill();
    ctx.fillStyle = '#4338CA';
    roundRectPath(ctx, bd.x + 6, bd.y + 14, bd.w - 12, bd.h * 0.45, 10);
    ctx.fill();
    ctx.fillStyle = '#E0E7FF';
    roundRectPath(ctx, bd.x + bd.w - 46, bd.y + 8, 34, 20, 8);
    ctx.fill();
    ctx.fillStyle = '#05070E';
    roundRectPath(ctx, bd.x + 8, bd.y + bd.h * 0.58, bd.w - 16, bd.h * 0.38, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56,189,248,0.42)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Draw visual danger clues during pick & dive
    if (phase === 'pick' || phase === 'dive') {
      drawSpotDangerClue(ctx, 'closet', cl);
      drawSpotDangerClue(ctx, 'frame', fr);
      drawSpotDangerClue(ctx, 'bed', bd);
    }

    // Waiting / Diving Eggy positioned cleanly on the foreground rug below all 3 spots!
    if (phase === 'pick' || phase === 'dive') {
      let eggyX = eggyWaitPos.x;
      let eggyY = eggyWaitPos.y;
      let eggyScale = 1;
      if (phase === 'dive') {
        const dp = Math.min(1, phaseTimer / DIVE_DURATION);
        const target = spotRects[chosenSpot];
        eggyX = eggyWaitPos.x + (target.x + target.w / 2 - eggyWaitPos.x) * dp;
        eggyY = eggyWaitPos.y + (target.y + target.h / 2 - eggyWaitPos.y) * dp - Math.sin(dp * Math.PI) * 58;
        eggyScale = 1 - dp * 0.68;
      }
      drawSprite(ctx, assets.getEggy('yellow', phase === 'dive' ? 'walk' : 'look'), eggyX, eggyY, 102, 102, {
        scaleX: eggyScale,
        scaleY: eggyScale,
        shadow: phase === 'pick',
      });
    }

    // Spot-check animation during 0.95s 'search' phase!
    if (phase === 'search') {
      const sp = Math.min(1, phaseTimer / SEARCH_DURATION);
      const hId = patrolQueue[roundIdx] || 'eileen';
      const dangerKeys = SPOT_KEYS.filter((k) => spotClues[k] !== 'safe');
      const targetKey = dangerKeys[Math.min(dangerKeys.length - 1, Math.floor(sp * dangerKeys.length))] || dangerKeys[0];
      const tr = spotRects[targetKey];
      const lungeP = Math.min(1, sp / 0.52);
      const hx = w * 0.5 + (tr.x + tr.w * 0.5 - w * 0.5) * lungeP;
      const hy = floorY - 24 + (tr.y + tr.h * 0.52 - (floorY - 24)) * lungeP;

      // Claw slash burst marks on all danger spots once checked!
      if (sp >= 0.42) {
        for (const dk of dangerKeys) {
          const dr = spotRects[dk];
          const dcx = dr.x + dr.w / 2;
          const dcy = dr.y + dr.h / 2;
          ctx.save();
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(dcx - 32, dcy - 28);
          ctx.lineTo(dcx + 32, dcy + 28);
          ctx.moveTo(dcx + 32, dcy - 28);
          ctx.lineTo(dcx - 32, dcy + 28);
          ctx.stroke();
          drawBadge(ctx, dcx, dcy, '💥 猛掀搜查!', {
            bg: 'rgba(127,29,29,0.92)',
            color: '#FEF08A',
            border: '#EF4444',
            fontSize: 13,
            h: 26,
            padX: 8,
          });
          ctx.restore();
        }
      }

      drawSprite(ctx, assets.getHunter(hId), hx, hy, 185, 205, {
        rot: Math.sin(sp * Math.PI * 4) * 0.12,
        shadow: true,
      });

      if (sp >= 0.52 && spotClues[chosenSpot] === 'safe') {
        const sr = spotRects[chosenSpot];
        drawBadge(ctx, sr.x + sr.w / 2, sr.y + sr.h / 2, '🤫 安全躲过!', {
          bg: 'rgba(20,83,45,0.92)',
          color: '#8CE99A',
          border: '#22C55E',
          fontSize: 14,
          h: 28,
          padX: 10,
        });
      }
    }

    // Spot selection badges & outlines during 'pick'
    if (phase === 'pick') {
      const spots = [
        { key: 'closet', label: '🚪 衣柜' },
        { key: 'frame', label: '🖼️ 画后' },
        { key: 'bed', label: '🛏️ 床底' },
      ];
      const bounce = Math.sin(t * 9) * 5;
      for (const sp of spots) {
        const r = spotRects[sp.key];
        const cx = r.x + r.w / 2;
        const cy = r.y + r.h / 2;
        const clue = spotClues[sp.key];
        const isDanger = clue !== 'safe';

        ctx.save();
        ctx.strokeStyle = isDanger
          ? `rgba(239, 68, 68, ${0.65 + Math.sin(t * 14) * 0.3})`
          : `rgba(56, 189, 248, ${0.55 + Math.sin(t * 8) * 0.3})`;
        ctx.lineWidth = 3.5;
        if (isDanger) ctx.setLineDash([8, 6]);
        roundRectPath(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 15);
        ctx.stroke();
        ctx.restore();

        if (isDanger) {
          const warnTxt = clue === 'footprints' ? '🐾 被盯上!' : '🔊 嘎吱响!';
          drawBadge(ctx, cx, cy - 18, warnTxt, {
            bg: 'rgba(127,29,29,0.92)',
            color: '#FCA5A5',
            border: '#EF4444',
            fontSize: 13,
            h: 26,
            padX: 9,
          });
        } else {
          ctx.fillStyle = '#38BDF8';
          ctx.font = '900 22px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('⬇️', cx, cy - 22 + bounce);
        }

        drawBadge(ctx, cx, cy + 16, sp.label, {
          bg: 'rgba(15,23,42,0.88)',
          color: isDanger ? '#CBD5E1' : '#FFD43B',
          border: isDanger ? 'rgba(239,68,68,0.6)' : '#FFD43B',
          fontSize: 15,
          h: 30,
          padX: 10,
        });
      }

      const hInfo = hunterById(patrolQueue[roundIdx]);
      drawBadge(ctx, w / 2, safe.top + 68, `👣 ${hInfo.short} 来搜房! 躲开脚印异响 ${pickTimeLeft.toFixed(1)}s`, {
        bg: 'rgba(127,29,29,0.90)',
        color: '#FEF08A',
        border: '#EF4444',
        fontSize: 14,
        h: 34,
        padX: 12,
      });
    }
    ctx.restore();
  }

  function drawHideView(ctx, w, h) {
    const safe = bridge.getSafeRect();
    const hId = patrolQueue[roundIdx] || 'eileen';
    const hInfo = hunterById(hId);
    const p = Math.min(1, phaseTimer / HIDE_DURATION);

    const roomGrad = ctx.createLinearGradient(0, 0, 0, h * 0.72);
    roomGrad.addColorStop(0, '#090e1f');
    roomGrad.addColorStop(0.5, '#19223c');
    roomGrad.addColorStop(1, '#090b14');
    ctx.fillStyle = roomGrad;
    ctx.fillRect(0, 0, w, h);

    let hunterX = w * 0.5 + beamNorm * (w * 0.24);
    let hunterY = h * 0.37 + Math.sin(t * 4.5) * 8;
    let hunterScale = 1.02 + (inBeam ? 0.14 : 0);

    if (phase === 'caught') {
      const cp = Math.min(1, phaseTimer / 0.55);
      hunterX = w * 0.5;
      hunterY = h * 0.40;
      hunterScale = 1.15 + cp * 0.45;
    }

    // Draw Hunter patrolling in background
    drawSprite(ctx, assets.getHunter(hId), hunterX, hunterY, 255, 290, {
      scaleX: hunterScale,
      scaleY: hunterScale,
    });

    // Visible Angled Flashlight Cone sweeping left-and-right across the room!
    if (phase === 'hide' || phase === 'roundClear') {
      const srcX = hunterX - 18;
      const srcY = hunterY - 6;
      const targetX = w * 0.5 + beamNorm * (w * 0.48);
      const targetY = h * 0.63;
      const coneHalfW = w * 0.23;

      ctx.save();
      const coneGrad = ctx.createLinearGradient(srcX, srcY, targetX, targetY);
      if (inBeam) {
        coneGrad.addColorStop(0, 'rgba(254, 240, 138, 0.78)');
        coneGrad.addColorStop(0.55, 'rgba(251, 146, 60, 0.42)');
        coneGrad.addColorStop(1, 'rgba(239, 68, 68, 0.18)');
      } else {
        coneGrad.addColorStop(0, 'rgba(254, 240, 138, 0.48)');
        coneGrad.addColorStop(1, 'rgba(254, 240, 138, 0.04)');
      }
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(srcX, srcY);
      ctx.lineTo(targetX - coneHalfW, targetY);
      ctx.lineTo(targetX + coneHalfW, targetY);
      ctx.closePath();
      ctx.fill();

      // Bright flashlight lens flare dot at Hunter's hand
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.arc(srcX, srcY, inBeam ? 13 : 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Foreground peeking mask depending on hiding spot
    if (phase !== 'caught') {
      ctx.save();
      if (chosenSpot === 'closet') {
        ctx.fillStyle = '#140b06';
        const slitW = 30;
        const slatW = 54;
        const totalPitch = slitW + slatW;
        for (let sx = -20; sx < w + 40; sx += totalPitch) {
          ctx.fillRect(sx, 0, slatW, h);
          ctx.fillStyle = '#28160c';
          ctx.fillRect(sx + 6, 0, slatW - 12, h);
          ctx.fillStyle = '#140b06';
        }
        ctx.fillStyle = '#120905';
        ctx.fillRect(0, 0, w, safe.top + 88);
        ctx.fillRect(0, h * 0.64, w, h * 0.36);
      } else if (chosenSpot === 'bed') {
        ctx.fillStyle = '#16112E';
        ctx.fillRect(0, 0, w, h * 0.27);
        ctx.fillStyle = '#312E81';
        ctx.fillRect(0, h * 0.24, w, 24);
        ctx.fillStyle = '#09090F';
        ctx.fillRect(0, h * 0.64, w, h * 0.36);
      } else {
        ctx.fillStyle = '#0D0916';
        ctx.fillRect(0, 0, w, h * 0.18);
        ctx.fillRect(0, h * 0.64, w, h * 0.36);
        ctx.fillRect(0, 0, 32, h);
        ctx.fillRect(w - 32, 0, 32, h);
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 10;
        roundRectPath(ctx, 32, h * 0.18, w - 64, h * 0.46, 16);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      // Dramatic caught Eggy dizzy in foreground!
      drawSprite(ctx, assets.getEggy('yellow', 'sit'), w * 0.5, h * 0.68, 124, 124, {
        rot: Math.sin(t * 24) * 0.18,
        shadow: true,
      });
    }

    // Flashlight glare & BPM danger vignettes
    if (phase === 'hide') {
      if (inBeam) {
        ctx.fillStyle = `rgba(254, 240, 138, ${0.12 + Math.sin(t * 18) * 0.05})`;
        ctx.fillRect(0, 0, w, h * 0.64);
      }
      if (bpm > 74) {
        const a = ((bpm - 74) / 26) * 0.55;
        const vg = ctx.createRadialGradient(w / 2, h * 0.42, w * 0.18, w / 2, h * 0.42, h * 0.6);
        vg.addColorStop(0, 'rgba(239,68,68,0)');
        vg.addColorStop(1, `rgba(239,68,68,${a})`);
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, w, h);
      } else if (bpm < 26) {
        const a = ((26 - bpm) / 26) * 0.55;
        const vg = ctx.createRadialGradient(w / 2, h * 0.42, w * 0.18, w / 2, h * 0.42, h * 0.6);
        vg.addColorStop(0, 'rgba(56,189,248,0)');
        vg.addColorStop(1, `rgba(56,189,248,${a})`);
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, w, h);
      }
    }

    // Bottom Heartbeat ECG + Flashlight Status + Breath Hold Pad
    if (phase === 'hide' || phase === 'roundClear') {
      const deckY = h * 0.64;
      const barW = Math.min(w - 44, 332);
      const barX = (w - barW) / 2;

      const timeRatio = Math.max(0, hideTimeLeft / HIDE_DURATION);
      const beamCue = inBeam ? '⚠️ 手电照到了·按住憋气!' : '💨 安全·松手换气!';
      const beamCol = inBeam ? '#FCA5A5' : '#8CE99A';
      const beamBg = inBeam ? 'rgba(127,29,29,0.92)' : 'rgba(20,83,45,0.90)';

      drawBadge(ctx, w / 2, safe.top + 68, `${beamCue}  ${Math.max(0, hideTimeLeft).toFixed(1)}s`, {
        bg: beamBg,
        color: beamCol,
        border: inBeam ? '#EF4444' : '#22C55E',
        fontSize: 15,
        h: 34,
        padX: 12,
      });

      const ecgH = 42;
      const ecgY = deckY + 10;
      ctx.save();
      ctx.fillStyle = 'rgba(10, 18, 34, 0.92)';
      roundRectPath(ctx, barX, ecgY, barW, ecgH, 12);
      ctx.fill();
      const ecgColor = bpm > 78 ? '#EF4444' : (bpm < 22 ? '#38BDF8' : '#22C55E');
      ctx.strokeStyle = ecgColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < ecgHistory.length; i++) {
        const px = barX + 8 + (i / (ecgHistory.length - 1)) * (barW - 16);
        const py = ecgY + ecgH * 0.55 - ecgHistory[i] * (ecgH * 0.4);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();

      const gaugeY = ecgY + ecgH + 12;
      const gaugeH = 26;
      ctx.save();
      ctx.fillStyle = '#0F172A';
      roundRectPath(ctx, barX, gaugeY, barW, gaugeH, 13);
      ctx.fill();

      ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      roundRectPath(ctx, barX + 2, gaugeY + 2, barW * 0.20, gaugeH - 4, 11);
      ctx.fill();

      ctx.fillStyle = 'rgba(34, 197, 94, 0.55)';
      ctx.fillRect(barX + barW * 0.20, gaugeY + 2, barW * 0.60, gaugeH - 4);

      ctx.fillStyle = 'rgba(239, 68, 68, 0.5)';
      roundRectPath(ctx, barX + barW * 0.80, gaugeY + 2, barW * 0.20 - 2, gaugeH - 4, 11);
      ctx.fill();

      const markerX = barX + (bpm / 100) * barW;
      ctx.fillStyle = '#FFFFFF';
      roundRectPath(ctx, markerX - 6, gaugeY - 4, 12, gaugeH + 8, 6);
      ctx.fill();
      ctx.strokeStyle = ecgColor;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.font = '800 12px "PingFang SC", system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#7DD3FC';
      ctx.fillText('❄️缺氧', barX + 6, gaugeY + gaugeH / 2);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#DCFCE7';
      ctx.fillText('💚稳住绿区', barX + barW * 0.5, gaugeY + gaugeH / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FCA5A5';
      ctx.fillText('💓暴露', barX + barW - 6, gaugeY + gaugeH / 2);
      ctx.restore();

      const padY = Math.min(safe.bottom - 50, gaugeY + gaugeH + 58);
      const padR = 45;
      const pulse = holding ? 0.92 : (1 + Math.sin(t * (inBeam ? 13 : 6)) * 0.06);
      ctx.save();
      ctx.translate(w / 2, padY);
      ctx.scale(pulse, pulse);
      const padGrad = ctx.createRadialGradient(0, -10, 6, 0, 0, padR);
      if (holding) {
        padGrad.addColorStop(0, '#38BDF8');
        padGrad.addColorStop(1, '#0284C7');
      } else if (inBeam) {
        padGrad.addColorStop(0, '#EF4444');
        padGrad.addColorStop(1, '#B91C1C');
      } else {
        padGrad.addColorStop(0, '#FFD43B');
        padGrad.addColorStop(1, '#EA580C');
      }
      ctx.fillStyle = padGrad;
      ctx.beginPath();
      ctx.arc(0, 0, padR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = holding || inBeam ? '#FFFFFF' : '#111827';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 24px system-ui, sans-serif';
      ctx.fillText(holding ? '🫧' : (inBeam ? '🔦' : '✋'), 0, -12);
      ctx.font = '900 14px "PingFang SC", system-ui, sans-serif';
      ctx.fillText(holding ? '屏息中' : (inBeam ? '快按憋气!' : '松手换气'), 0, 15);
      ctx.restore();

      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      roundRectPath(ctx, w / 2 - 80, safe.top + 90, 160, 6, 3);
      ctx.fill();
      ctx.fillStyle = '#22C55E';
      roundRectPath(ctx, w / 2 - 80, safe.top + 90, 160 * (1 - timeRatio), 6, 3);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawBonusScene(ctx, w, h) {
    const safe = bridge.getSafeRect();
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0b1026');
    grad.addColorStop(0.55, '#1e2952');
    grad.addColorStop(1, '#0d1022');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    const beam = ctx.createRadialGradient(w * 0.5, h * 0.36, 20, w * 0.5, h * 0.38, 220);
    beam.addColorStop(0, 'rgba(255,212,59,0.28)');
    beam.addColorStop(1, 'rgba(255,212,59,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    const actP = phase === 'bonusAct' ? Math.min(1, phaseTimer / 1.6) : 0;

    const stellaX = w * 0.64 + (bonusChoice === 'fish' ? actP * 90 : 0);
    const stellaY = h * 0.42 + Math.sin(t * 2.5) * 6;
    drawSprite(ctx, assets.getHunter('stella'), stellaX, stellaY, 210, 235, { shadow: true });

    const eggyX = w * 0.28 + (bonusChoice === 'ticket' ? actP * 55 : (bonusChoice === 'fish' ? -actP * 190 : 0));
    const eggyY = h * 0.50 - (bonusChoice === 'fish' ? Math.sin(actP * Math.PI * 3) * 18 : 0);
    drawSprite(ctx, assets.getEggy('yellow', bonusChoice === 'ticket' ? 'pose' : 'walk'), eggyX, eggyY, 130, 130, { shadow: true });

    const tx = bonusChoice === 'ticket' ? w * 0.46 + actP * (w * 0.14) : w * 0.48;
    const ty = bonusChoice === 'ticket' ? h * 0.54 - actP * 75 : h * 0.56 + Math.sin(t * 5) * 5;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(Math.sin(t * 4) * 0.15);
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🎫', 0, 0);
    ctx.restore();

    if (bonusChoice === 'fish' && phase === 'bonusAct') {
      const fx = w * 0.30 + actP * 180;
      const fy = h * 0.48 - Math.sin(actP * Math.PI) * 110;
      drawSprite(ctx, assets.getProp('prop_fish'), fx, fy, 96, 96, { rot: actP * 18 });
    }

    if (phase === 'bonus') {
      drawBadge(ctx, w / 2, safe.top + 78, `🎫 斯黛拉掉了马戏团门票!  ${bonusTimeLeft.toFixed(1)}s`, {
        bg: 'rgba(15,23,42,0.88)',
        color: '#FFD43B',
        border: '#FFD43B',
        fontSize: 15,
        h: 36,
      });

      drawPillButton(ctx, bonusLeftRect, '递出马戏团门票', {
        icon: '🎫',
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#111827',
        fontSize: 16,
        subLabel: '隐藏真结局',
      });
      drawPillButton(ctx, bonusRightRect, '甩咸鱼溜走', {
        icon: '🐟',
        bg: '#4CC9F0',
        bgBottom: '#0284C7',
        text: '#FFFFFF',
        fontSize: 17,
        subLabel: '搞笑逃生',
      });
    }
  }

  function drawHud(ctx, w) {
    const safe = bridge.getSafeRect();
    const y = safe.top + 26;

    const tag = phase === 'bonus' || phase === 'bonusAct' ? '✨ 隐藏彩蛋' : `第 ${roundIdx + 1}/3 波`;
    drawBadge(ctx, safe.left + 52, y, tag, {
      bg: 'rgba(15,23,42,0.78)',
      color: '#38BDF8',
      border: 'rgba(56,189,248,0.5)',
      fontSize: 15,
      h: 34,
      padX: 12,
    });

    drawBadge(ctx, w * 0.5, y, `潜行 ${score} 分`, {
      bg: 'rgba(15,23,42,0.78)',
      color: '#FFFFFF',
      border: 'rgba(255,255,255,0.2)',
      fontSize: 15,
      h: 34,
      padX: 14,
    });

    soundRect = drawSoundButton(ctx, safe.right - 26, y, audio.muted);
  }

  function draw(ctx, w, h) {
    ctx.save();
    juice.applyShake(ctx);
    if (phase === 'pick' || phase === 'dive' || phase === 'search') {
      drawRoomScene(ctx, w, h);
    } else if (phase === 'hide' || phase === 'roundClear' || phase === 'caught') {
      drawHideView(ctx, w, h);
    } else {
      drawBonusScene(ctx, w, h);
    }
    juice.draw(ctx);
    ctx.restore();

    drawHud(ctx, w);

    if (phase === 'result') {
      const end = computeEnding();
      const res = drawResultCard(ctx, w, h, {
        title: end.title,
        scoreText: `${score} 分`,
        badge: end.badge,
        subtitle: end.subtitle,
        img: end.img,
        accent: end.accent,
        btnLabel: '再来一局',
      });
      resultBtnRect = res.btnRect;
    } else {
      resultBtnRect = null;
    }
  }

  function restart() {
    buildRun();
  }

  function cancel() {
    holding = false;
  }

  buildRun();

  return {
    playable() { return true; },
    layout,
    update,
    pointer,
    draw,
    restart,
    cancel,
  };
}
