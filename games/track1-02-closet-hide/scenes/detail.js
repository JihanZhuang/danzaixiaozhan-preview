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

const PATROL_HUNTERS = ['eileen', 'belinda', 'catgirl', 'dorothy', 'stella'];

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

  // Game phases: 'pick' | 'dive' | 'hide' | 'roundClear' | 'caught' | 'bonus' | 'bonusAct' | 'result'
  let phase = 'pick';
  let phaseTimer = 0;
  let roundIdx = 0; // 0..2
  let patrolQueue = [];
  let chosenSpot = 'closet'; // 'closet' | 'bed' | 'frame'

  // Pick phase
  const PICK_DURATION = 3.2;
  let pickTimeLeft = PICK_DURATION;
  let stepBeepTimer = 0;

  // Hide phase
  const HIDE_DURATION = 4.2;
  let hideTimeLeft = HIDE_DURATION;
  let holding = false;
  let bpm = 52; // 0 (suffocate blue) .. 100 (panic red); safe zone 22..78
  let dangerTimer = 0;
  let failReason = ''; // 'panic' | 'oxygen'
  let heartbeatSfxTimer = 0;
  let ecgHistory = new Array(64).fill(0);
  let ecgAccum = 0;
  let safeHoldTime = 0;

  // Bonus choice phase
  const BONUS_DURATION = 4.0;
  let bonusTimeLeft = BONUS_DURATION;
  let bonusChoice = ''; // 'ticket' | 'fish' | 'sneak'

  // Score
  let score = 0;

  // Hitboxes
  let soundRect = null;
  let spotRects = { closet: null, bed: null, frame: null };
  let bonusLeftRect = null;
  let bonusRightRect = null;
  let resultBtnRect = null;

  function buildRun() {
    // Pick 3 unique hunters for 3 rounds (keep stella available for round 3 or bonus)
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

  function startPickPhase() {
    phase = 'pick';
    phaseTimer = 0;
    pickTimeLeft = PICK_DURATION;
    stepBeepTimer = 0.2;
    holding = false;
    audio.play('alarm', 0.45, 0.92 + roundIdx * 0.08);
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

  function startHidePhase() {
    phase = 'hide';
    phaseTimer = 0;
    hideTimeLeft = HIDE_DURATION;
    bpm = 54;
    dangerTimer = 0;
    heartbeatSfxTimer = 0.25;
    ecgHistory = new Array(64).fill(0);
  }

  function triggerCaught(reason) {
    phase = 'caught';
    phaseTimer = 0;
    holding = false;
    failReason = reason;
    audio.play('alarm', 0.85, 1.15);
    audio.play('fail', 0.8, 0.95);
    juice.addShake(22);
    juice.burst(W * 0.5, H * 0.42, 28, ['#EF4444', '#FFD43B', '#FFFFFF'], 320, 8);
    juice.floatText(W * 0.5, H * 0.34, reason === 'oxygen' ? '憋成河豚啦!' : '被发现了!', '#FF595E', 32);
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
    if (failReason === 'panic') {
      return {
        title: '衣柜被拆了',
        badge: `💓 心跳震翻 · ${hInfo.short} 抓住你`,
        subtitle: `坚持到第 ${roundIdx + 1} 波 · 按住屏幕稳住心跳!`,
        img: assets.getHunter(hId),
        accent: '#FF595E',
      };
    }
    if (failReason === 'oxygen') {
      return {
        title: '憋气变河豚',
        badge: '🫧 憋过头咳出声啦',
        subtitle: `坚持到第 ${roundIdx + 1} 波 · 记得松手换气哦!`,
        img: assets.getEggy('blue', 'sit'),
        accent: '#38BDF8',
      };
    }
    if (bonusChoice === 'ticket') {
      return {
        title: '隐藏IF：马戏团之约',
        badge: '🎫 救赎斯黛拉 · 真结局',
        subtitle: `完美潜行3波 · 温暖了哑女的心!`,
        img: assets.getHunter('stella'),
        accent: '#FFD43B',
      };
    }
    if (bonusChoice === 'fish') {
      return {
        title: '咸鱼大逃亡',
        badge: '🐟 逃生不忘耍贱',
        subtitle: `躲过3波巡逻 · 甩条咸鱼扬长而去!`,
        img: assets.getEggy('yellow', 'pose'),
        accent: '#4CC9F0',
      };
    }
    return {
      title: '暗影潜行大师',
      badge: '🥷 3波零失误屏息',
      subtitle: '连追捕者手电筒都照不到你!',
      img: assets.getEggy('black', 'pose'),
      accent: '#8CE99A',
    };
  }

  function layout(w, h) {
    W = w;
    H = h;
    const safe = bridge.getSafeRect();
    const roomTop = safe.top + 86;
    const roomBottom = safe.bottom - 30;
    const roomH = roomBottom - roomTop;

    // 3 big illustrated hiding spot zones directly on the room
    spotRects = {
      closet: {
        x: safe.left + 8,
        y: roomTop + roomH * 0.14,
        w: Math.max(114, safe.width * 0.38),
        h: Math.max(190, roomH * 0.56),
      },
      frame: {
        x: safe.right - Math.max(126, safe.width * 0.44) - 8,
        y: roomTop + roomH * 0.06,
        w: Math.max(126, safe.width * 0.44),
        h: Math.max(118, roomH * 0.25),
      },
      bed: {
        x: safe.right - Math.max(158, safe.width * 0.52) - 6,
        y: roomTop + roomH * 0.46,
        w: Math.max(158, safe.width * 0.52),
        h: Math.max(132, roomH * 0.28),
      },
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
        stepBeepTimer = Math.max(0.28, 0.58 - (1 - pickTimeLeft / PICK_DURATION) * 0.26);
        audio.play('pop', 0.35, 0.65);
      }
      if (pickTimeLeft <= 0) {
        const spots = ['closet', 'bed', 'frame'];
        pickSpot(spots[Math.floor(Math.random() * spots.length)]);
      }
    } else if (phase === 'dive') {
      phaseTimer += dt;
      if (phaseTimer >= 0.42) {
        startHidePhase();
      }
    } else if (phase === 'hide') {
      phaseTimer += dt;
      hideTimeLeft -= dt;

      // Hunter walks from right to left across the room slit, pausing near center
      const p = Math.min(1, phaseTimer / HIDE_DURATION);
      const beamNearCenter = Math.abs(p - 0.5) < 0.22;

      // Heartbeat dynamics (smooth rhythmic hold-and-release tension!)
      const riseSpeed = (19 + roundIdx * 3) + (beamNearCenter ? 10 : 0);
      const calmSpeed = 24;
      if (holding) {
        bpm -= calmSpeed * dt;
      } else {
        bpm += riseSpeed * dt;
      }
      bpm = Math.max(0, Math.min(100, bpm));

      // Safe zone bonus (wider, fair, responsive)
      if (bpm >= 18 && bpm <= 82) {
        safeHoldTime += dt;
        dangerTimer = Math.max(0, dangerTimer - dt * 2.5);
      } else if (bpm >= 96) {
        dangerTimer += dt;
        juice.addShake(4);
        if (dangerTimer >= 0.52) {
          triggerCaught('panic');
          return;
        }
      } else if (bpm <= 4) {
        dangerTimer += dt;
        juice.addShake(4);
        if (dangerTimer >= 0.52) {
          triggerCaught('oxygen');
          return;
        }
      } else {
        dangerTimer = Math.max(0, dangerTimer - dt);
      }

      // Real deep lub-dub heartbeat SFX scaling cleanly with tension!
      heartbeatSfxTimer -= dt;
      const beatInterval = Math.max(0.30, 0.92 - (bpm / 100) * 0.56);
      if (heartbeatSfxTimer <= 0) {
        heartbeatSfxTimer = beatInterval;
        if (bpm < 18) {
          audio.play('squish', 0.34, 1.25);
        } else {
          const vol = bpm > 72 ? 0.72 : beamNearCenter ? 0.52 : 0.34;
          audio.play('heartbeat', vol, 0.88 + (bpm / 100) * 0.38);
        }
      }

      // Update live scrolling ECG trace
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
        score += 250 + Math.round(safeHoldTime * 15);
        audio.play('coin', 0.75, 1.1);
        juice.burst(W * 0.5, H * 0.45, 22, ['#22C55E', '#FFD43B', '#FFFFFF'], 240, 7);
        juice.floatText(W * 0.5, H * 0.40, '躲过巡逻! ✓', '#8CE99A', 30);
        phase = 'roundClear';
        phaseTimer = 0;
      }
    } else if (phase === 'roundClear') {
      phaseTimer += dt;
      if (phaseTimer >= 0.95) {
        if (roundIdx >= 2) {
          // Bonus final Stella ticket choice!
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

  function drawRoomScene(ctx, w, h) {
    const safe = bridge.getSafeRect();
    // Dark midnight bedroom backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#070b18');
    bg.addColorStop(0.62, '#161b33');
    bg.addColorStop(1, '#0b0e1c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Moonlit window in upper center-left
    const winX = w * 0.42;
    const winY = safe.top + 135;
    ctx.save();
    ctx.fillStyle = '#1E293B';
    roundRectPath(ctx, winX - 44, winY - 58, 88, 116, 44);
    ctx.fill();
    const moonGrad = ctx.createRadialGradient(winX + 10, winY - 14, 6, winX, winY, 64);
    moonGrad.addColorStop(0, 'rgba(186,230,253,0.45)');
    moonGrad.addColorStop(1, 'rgba(30,41,59,0)');
    ctx.fillStyle = moonGrad;
    roundRectPath(ctx, winX - 40, winY - 54, 80, 108, 40);
    ctx.fill();
    // Window crossbars
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(winX, winY - 56);
    ctx.lineTo(winX, winY + 56);
    ctx.moveTo(winX - 42, winY);
    ctx.lineTo(winX + 42, winY);
    ctx.stroke();

    // Wooden floor
    const floorY = h * 0.67;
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

    // 1. Illustrated Closet (Left)
    const cl = spotRects.closet;
    ctx.fillStyle = '#3B2314';
    roundRectPath(ctx, cl.x, cl.y, cl.w, cl.h, 14);
    ctx.fill();
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 4;
    ctx.stroke();
    // Double doors + slats
    ctx.strokeStyle = '#1F110A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cl.x + cl.w / 2, cl.y + 8);
    ctx.lineTo(cl.x + cl.w / 2, cl.y + cl.h - 8);
    ctx.stroke();
    for (let sy = cl.y + 24; sy < cl.y + cl.h - 32; sy += 16) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(cl.x + 12, sy, cl.w / 2 - 18, 5);
      ctx.fillRect(cl.x + cl.w / 2 + 6, sy, cl.w / 2 - 18, 5);
    }
    // Knobs
    ctx.fillStyle = '#FBBF24';
    ctx.beginPath();
    ctx.arc(cl.x + cl.w / 2 - 9, cl.y + cl.h * 0.55, 4, 0, Math.PI * 2);
    ctx.arc(cl.x + cl.w / 2 + 9, cl.y + cl.h * 0.55, 4, 0, Math.PI * 2);
    ctx.fill();

    // 2. Illustrated Ornate Painting Frame (Upper Right)
    const fr = spotRects.frame;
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
    ctx.arc(fr.x + fr.w * 0.65, fr.y + fr.h * 0.36, 12, 0, Math.PI * 2);
    ctx.fill();

    // 3. Illustrated Bed with Dark Underside (Lower Right)
    const bd = spotRects.bed;
    // Bed frame + headboard
    ctx.fillStyle = '#451A03';
    roundRectPath(ctx, bd.x, bd.y, bd.w, bd.h * 0.62, 12);
    ctx.fill();
    // Quilt blanket
    ctx.fillStyle = '#4338CA';
    roundRectPath(ctx, bd.x + 6, bd.y + 16, bd.w - 12, bd.h * 0.45, 10);
    ctx.fill();
    // Pillow
    ctx.fillStyle = '#E0E7FF';
    roundRectPath(ctx, bd.x + bd.w - 48, bd.y + 10, 36, 22, 8);
    ctx.fill();
    // Dark hiding gap under bed
    ctx.fillStyle = '#05070E';
    roundRectPath(ctx, bd.x + 8, bd.y + bd.h * 0.58, bd.w - 16, bd.h * 0.38, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56,189,248,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Swaying flashlight cone beam sweeping from doorway
    const beamAngle = Math.sin(t * 2.4) * 0.38;
    ctx.save();
    ctx.translate(w * 0.5, safe.top + 60);
    ctx.rotate(beamAngle);
    const beamGrad = ctx.createLinearGradient(0, 0, 0, h * 0.72);
    beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.28)');
    beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(18, 0);
    ctx.lineTo(145, h * 0.72);
    ctx.lineTo(-145, h * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Scared Eggy in center floor waiting to dive
    let eggyX = w * 0.45;
    let eggyY = floorY + 26;
    let eggyScale = 1;
    if (phase === 'dive') {
      const dp = Math.min(1, phaseTimer / 0.42);
      const target = spotRects[chosenSpot];
      eggyX = w * 0.45 + (target.x + target.w / 2 - w * 0.45) * dp;
      eggyY = floorY + 26 + (target.y + target.h / 2 - (floorY + 26)) * dp - Math.sin(dp * Math.PI) * 60;
      eggyScale = 1 - dp * 0.65;
    }
    drawSprite(ctx, assets.getEggy('yellow', phase === 'dive' ? 'walk' : 'look'), eggyX, eggyY, 118, 118, {
      scaleX: eggyScale,
      scaleY: eggyScale,
      shadow: phase === 'pick',
    });

    // Big glowing interactive arrow cues on all 3 spots during 'pick'
    if (phase === 'pick') {
      const spots = [
        { key: 'closet', label: '🚪 衣柜' },
        { key: 'frame', label: '🖼️ 画后' },
        { key: 'bed', label: '🛏️ 床底' },
      ];
      const bounce = Math.sin(t * 9) * 7;
      for (const sp of spots) {
        const r = spotRects[sp.key];
        const cx = r.x + r.w / 2;
        const cy = r.y + r.h / 2;
        // Pulsing highlight outline
        ctx.strokeStyle = `rgba(255, 212, 59, ${0.55 + Math.sin(t * 8) * 0.35})`;
        ctx.lineWidth = 3.5;
        roundRectPath(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 15);
        ctx.stroke();

        // Down arrow + short pill label
        ctx.fillStyle = '#FFD43B';
        ctx.font = '900 28px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⬇️', cx, cy - 26 + bounce);

        drawBadge(ctx, cx, cy + 16, sp.label, {
          bg: 'rgba(15,23,42,0.88)',
          color: '#FFD43B',
          border: '#FFD43B',
          fontSize: 16,
          h: 34,
          padX: 12,
        });
      }

      // Approaching Hunter shadow + timer banner at top
      const hInfo = hunterById(patrolQueue[roundIdx]);
      drawBadge(ctx, w / 2, safe.top + 74, `👣 ${hInfo.short} 逼近! 快点躲藏 ${pickTimeLeft.toFixed(1)}s`, {
        bg: 'rgba(127,29,29,0.88)',
        color: '#FEF08A',
        border: '#EF4444',
        fontSize: 16,
        h: 36,
      });
    }
    ctx.restore();
  }

  function drawHideView(ctx, w, h) {
    const safe = bridge.getSafeRect();
    const hId = patrolQueue[roundIdx] || 'eileen';
    const hInfo = hunterById(hId);
    const p = Math.min(1, phaseTimer / HIDE_DURATION);

    // Background dark room seen through slit
    const roomGrad = ctx.createLinearGradient(0, 0, 0, h * 0.72);
    roomGrad.addColorStop(0, '#090e1f');
    roomGrad.addColorStop(0.5, '#19223c');
    roomGrad.addColorStop(1, '#090b14');
    ctx.fillStyle = roomGrad;
    ctx.fillRect(0, 0, w, h);

    // Sweeping Hunter position (glides smoothly right -> left, slows down near center)
    const smoothP = p + Math.sin(p * Math.PI * 2) * 0.05;
    let hunterX = w * 1.18 - smoothP * (w * 1.36);
    let hunterY = h * 0.42 + Math.sin(t * 4.5) * 10;
    let hunterScale = 1.05 + Math.sin(p * Math.PI) * 0.25;

    if (phase === 'caught') {
      const cp = Math.min(1, phaseTimer / 0.55);
      hunterX = w * 0.5;
      hunterY = h * 0.42;
      hunterScale = 1.15 + cp * 0.48;
    }

    // Hunter sweeping flashlight beam
    ctx.save();
    const beamSpread = Math.sin(t * 3.8) * 55;
    const beamGrad = ctx.createRadialGradient(hunterX + beamSpread, h * 0.44, 15, hunterX + beamSpread, h * 0.44, 175);
    beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.42)');
    beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(0, 0, w, h * 0.7);
    ctx.restore();

    // Giant high-res Hunter gliding past!
    drawSprite(ctx, assets.getHunter(hId), hunterX, hunterY, 275, 315, {
      scaleX: hunterScale,
      scaleY: hunterScale,
    });

    // Foreground peeking mask depending on hiding spot (disappears dramatically when caught!)
    if (phase !== 'caught') {
      ctx.save();
      if (chosenSpot === 'closet') {
        // Wooden closet vertical slats with moonlit peeking slits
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
        // Top & bottom wardrobe frame
        ctx.fillStyle = '#120905';
        ctx.fillRect(0, 0, w, safe.top + 88);
        ctx.fillRect(0, h * 0.65, w, h * 0.35);
      } else if (chosenSpot === 'bed') {
        // Hanging bed blanket top + floor bottom
        ctx.fillStyle = '#16112E';
        ctx.fillRect(0, 0, w, h * 0.28);
        // Scalloped blanket edge
        ctx.fillStyle = '#312E81';
        ctx.fillRect(0, h * 0.25, w, 24);
        ctx.fillStyle = '#09090F';
        ctx.fillRect(0, h * 0.64, w, h * 0.36);
      } else {
        // Ornate starry painting frame peeking window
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
    }

    // Danger vignette (red if high BPM, icy blue if low oxygen)
    if (phase === 'hide') {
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

    // Bottom Heartbeat ECG + Breath Hold Control Deck
    if (phase === 'hide' || phase === 'roundClear') {
      const deckY = h * 0.65;
      const barW = Math.min(w - 44, 332);
      const barX = (w - barW) / 2;

      // Top patrol timer bar
      const timeRatio = Math.max(0, hideTimeLeft / HIDE_DURATION);
      drawBadge(ctx, w / 2, safe.top + 70, `👀 ${hInfo.short} 巡逻中  ${Math.max(0, hideTimeLeft).toFixed(1)}s`, {
        bg: 'rgba(15,23,42,0.85)',
        color: '#FEF08A',
        border: hInfo.color,
        fontSize: 15,
        h: 34,
      });

      // Live scrolling ECG oscilloscope box
      const ecgH = 44;
      const ecgY = deckY + 12;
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

      // Safe-Zone Breath/Heartbeat Gauge
      const gaugeY = ecgY + ecgH + 14;
      const gaugeH = 26;
      ctx.save();
      ctx.fillStyle = '#0F172A';
      roundRectPath(ctx, barX, gaugeY, barW, gaugeH, 13);
      ctx.fill();

      // Left Blue low-O2 zone (0..22%)
      ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      roundRectPath(ctx, barX + 2, gaugeY + 2, barW * 0.22, gaugeH - 4, 11);
      ctx.fill();

      // Middle Green safe zone (22..78%)
      ctx.fillStyle = 'rgba(34, 197, 94, 0.55)';
      ctx.fillRect(barX + barW * 0.22, gaugeY + 2, barW * 0.56, gaugeH - 4);

      // Right Red panic zone (78..100%)
      ctx.fillStyle = 'rgba(239, 68, 68, 0.5)';
      roundRectPath(ctx, barX + barW * 0.78, gaugeY + 2, barW * 0.22 - 2, gaugeH - 4, 11);
      ctx.fill();

      // Marker needle
      const markerX = barX + (bpm / 100) * barW;
      ctx.fillStyle = '#FFFFFF';
      roundRectPath(ctx, markerX - 6, gaugeY - 4, 12, gaugeH + 8, 6);
      ctx.fill();
      ctx.strokeStyle = ecgColor;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Ultra-short zone cue icons
      ctx.font = '800 12px "PingFang SC", system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#7DD3FC';
      ctx.fillText('❄️换气', barX + 6, gaugeY + gaugeH / 2);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#DCFCE7';
      ctx.fillText('💚稳住绿区', barX + barW * 0.5, gaugeY + gaugeH / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FCA5A5';
      ctx.fillText('💓爆表', barX + barW - 6, gaugeY + gaugeH / 2);
      ctx.restore();

      // Giant pulsing Hold-Breath pad at bottom
      const padY = Math.min(safe.bottom - 52, gaugeY + gaugeH + 62);
      const padR = 46;
      const pulse = holding ? 0.92 : (1 + Math.sin(t * 7) * 0.06);
      ctx.save();
      ctx.translate(w / 2, padY);
      ctx.scale(pulse, pulse);
      const padGrad = ctx.createRadialGradient(0, -10, 6, 0, 0, padR);
      if (holding) {
        padGrad.addColorStop(0, '#38BDF8');
        padGrad.addColorStop(1, '#0284C7');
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

      ctx.fillStyle = holding ? '#FFFFFF' : '#111827';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 24px system-ui, sans-serif';
      ctx.fillText(holding ? '🫧' : '✋', 0, -12);
      ctx.font = '900 15px "PingFang SC", system-ui, sans-serif';
      ctx.fillText(holding ? '屏息中' : '按住屏息', 0, 16);
      ctx.restore();

      // Tiny progress bar under top badge showing patrol remaining
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      roundRectPath(ctx, w / 2 - 80, safe.top + 92, 160, 6, 3);
      ctx.fill();
      ctx.fillStyle = '#22C55E';
      roundRectPath(ctx, w / 2 - 80, safe.top + 92, 160 * (1 - timeRatio), 6, 3);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawBonusScene(ctx, w, h) {
    const safe = bridge.getSafeRect();
    // Moonlit cinematic finale with Stella dropping her circus ticket!
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0b1026');
    grad.addColorStop(0.55, '#1e2952');
    grad.addColorStop(1, '#0d1022');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Soft golden moonlight beam
    ctx.save();
    const beam = ctx.createRadialGradient(w * 0.5, h * 0.36, 20, w * 0.5, h * 0.38, 220);
    beam.addColorStop(0, 'rgba(255,212,59,0.28)');
    beam.addColorStop(1, 'rgba(255,212,59,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    const actP = phase === 'bonusAct' ? Math.min(1, phaseTimer / 1.6) : 0;

    // Stella portrait
    const stellaX = w * 0.64 + (bonusChoice === 'fish' ? actP * 90 : 0);
    const stellaY = h * 0.42 + Math.sin(t * 2.5) * 6;
    drawSprite(ctx, assets.getHunter('stella'), stellaX, stellaY, 210, 235, { shadow: true });

    // Eggy peeking out
    const eggyX = w * 0.28 + (bonusChoice === 'ticket' ? actP * 55 : (bonusChoice === 'fish' ? -actP * 190 : 0));
    const eggyY = h * 0.50 - (bonusChoice === 'fish' ? Math.sin(actP * Math.PI * 3) * 18 : 0);
    drawSprite(ctx, assets.getEggy('yellow', bonusChoice === 'ticket' ? 'pose' : 'walk'), eggyX, eggyY, 130, 130, { shadow: true });

    // Glowing circus ticket on floor / flying to Stella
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
      drawBadge(ctx, w / 2, safe.top + 78, `🎫 斯黛拉掉了门票!  ${bonusTimeLeft.toFixed(1)}s`, {
        bg: 'rgba(15,23,42,0.88)',
        color: '#FFD43B',
        border: '#FFD43B',
        fontSize: 16,
        h: 36,
      });

      drawPillButton(ctx, bonusLeftRect, '递给她', {
        icon: '🎫',
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#111827',
        fontSize: 20,
        subLabel: '隐藏结局',
      });
      drawPillButton(ctx, bonusRightRect, '扔咸鱼跑', {
        icon: '🐟',
        bg: '#4CC9F0',
        bgBottom: '#0284C7',
        text: '#FFFFFF',
        fontSize: 19,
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
    if (phase === 'pick' || phase === 'dive') {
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
