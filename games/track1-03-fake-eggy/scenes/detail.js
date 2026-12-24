import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, EGGY_INFO, HUNTERS } from '../../../shared/assets.js';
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

const REAL_PROFILES = [
  { eggyId: 'green', pose: 'sleep', prop: null, name: '蛋小绿' },
  { eggyId: 'blue', pose: 'std', prop: 'prop_headphones', name: '蛋小蓝' },
  { eggyId: 'yellow', pose: 'std', prop: 'prop_fish', name: '蛋小黄' },
  { eggyId: 'black', pose: 'std', prop: null, name: '蛋小黑' },
  { eggyId: 'red', pose: 'std', prop: null, name: '蛋小红' },
  { eggyId: 'pink', pose: 'std', prop: null, name: '蛋小粉' },
  { eggyId: 'yellow', pose: 'pose', prop: 'prop_headphones', name: '蛋小黄' },
  { eggyId: 'pink', pose: 'pose', prop: 'prop_fish', name: '蛋小粉' },
];

const IMPOSTOR_TELLS = [
  'hunter_peek',
  'demon_eyes',
  'upside_glitch',
  'shadow_horns',
  'color_glitch',
];

const IMPOSTOR_HUNTERS = ['belinda', 'stella', 'clown', 'catgirl', 'heather', 'eileen'];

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
    ['eggies', 'green_sleep'], ['eggies', 'green_happy'], ['eggies', 'green_sit'],
    ['eggies', 'blue_std'], ['eggies', 'blue_pose'], ['eggies', 'blue_sit'],
    ['eggies', 'yellow_std'], ['eggies', 'yellow_pose'], ['eggies', 'yellow_sit'],
    ['eggies', 'black_std'], ['eggies', 'black_pose'], ['eggies', 'black_sit'],
    ['eggies', 'red_std'], ['eggies', 'red_cheer'], ['eggies', 'red_sit'],
    ['eggies', 'pink_std'], ['eggies', 'pink_pose'], ['eggies', 'pink_sit'],
    ['props', 'prop_fish'], ['props', 'prop_headphones'],
    ['hunters', 'belinda'], ['hunters', 'stella'], ['hunters', 'clown'],
    ['hunters', 'catgirl'], ['hunters', 'heather'], ['hunters', 'eileen'],
  ]);

  let W = 390;
  let H = 844;
  let t = 0;

  let visitors = [];
  let visitorIdx = 0;
  const TOTAL_VISITORS = 8;
  const INSPECT_DURATION = 6.0;
  const WALK_DURATION = 0.38;
  const RESOLVE_DURATION = 1.25;

  let phase = 'walkin'; // 'walkin' | 'inspect' | 'resolve' | 'result'
  let phaseTimer = 0;
  let timeLeft = INSPECT_DURATION;

  let hearts = 3;
  let score = 0;
  let correctCount = 0;
  let caughtImpostors = 0;
  let streak = 0;
  let lastAction = ''; // 'let_ok' | 'block_ok' | 'let_bad' | 'block_bad' | 'timeout'
  let killerHunterId = 'clown';
  let redFlash = 0;
  let pressedBtn = '';

  // Layout rects
  let soundRect = null;
  let allowRect = null;
  let blockRect = null;
  let resultBtnRect = null;

  function buildVisitors() {
    const profiles = shuffle(REAL_PROFILES);
    // Guarantee balanced ~50% real (4) and ~50% impostor (4), randomized order
    const flags = shuffle([true, true, true, true, false, false, false, false]);
    const tells = shuffle(IMPOSTOR_TELLS.concat(IMPOSTOR_TELLS));
    const hunters = shuffle(IMPOSTOR_HUNTERS.concat(IMPOSTOR_HUNTERS));

    visitors = profiles.slice(0, TOTAL_VISITORS).map((prof, i) => {
      const isFake = flags[i];
      const tell = tells[i];
      const hunterId = hunters[i];
      let fakeEggyId = prof.eggyId;
      if (isFake && tell === 'color_glitch') {
        const altIds = ['yellow', 'pink', 'blue', 'black', 'red'].filter((id) => id !== prof.eggyId);
        fakeEggyId = altIds[i % altIds.length];
      }
      return {
        ref: prof,
        isFake,
        tell,
        hunterId,
        fakeEggyId,
      };
    });
  }

  function buildRun() {
    buildVisitors();
    visitorIdx = 0;
    hearts = 3;
    score = 0;
    correctCount = 0;
    caughtImpostors = 0;
    streak = 0;
    lastAction = '';
    killerHunterId = 'belinda';
    redFlash = 0;
    pressedBtn = '';
    juice.clear();
    startVisitor();
  }

  function startVisitor() {
    phase = 'walkin';
    phaseTimer = 0;
    timeLeft = INSPECT_DURATION;
    lastAction = '';
    audio.play('pop', 0.45, 0.9 + (visitorIdx % 3) * 0.1);
  }

  function decide(action) {
    if (phase !== 'inspect') return;
    const v = visitors[visitorIdx];
    phase = 'resolve';
    phaseTimer = 0;
    pressedBtn = '';

    if (action === 'allow') {
      if (!v.isFake) {
        lastAction = 'let_ok';
        correctCount++;
        streak++;
        const pts = 120 + streak * 25 + Math.round(timeLeft * 12);
        score += pts;
        audio.play('giggle', 0.72, 1.0 + Math.min(0.25, streak * 0.04));
        audio.play('coin', 0.72, 1.0 + Math.min(0.4, streak * 0.06));
        juice.burst(W * 0.5, H * 0.5, 22, ['#22C55E', '#FFD43B', '#FFFFFF'], 240, 7);
        juice.floatText(W * 0.5, H * 0.42, `真蛋放行! +${pts}`, '#8CE99A', 26);
      } else {
        lastAction = 'let_bad';
        hearts = Math.max(0, hearts - 1);
        streak = 0;
        killerHunterId = v.hunterId;
        redFlash = 0.85;
        audio.play('alarm', 0.9, 1.12);
        audio.play('fail', 0.82, 0.95);
        juice.addShake(24);
        juice.burst(W * 0.5, H * 0.5, 28, ['#EF4444', '#A855F7', '#FFFFFF'], 340, 8);
        juice.floatText(W * 0.5, H * 0.38, '内鬼冲进来啦!', '#FF595E', 30);
      }
    } else if (action === 'block') {
      if (v.isFake) {
        lastAction = 'block_ok';
        correctCount++;
        caughtImpostors++;
        streak++;
        const pts = 160 + streak * 30 + Math.round(timeLeft * 15);
        score += pts;
        audio.play('slam', 0.88, 1.0);
        audio.play('combo', 0.72, 1.0 + Math.min(0.35, streak * 0.06));
        juice.addShake(16);
        juice.burst(W * 0.5, H * 0.52, 26, ['#FFD43B', '#38BDF8', '#FF7EB6', '#FFFFFF'], 310, 7);
        juice.ring(W * 0.5, H * 0.52, 125, '#FFD43B');
        juice.floatText(W * 0.5, H * 0.40, `抓到假蛋! +${pts}`, '#FFD43B', 28);
      } else {
        lastAction = 'block_bad';
        hearts = Math.max(0, hearts - 1);
        streak = 0;
        audio.play('boing', 0.85, 0.75);
        audio.play('fail', 0.7, 1.0);
        juice.addShake(15);
        juice.burst(W * 0.5, H * 0.52, 18, ['#FB923C', '#FFFFFF'], 240, 6);
        juice.floatText(W * 0.5, H * 0.40, '误伤真蛋仔!', '#FB923C', 28);
      }
    } else {
      lastAction = 'timeout';
      hearts = Math.max(0, hearts - 1);
      streak = 0;
      if (v.isFake) killerHunterId = v.hunterId;
      audio.play('fail', 0.75, 0.9);
      juice.addShake(14);
      juice.floatText(W * 0.5, H * 0.42, '发呆超时!', '#FF595E', 28);
    }
  }

  function computeEnding() {
    if (hearts <= 0 || correctCount <= 3) {
      const hInfo = hunterById(killerHunterId);
      return {
        title: '宿舍沦陷',
        badge: `🚨 ${hInfo.short} 混进宿舍开派对`,
        subtitle: `识破 ${correctCount}/${TOTAL_VISITORS} 位 · 下次看清背后的眼睛!`,
        img: assets.getHunter(killerHunterId),
        accent: '#FF595E',
      };
    }
    if (correctCount === TOTAL_VISITORS) {
      return {
        title: '午夜门神',
        badge: `🏆 8/8 全对 · 零放过内鬼`,
        subtitle: `抓获 ${caughtImpostors} 只假蛋仔 · 宿舍今晚超安全!`,
        img: assets.getEggy('black', 'pose'),
        accent: '#FFD43B',
      };
    }
    if (correctCount >= 6) {
      return {
        title: '火眼金睛',
        badge: `👁️ 识破 ${correctCount}/${TOTAL_VISITORS} 位访客`,
        subtitle: `抓住 ${caughtImpostors} 个伪装者 · 靠谱宿管蛋!`,
        img: assets.getEggy('blue', 'pose'),
        accent: '#4CC9F0',
      };
    }
    return {
      title: '迷糊宿管蛋',
      badge: `💤 识破 ${correctCount}/${TOTAL_VISITORS} 位访客`,
      subtitle: '差点把追捕者当室友放进来!',
      img: assets.getEggy('green', 'sleep'),
      accent: '#8CE99A',
    };
  }

  function layout(w, h) {
    W = w;
    H = h;
    const safe = bridge.getSafeRect();
    const gap = 12;
    const btnW = Math.max(138, Math.min(176, Math.floor((safe.width - gap) / 2)));
    const btnH = Math.max(76, Math.min(90, Math.floor(h * 0.105)));
    const totalW = btnW * 2 + gap;
    const sx = (w - totalW) / 2;
    const by = safe.bottom - btnH - 14;
    allowRect = { x: sx, y: by, w: btnW, h: btnH };
    blockRect = { x: sx + btnW + gap, y: by, w: btnW, h: btnH };
  }

  function update(dt) {
    t += dt;
    redFlash = Math.max(0, redFlash - dt * 2.2);
    juice.update(dt);

    if (phase === 'walkin') {
      phaseTimer += dt;
      if (phaseTimer >= WALK_DURATION) {
        phase = 'inspect';
        phaseTimer = 0;
        timeLeft = INSPECT_DURATION;
      }
    } else if (phase === 'inspect') {
      phaseTimer += dt;
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        decide('timeout');
      }
    } else if (phase === 'resolve') {
      phaseTimer += dt;
      if (phaseTimer >= RESOLVE_DURATION) {
        if (hearts <= 0 || visitorIdx >= TOTAL_VISITORS - 1) {
          phase = 'result';
          phaseTimer = 0;
          if (hearts > 0 && correctCount >= 6) {
            audio.play('win', 0.8);
            audio.play('firework', 0.72);
            juice.burst(W * 0.5, H * 0.32, 34, ['#FFD43B', '#4CC9F0', '#8CE99A', '#FF7EB6'], 330, 8);
          } else if (hearts <= 0) {
            audio.play('fail', 0.85, 0.9);
          }
        } else {
          visitorIdx++;
          startVisitor();
        }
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
      if (phase === 'inspect') {
        if (hitRect(pt, allowRect)) {
          pressedBtn = 'allow';
          decide('allow');
          return;
        }
        if (hitRect(pt, blockRect)) {
          pressedBtn = 'block';
          decide('block');
          return;
        }
      }
    } else if (type === 'pointerup' || type === 'pointercancel') {
      pressedBtn = '';
    }
  }

  function drawRefCard(ctx, w, safe, v) {
    const cardW = Math.min(w - 36, 268);
    const cardH = 82;
    const cx = (w - cardW) / 2;
    const cy = safe.top + 54;

    ctx.save();
    // Polaroid style ID card
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    roundRectPath(ctx, cx, cy, cardW, cardH, 18);
    ctx.fill();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Small crisp photo frame on right of card
    const photoX = cx + cardW - 46;
    const photoY = cy + cardH / 2;
    ctx.fillStyle = '#E0F2FE';
    roundRectPath(ctx, photoX - 34, cy + 8, 68, cardH - 16, 12);
    ctx.fill();
    drawSprite(ctx, assets.getEggy(v.ref.eggyId, v.ref.pose), photoX, photoY + 2, 58, 58);
    if (v.ref.prop) {
      drawSprite(ctx, assets.getProp(v.ref.prop), photoX + 20, photoY - 12, 34, 34, { rot: -0.2 });
    }

    // Short visual label on left
    ctx.fillStyle = '#38BDF8';
    ctx.font = '900 13px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('📸 真蛋仔参考图', cx + 16, cy + 24);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 21px "PingFang SC", system-ui, sans-serif';
    const propIcon = v.ref.prop === 'prop_fish' ? ' +🐟' : (v.ref.prop === 'prop_headphones' ? ' +🎧' : '');
    ctx.fillText(`${v.ref.name}${propIcon}`, cx + 16, cy + 54);
    ctx.restore();

    return cy + cardH;
  }

  function drawDormDoorAndVisitor(ctx, w, h, topBound, bottomBound, v) {
    const doorW = Math.min(w - 32, 326);
    const doorH = Math.max(240, bottomBound - topBound - 34);
    const dx = (w - doorW) / 2;
    const dy = topBound + 14;

    ctx.save();
    // Outer metallic dorm door frame
    const frameGrad = ctx.createLinearGradient(dx, dy, dx, dy + doorH);
    frameGrad.addColorStop(0, '#334155');
    frameGrad.addColorStop(1, '#1E293B');
    ctx.fillStyle = frameGrad;
    roundRectPath(ctx, dx, dy, doorW, doorH, 26);
    ctx.fill();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Door security lamp (top center of door)
    const lampColor = phase === 'resolve'
      ? (lastAction.endsWith('ok') ? '#22C55E' : '#EF4444')
      : (timeLeft < 2.0 ? '#EF4444' : '#FACC15');
    ctx.fillStyle = lampColor;
    ctx.beginPath();
    ctx.arc(w / 2, dy + 16, 7, 0, Math.PI * 2);
    ctx.fill();

    // Peephole / Observation Glass Window
    const winPad = 18;
    const wx = dx + winPad;
    const wy = dy + 32;
    const ww = doorW - winPad * 2;
    const wh = doorH - 54;

    ctx.save();
    roundRectPath(ctx, wx, wy, ww, wh, 18);
    ctx.clip();

    // Window backdrop (spooky midnight hallway outside dorm)
    const hallGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
    if (phase === 'resolve' && lastAction === 'let_ok') {
      hallGrad.addColorStop(0, '#FEF08A');
      hallGrad.addColorStop(1, '#F59E0B');
    } else if (v.isFake && (v.tell === 'demon_eyes' || v.tell === 'shadow_horns')) {
      hallGrad.addColorStop(0, '#1E1035');
      hallGrad.addColorStop(1, '#0F071F');
    } else {
      hallGrad.addColorStop(0, '#172554');
      hallGrad.addColorStop(1, '#0F172A');
    }
    ctx.fillStyle = hallGrad;
    ctx.fillRect(wx, wy, ww, wh);

    // Subtle hallway moonlight beam
    const moon = ctx.createRadialGradient(w / 2, wy + wh * 0.3, 15, w / 2, wy + wh * 0.45, ww * 0.65);
    moon.addColorStop(0, 'rgba(147, 197, 253, 0.24)');
    moon.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = moon;
    ctx.fillRect(wx, wy, ww, wh);

    // Visitor positioning
    const walkP = phase === 'walkin' ? Math.min(1, phaseTimer / WALK_DURATION) : 1;
    const easeWalk = 1 - Math.pow(1 - walkP, 3);
    const resP = phase === 'resolve' ? Math.min(1, phaseTimer / RESOLVE_DURATION) : 0;

    let vx = wx + ww * 0.5 - (1 - easeWalk) * ww * 0.7;
    let vy = wy + wh * 0.60 - Math.abs(Math.sin(walkP * Math.PI * 2)) * 14 + Math.sin(t * 4.5) * 4;
    let vScaleX = 1;
    let vScaleY = 1;
    let vRot = 0;
    let vPose = v.ref.pose;

    if (phase === 'resolve') {
      if (lastAction === 'let_ok') {
        vPose = 'pose';
        vy -= Math.abs(Math.sin(resP * Math.PI * 3)) * 22;
        vScaleX = 1 + resP * 0.22;
        vScaleY = 1 + resP * 0.22;
      } else if (lastAction === 'block_bad') {
        vPose = 'sit';
        vScaleY = 0.65;
        vScaleX = 1.25;
        vy += 28;
      } else if (lastAction === 'block_ok') {
        vScaleY = 0.55;
        vScaleX = 1.3;
        vy += 32;
      }
    }

    // --- IMPOSTOR VISUAL TELLS (PURE VISUAL, ZERO TEXT!) ---
    if (v.isFake && !(phase === 'resolve' && lastAction === 'let_bad')) {
      if (v.tell === 'hunter_peek') {
        // Real Hunter peeking out cleanly inside the glass window behind Eggy's shoulder!
        const peekOffset = Math.sin(t * 3.8) * 10;
        drawSprite(ctx, assets.getHunter(v.hunterId), vx + 54 + peekOffset, vy - 14, 138, 156, {
          rot: 0.12,
          alpha: 0.94,
        });
      } else if (v.tell === 'shadow_horns') {
        // Giant menacing horned shadow looming right behind the Eggy
        ctx.save();
        ctx.fillStyle = 'rgba(139, 92, 246, 0.36)';
        ctx.beginPath();
        ctx.arc(vx, vy - 12, 84 + Math.sin(t * 8) * 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#090414';
        ctx.beginPath();
        ctx.moveTo(vx - 54, vy - 40);
        ctx.lineTo(vx - 74, vy - 108);
        ctx.lineTo(vx - 18, vy - 62);
        ctx.lineTo(vx + 18, vy - 62);
        ctx.lineTo(vx + 74, vy - 108);
        ctx.lineTo(vx + 54, vy - 40);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (v.tell === 'demon_eyes') {
        // Swirling dark purple smoke clouds rising behind Eggy
        ctx.save();
        for (let i = 0; i < 6; i++) {
          const sx = vx + Math.sin(t * 2.5 + i * 1.1) * 62;
          const sy = vy + 30 - ((t * 55 + i * 28) % 130);
          ctx.fillStyle = 'rgba(168, 85, 247, 0.38)';
          ctx.beginPath();
          ctx.arc(sx, sy, 18 + (i % 3) * 6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (v.tell === 'upside_glitch') {
        // Upside-down / glitching silhouette + ghost echo
        vScaleY = -1;
        vRot = Math.sin(t * 16) * 0.12;
        const jx = Math.sin(t * 40) * 8;
        drawSprite(ctx, assets.getEggy(v.fakeEggyId, vPose), vx + jx + 12, vy, 154, 154, {
          scaleY: -1,
          alpha: 0.35,
        });
      } else if (v.tell === 'color_glitch') {
        // Wrong Eggy color + eerie glitch aura ring!
        ctx.save();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
        ctx.lineWidth = 4;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.arc(vx, vy, 78 + Math.sin(t * 10) * 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Draw the Visitor Eggy (unless Hunter already busted through!)
    const showHunterJumpIn = phase === 'resolve' && lastAction === 'let_bad';
    if (!showHunterJumpIn) {
      const spriteEggyId = v.isFake && v.tell === 'color_glitch' ? v.fakeEggyId : v.ref.eggyId;
      drawSprite(ctx, assets.getEggy(spriteEggyId, vPose), vx, vy, 158, 158, {
        scaleX: vScaleX,
        scaleY: vScaleY,
        rot: vRot,
        shadow: vScaleY > 0,
      });

      // Draw prop if real (or if fake with non-prop tell)
      if (v.ref.prop && !(v.isFake && v.tell === 'shadow_horns')) {
        drawSprite(ctx, assets.getProp(v.ref.prop), vx + 46, vy - 26, 72, 72, {
          rot: Math.sin(t * 5) * 0.15,
        });
      }

      // Overlay glowing crimson demon eyes for 'demon_eyes' & 'shadow_horns'
      if (v.isFake && (v.tell === 'demon_eyes' || v.tell === 'shadow_horns')) {
        const eyeGlow = 0.65 + 0.35 * Math.sin(t * 14);
        ctx.save();
        ctx.fillStyle = `rgba(239, 68, 68, ${eyeGlow})`;
        ctx.shadowColor = '#EF4444';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.ellipse(vx - 17, vy - 18, 9, 5, 0.2, 0, Math.PI * 2);
        ctx.ellipse(vx + 17, vy - 18, 9, 5, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(vx - 17, vy - 18, 3, 0, Math.PI * 2);
        ctx.arc(vx + 17, vy - 18, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Glitch scanlines for 'upside_glitch' or 'color_glitch'
      if (v.isFake && (v.tell === 'upside_glitch' || v.tell === 'color_glitch')) {
        ctx.save();
        for (let g = 0; g < 5; g++) {
          const gy = wy + ((t * 180 + g * 58) % wh);
          ctx.fillStyle = g % 2 === 0 ? 'rgba(56,189,248,0.28)' : 'rgba(244,63,94,0.28)';
          ctx.fillRect(wx, gy, ww, 4);
        }
        ctx.restore();
      }
    } else {
      // GIANT Hunter busts right through the doorway!
      const jp = Math.min(1, resP * 2.2);
      const hScale = 0.75 + jp * 0.72;
      drawSprite(ctx, assets.getHunter(v.hunterId), w / 2, wy + wh * 0.52, 235, 255, {
        scaleX: hScale,
        scaleY: hScale,
        rot: Math.sin(t * 24) * 0.08,
      });
    }

    // Security Shutter Slam Animation when player taps 🚨 拉闸拦截!
    if (phase === 'resolve' && (lastAction === 'block_ok' || lastAction === 'block_bad')) {
      const slamP = Math.min(1, resP / 0.24);
      const shutterH = wh * (0.86 * slamP);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(wx, wy, ww, shutterH);
      // Yellow-black hazard stripes at bottom lip of shutter
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(wx, wy + shutterH - 28, ww, 28);
      ctx.fillStyle = '#111827';
      for (let sx = wx - 20; sx < wx + ww + 20; sx += 32) {
        ctx.beginPath();
        ctx.moveTo(sx, wy + shutterH - 28);
        ctx.lineTo(sx + 16, wy + shutterH - 28);
        ctx.lineTo(sx + 6, wy + shutterH);
        ctx.lineTo(sx - 10, wy + shutterH);
        ctx.closePath();
        ctx.fill();
      }
      // Show caught Hunter popping dizzy icon above shutter!
      if (lastAction === 'block_ok' && slamP >= 0.9) {
        drawSprite(ctx, assets.getHunter(v.hunterId), w / 2, wy + shutterH * 0.44, 120, 120, {
          rot: Math.sin(t * 14) * 0.18,
          alpha: 0.92,
        });
        drawBadge(ctx, w / 2, wy + shutterH - 54, '🚨 伪装识破!', {
          bg: 'rgba(15,23,42,0.9)',
          color: '#FFD43B',
          border: '#FFD43B',
          fontSize: 16,
          h: 32,
        });
      }
    }

    // Subtle glass reflection diagonal
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.moveTo(wx + 20, wy);
    ctx.lineTo(wx + 85, wy);
    ctx.lineTo(wx + 25, wy + wh);
    ctx.lineTo(wx - 40, wy + wh);
    ctx.closePath();
    ctx.fill();

    ctx.restore(); // end clip

    // Glass frame border
    ctx.strokeStyle = phase === 'inspect' && timeLeft < 2 ? '#EF4444' : '#94A3B8';
    ctx.lineWidth = 4;
    roundRectPath(ctx, wx, wy, ww, wh, 18);
    ctx.stroke();

    // Timer progress strip right under window
    const barY = dy + doorH - 13;
    const ratio = phase === 'inspect' ? Math.max(0, timeLeft / INSPECT_DURATION) : 0;
    ctx.fillStyle = 'rgba(15,23,42,0.8)';
    roundRectPath(ctx, wx, barY, ww, 8, 4);
    ctx.fill();
    if (ratio > 0.01) {
      ctx.fillStyle = ratio > 0.4 ? '#38BDF8' : (ratio > 0.2 ? '#FACC15' : '#EF4444');
      roundRectPath(ctx, wx, barY, ww * ratio, 8, 4);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHud(ctx, w) {
    const safe = bridge.getSafeRect();
    const y = safe.top + 24;

    drawBadge(ctx, safe.left + 44, y, `${visitorIdx + 1}/${TOTAL_VISITORS}`, {
      bg: 'rgba(15,23,42,0.8)',
      color: '#FFD43B',
      border: 'rgba(255,212,59,0.45)',
      fontSize: 15,
      h: 32,
      padX: 12,
    });

    const heartsStr = '❤️'.repeat(hearts) + '🖤'.repeat(3 - hearts);
    drawBadge(ctx, w * 0.5, y, `${heartsStr}  ${score}`, {
      bg: 'rgba(15,23,42,0.8)',
      color: '#FFFFFF',
      border: 'rgba(255,255,255,0.2)',
      fontSize: 15,
      h: 32,
      padX: 14,
    });

    soundRect = drawSoundButton(ctx, safe.right - 26, y, audio.muted);
  }

  function draw(ctx, w, h) {
    const safe = bridge.getSafeRect();
    const v = visitors[visitorIdx] || visitors[0];

    ctx.save();
    juice.applyShake(ctx);

    // Midnight dorm booth background
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0a1020');
    bg.addColorStop(0.5, '#131d36');
    bg.addColorStop(1, '#090d1a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const refBottom = drawRefCard(ctx, w, safe, v);
    drawDormDoorAndVisitor(ctx, w, h, refBottom, allowRect.y - 12, v);

    // 2 Huge Arcade Buttons at bottom
    if (phase !== 'result') {
      const enabled = phase === 'inspect';
      ctx.save();
      ctx.globalAlpha = enabled ? 1 : 0.55;
      drawPillButton(ctx, allowRect, '开门放行', {
        icon: '✅',
        bg: '#22C55E',
        bgBottom: '#15803D',
        text: '#FFFFFF',
        fontSize: 19,
        pressed: pressedBtn === 'allow',
        radius: 22,
      });
      drawPillButton(ctx, blockRect, '拉闸拦截', {
        icon: '🚨',
        bg: '#EF4444',
        bgBottom: '#B91C1C',
        text: '#FFFFFF',
        fontSize: 19,
        pressed: pressedBtn === 'block',
        radius: 22,
      });
      ctx.restore();
    }

    juice.draw(ctx);
    ctx.restore();

    if (redFlash > 0.01) {
      ctx.fillStyle = `rgba(239, 68, 68, ${redFlash * 0.45})`;
      ctx.fillRect(0, 0, w, h);
    }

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
    pressedBtn = '';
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
