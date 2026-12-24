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

const REAL_PROFILES = [
  { eggyId: 'green', pose: 'sleep', prop: null, name: '蛋小绿', poseLabel: '睡姿' },
  { eggyId: 'blue', pose: 'std', prop: 'prop_headphones', name: '蛋小蓝', poseLabel: '站姿' },
  { eggyId: 'yellow', pose: 'pose', prop: 'prop_fish', name: '蛋小黄', poseLabel: '欢呼' },
  { eggyId: 'black', pose: 'sit', prop: null, name: '蛋小黑', poseLabel: '坐姿' },
  { eggyId: 'red', pose: 'pose', prop: null, name: '蛋小红', poseLabel: '欢呼' },
  { eggyId: 'pink', pose: 'sit', prop: 'prop_fish', name: '蛋小粉', poseLabel: '坐姿' },
  { eggyId: 'yellow', pose: 'sit', prop: 'prop_headphones', name: '蛋小黄', poseLabel: '坐姿' },
  { eggyId: 'pink', pose: 'pose', prop: null, name: '蛋小粉', poseLabel: '欢呼' },
  { eggyId: 'blue', pose: 'pose', prop: 'prop_fish', name: '蛋小蓝', poseLabel: '欢呼' },
  { eggyId: 'black', pose: 'pose', prop: 'prop_headphones', name: '蛋小黑', poseLabel: '欢呼' },
];

const EARLY_OBVIOUS_TELLS = ['hunter_peek', 'upside_glitch', 'color_glitch'];
const LATE_SUBTLE_TELLS = ['wrong_prop', 'wrong_pose', 'blink_demon', 'creepy_double_shadow'];

const TELL_CALLOUTS = {
  wrong_prop: '拿错道具啦!',
  wrong_pose: '姿势不对劲!',
  blink_demon: '露红眼破绽!',
  creepy_double_shadow: '背后有鬼影!',
  hunter_peek: '背后藏追捕!',
  upside_glitch: '倒立穿帮啦!',
  color_glitch: '颜色不对劲!',
};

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

function pickWrongPose(pose) {
  if (pose === 'sleep') return 'std';
  if (pose === 'sit') return 'pose';
  return 'sit';
}

function pickWrongProp(prop, seed) {
  if (prop === 'prop_fish') return 'prop_headphones';
  if (prop === 'prop_headphones') return 'prop_fish';
  return seed % 2 === 0 ? 'prop_fish' : 'prop_headphones';
}

export function createDetail(progress, bridge) {
  const audio = progress._audio || (progress._audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  const juice = createJuice();

  assets.preload([
    ['eggies', 'green_sleep'], ['eggies', 'green_tpose'], ['eggies', 'green_pose'], ['eggies', 'green_sit'],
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
  const INSPECT_DURATION = 6.2;
  const WALK_DURATION = 0.38;
  const RESOLVE_DURATION = 1.32;

  let phase = 'walkin'; // 'walkin' | 'inspect' | 'resolve' | 'result'
  let phaseTimer = 0;
  let timeLeft = INSPECT_DURATION;

  let hearts = 3;
  let score = 0;
  let correctCount = 0;
  let caughtImpostors = 0;
  let subtleCaught = 0;
  let streak = 0;
  let lastAction = ''; // 'let_ok' | 'block_ok' | 'let_bad' | 'block_bad' | 'timeout'
  let lastRevealText = '';
  let killerHunterId = 'clown';
  let redFlash = 0;
  let pressedBtn = '';

  // Layout rects
  let soundRect = null;
  let allowRect = null;
  let blockRect = null;
  let resultBtnRect = null;

  function buildVisitors() {
    const profiles = shuffle(REAL_PROFILES).slice(0, TOTAL_VISITORS);
    // Visitors 1-3: at least 1 real & 1 obvious fake; Visitors 4-8: 3 subtle fakes + 2 reals (total 4 real + 4 fake, or 5 fake!)
    // Keep exact 4 real + 4 fake: 1 obvious fake in rounds 1-3, and 3 subtle fakes in rounds 4-8 (or 2 obvious + 2/3 subtle)
    const earlyFakeCount = Math.random() < 0.5 ? 1 : 2;
    const lateFakeCount = 4 - earlyFakeCount; // 3 or 2 subtle fakes in rounds 4-8!
    const earlyFlags = shuffle(earlyFakeCount === 1 ? [true, false, false] : [true, true, false]);
    const lateBase = Array.from({ length: 5 }, (_, k) => k < lateFakeCount);
    const lateFlags = shuffle(lateBase);
    const flags = [...earlyFlags, ...lateFlags];

    const earlyTells = shuffle(EARLY_OBVIOUS_TELLS);
    const lateTells = shuffle(LATE_SUBTLE_TELLS);
    const hunters = shuffle(IMPOSTOR_HUNTERS.concat(IMPOSTOR_HUNTERS));

    let earlyFakePtr = 0;
    let lateFakePtr = 0;

    visitors = profiles.map((prof, i) => {
      const isFake = flags[i];
      const hunterId = hunters[i];
      let tell = 'wrong_prop';
      if (isFake) {
        if (i < 3) {
          tell = earlyTells[earlyFakePtr % earlyTells.length];
          earlyFakePtr++;
        } else {
          tell = lateTells[lateFakePtr % lateTells.length];
          lateFakePtr++;
        }
      }

      let showEggyId = prof.eggyId;
      let showPose = prof.pose;
      let showProp = prof.prop;

      if (isFake) {
        if (tell === 'color_glitch') {
          const altIds = ['yellow', 'pink', 'blue', 'black', 'red', 'green'].filter((id) => id !== prof.eggyId);
          showEggyId = altIds[i % altIds.length];
        } else if (tell === 'wrong_pose') {
          showPose = pickWrongPose(prof.pose);
        } else if (tell === 'wrong_prop') {
          showProp = pickWrongProp(prof.prop, i);
        }
      }

      return {
        ref: prof,
        isFake,
        tell,
        hunterId,
        showEggyId,
        showPose,
        showProp,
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
    subtleCaught = 0;
    streak = 0;
    lastAction = '';
    lastRevealText = '';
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
    lastRevealText = '';
    audio.play('pop', 0.45, 0.9 + (visitorIdx % 3) * 0.1);
  }

  function decide(action) {
    if (phase !== 'inspect') return;
    const v = visitors[visitorIdx];
    phase = 'resolve';
    phaseTimer = 0;
    pressedBtn = '';
    const callout = TELL_CALLOUTS[v.tell] || '伪装破绽!';

    if (action === 'allow') {
      if (!v.isFake) {
        lastAction = 'let_ok';
        lastRevealText = '真蛋室友 ✓';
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
        lastRevealText = callout;
        hearts = Math.max(0, hearts - 1);
        streak = 0;
        killerHunterId = v.hunterId;
        redFlash = 0.85;
        audio.play('alarm', 0.9, 1.12);
        audio.play('fail', 0.82, 0.95);
        juice.addShake(24);
        juice.burst(W * 0.5, H * 0.5, 28, ['#EF4444', '#A855F7', '#FFFFFF'], 340, 8);
        juice.floatText(W * 0.5, H * 0.38, `放进内鬼 · ${callout}`, '#FF595E', 26);
      }
    } else if (action === 'block') {
      if (v.isFake) {
        lastAction = 'block_ok';
        lastRevealText = callout;
        correctCount++;
        caughtImpostors++;
        if (visitorIdx >= 3) subtleCaught++;
        streak++;
        const pts = 170 + streak * 30 + Math.round(timeLeft * 15);
        score += pts;
        audio.play('slam', 0.88, 1.0);
        audio.play('combo', 0.74, 1.0 + Math.min(0.35, streak * 0.06));
        juice.addShake(16);
        juice.burst(W * 0.5, H * 0.52, 26, ['#FFD43B', '#38BDF8', '#FF7EB6', '#FFFFFF'], 310, 7);
        juice.ring(W * 0.5, H * 0.52, 125, '#FFD43B');
        juice.floatText(W * 0.5, H * 0.40, `${callout} +${pts}`, '#FFD43B', 26);
      } else {
        lastAction = 'block_bad';
        lastRevealText = '人家是真蛋!';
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
      lastRevealText = v.isFake ? callout : '发呆超时!';
      hearts = Math.max(0, hearts - 1);
      streak = 0;
      if (v.isFake) killerHunterId = v.hunterId;
      audio.play('fail', 0.75, 0.9);
      juice.addShake(14);
      juice.floatText(W * 0.5, H * 0.42, v.isFake ? `超时 · ${callout}` : '发呆超时!', '#FF595E', 26);
    }
  }

  function computeEnding() {
    if (hearts <= 0 || correctCount <= 3) {
      const hInfo = hunterById(killerHunterId);
      return {
        title: '宿舍沦陷',
        badge: `🚨 ${hInfo.short} 混进宿舍开派对`,
        subtitle: `识破 ${correctCount}/${TOTAL_VISITORS} 位 · 留意道具/姿势/红眼/鬼影!`,
        img: assets.getHunter(killerHunterId),
        accent: '#FF595E',
      };
    }
    if (correctCount === TOTAL_VISITORS) {
      return {
        title: '👑 午夜神探门神',
        badge: '🏆 8/8 全对 · 细节破绽零漏网',
        subtitle: `连高阶伪装都瞒不过你 · 揪出 ${caughtImpostors} 只假蛋!`,
        img: assets.getEggy('black', 'pose'),
        accent: '#FFD43B',
      };
    }
    if (correctCount >= 6) {
      return {
        title: '👁️ 火眼金睛宿管',
        badge: `识破 ${correctCount}/${TOTAL_VISITORS} 位 · 破获高阶伪装 ${subtleCaught} 次`,
        subtitle: `抓住 ${caughtImpostors} 个伪装者 · 靠谱门神蛋!`,
        img: assets.getEggy('blue', 'pose'),
        accent: '#4CC9F0',
      };
    }
    return {
      title: '💤 迷糊宿管蛋',
      badge: `识破 ${correctCount}/${TOTAL_VISITORS} 位访客`,
      subtitle: '差点把伪装追捕者当室友放进来!',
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
    const btnH = Math.max(76, Math.min(88, Math.floor(h * 0.104)));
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
    const cardW = Math.min(w - 26, 326);
    const cardH = 88;
    const cx = (w - cardW) / 2;
    const cy = safe.top + 50;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.93)';
    roundRectPath(ctx, cx, cy, cardW, cardH, 18);
    ctx.fill();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.stroke();

    // 1. Reference Eggy Photo Box (right-middle)
    const photoW = 68;
    const propBoxW = 68;
    const propBoxX = cx + cardW - propBoxW - 10;
    const photoX = propBoxX - photoW - 8;

    ctx.fillStyle = '#E0F2FE';
    roundRectPath(ctx, photoX, cy + 9, photoW, cardH - 18, 12);
    ctx.fill();
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 2;
    ctx.stroke();
    drawSprite(ctx, assets.getEggy(v.ref.eggyId, v.ref.pose), photoX + photoW / 2, cy + cardH / 2 + 2, 58, 58);

    // 2. Dedicated Fair Prop Badge Box right next to Reference Eggy Thumbnail!
    const hasProp = !!v.ref.prop;
    ctx.fillStyle = hasProp ? 'rgba(250, 204, 21, 0.18)' : 'rgba(51, 65, 85, 0.55)';
    roundRectPath(ctx, propBoxX, cy + 9, propBoxW, cardH - 18, 12);
    ctx.fill();
    ctx.strokeStyle = hasProp ? '#FFD43B' : 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (hasProp) {
      drawSprite(ctx, assets.getProp(v.ref.prop), propBoxX + propBoxW / 2, cy + 34, 42, 42);
      ctx.fillStyle = '#FEF08A';
      ctx.font = '900 11px "PingFang SC", system-ui, sans-serif';
      ctx.fillText(v.ref.prop === 'prop_fish' ? '🐟持咸鱼' : '🎧戴耳机', propBoxX + propBoxW / 2, cy + cardH - 19);
    } else {
      ctx.fillStyle = '#94A3B8';
      ctx.font = '800 18px system-ui, sans-serif';
      ctx.fillText('∅', propBoxX + propBoxW / 2, cy + 33);
      ctx.font = '800 11px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('无手持物', propBoxX + propBoxW / 2, cy + cardH - 19);
    }

    // 3. Left ID text + Pose & Prop summary
    ctx.textAlign = 'left';
    ctx.fillStyle = '#38BDF8';
    ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
    const stageTag = visitorIdx >= 3 ? '🔍高阶查房' : '📸真蛋参考图';
    ctx.fillText(stageTag, cx + 14, cy + 21);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 20px "PingFang SC", system-ui, sans-serif';
    ctx.fillText(v.ref.name, cx + 14, cy + 46);

    const propSummary = v.ref.prop === 'prop_fish'
      ? '持咸鱼'
      : (v.ref.prop === 'prop_headphones' ? '戴耳机' : '无手持物');
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '700 12px "PingFang SC", system-ui, sans-serif';
    ctx.fillText(`姿态:${v.ref.poseLabel} · ${propSummary}`, cx + 14, cy + 69);

    ctx.restore();
    return cy + cardH;
  }

  function drawCreepyWallShadow(ctx, vx, vy) {
    // Dark purple clawed Hunter silhouette shadow projected on the wall behind Eggy, subtly waving!
    const sway = Math.sin(t * 3.4) * 11;
    const armWave = Math.sin(t * 5.2) * 14;
    const sx = vx + 24 + sway;
    const sy = vy - 18;

    ctx.save();
    // Soft eerie dark-violet shadow aura
    const aura = ctx.createRadialGradient(sx, sy - 10, 12, sx, sy - 10, 96);
    aura.addColorStop(0, 'rgba(88, 28, 135, 0.55)');
    aura.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(sx, sy - 10, 96, 0, Math.PI * 2);
    ctx.fill();

    // Tall horned/hooded Hunter silhouette body on wall
    ctx.fillStyle = 'rgba(18, 7, 36, 0.82)';
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx - 44, sy + 72);
    ctx.quadraticCurveTo(sx - 52, sy - 10, sx - 26, sy - 52);
    // Left horn / ear
    ctx.lineTo(sx - 38, sy - 92);
    ctx.lineTo(sx - 10, sy - 66);
    ctx.quadraticCurveTo(sx, sy - 72, sx + 12, sy - 66);
    // Right horn / ear
    ctx.lineTo(sx + 42, sy - 94);
    ctx.lineTo(sx + 28, sy - 52);
    ctx.quadraticCurveTo(sx + 54, sy - 10, sx + 44, sy + 72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Waving clawed shadow arms extending left & right!
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(18, 7, 36, 0.86)';
    ctx.lineWidth = 11;
    // Right clawed arm
    ctx.beginPath();
    ctx.moveTo(sx + 32, sy - 14);
    ctx.quadraticCurveTo(sx + 72, sy - 34 + armWave, sx + 86, sy - 58 + armWave);
    ctx.stroke();
    // Three sharp shadow claws
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.62)';
    for (let c = -1; c <= 1; c++) {
      ctx.beginPath();
      ctx.moveTo(sx + 84, sy - 56 + armWave);
      ctx.lineTo(sx + 96 + c * 5, sy - 74 + armWave + Math.abs(c) * 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawDormDoorAndVisitor(ctx, w, h, topBound, bottomBound, v) {
    const doorW = Math.min(w - 32, 326);
    const doorH = Math.max(236, bottomBound - topBound - 30);
    const dx = (w - doorW) / 2;
    const dy = topBound + 12;

    ctx.save();
    const frameGrad = ctx.createLinearGradient(dx, dy, dx, dy + doorH);
    frameGrad.addColorStop(0, '#334155');
    frameGrad.addColorStop(1, '#1E293B');
    ctx.fillStyle = frameGrad;
    roundRectPath(ctx, dx, dy, doorW, doorH, 26);
    ctx.fill();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 4;
    ctx.stroke();

    const lampColor = phase === 'resolve'
      ? (lastAction.endsWith('ok') ? '#22C55E' : '#EF4444')
      : (timeLeft < 2.0 ? '#EF4444' : '#FACC15');
    ctx.fillStyle = lampColor;
    ctx.beginPath();
    ctx.arc(w / 2, dy + 16, 7, 0, Math.PI * 2);
    ctx.fill();

    const winPad = 18;
    const wx = dx + winPad;
    const wy = dy + 30;
    const ww = doorW - winPad * 2;
    const wh = doorH - 52;

    ctx.save();
    roundRectPath(ctx, wx, wy, ww, wh, 18);
    ctx.clip();

    // Hallway wall backdrop inside window
    const hallGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
    if (phase === 'resolve' && lastAction === 'let_ok') {
      hallGrad.addColorStop(0, '#FEF08A');
      hallGrad.addColorStop(1, '#F59E0B');
    } else {
      hallGrad.addColorStop(0, '#1E293B');
      hallGrad.addColorStop(0.68, '#172554');
      hallGrad.addColorStop(1, '#0F172A');
    }
    ctx.fillStyle = hallGrad;
    ctx.fillRect(wx, wy, ww, wh);

    // Subtle illuminated wall spotlight so shadows on the back wall are crisp & readable!
    const moon = ctx.createRadialGradient(w / 2, wy + wh * 0.42, 18, w / 2, wy + wh * 0.46, ww * 0.68);
    moon.addColorStop(0, 'rgba(186, 230, 253, 0.28)');
    moon.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = moon;
    ctx.fillRect(wx, wy, ww, wh);

    const walkP = phase === 'walkin' ? Math.min(1, phaseTimer / WALK_DURATION) : 1;
    const easeWalk = 1 - Math.pow(1 - walkP, 3);
    const resP = phase === 'resolve' ? Math.min(1, phaseTimer / RESOLVE_DURATION) : 0;

    let vx = wx + ww * 0.5 - (1 - easeWalk) * ww * 0.7;
    let vy = wy + wh * 0.60 - Math.abs(Math.sin(walkP * Math.PI * 2)) * 14 + Math.sin(t * 4.5) * 4;
    let vScaleX = 1;
    let vScaleY = 1;
    let vRot = 0;
    let vPose = v.showPose;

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

    // Blink demon cycle: 100% normal for 0.65s, flashes crimson slit-eyes + twitching shadow for 0.30s every 0.95s!
    const blinkCycle = phaseTimer % 0.95;
    const demonBlinkActive = v.isFake && v.tell === 'blink_demon' && (
      (phase === 'inspect' && blinkCycle >= 0.65) || phase === 'resolve'
    );

    // --- BACKGROUND TELLS ---
    if (v.isFake && !(phase === 'resolve' && lastAction === 'let_bad')) {
      if (v.tell === 'hunter_peek') {
        const peekOffset = Math.sin(t * 3.8) * 10;
        drawSprite(ctx, assets.getHunter(v.hunterId), vx + 54 + peekOffset, vy - 14, 138, 156, {
          rot: 0.12,
          alpha: 0.94,
        });
      } else if (v.tell === 'creepy_double_shadow') {
        drawCreepyWallShadow(ctx, vx, vy);
      } else if (v.tell === 'upside_glitch') {
        vScaleY = -1;
        vRot = Math.sin(t * 16) * 0.12;
        const jx = Math.sin(t * 40) * 8;
        drawSprite(ctx, assets.getEggy(v.showEggyId, vPose), vx + jx + 12, vy, 154, 154, {
          scaleY: -1,
          alpha: 0.35,
        });
      } else if (v.tell === 'color_glitch') {
        ctx.save();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
        ctx.lineWidth = 4;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.arc(vx, vy, 78 + Math.sin(t * 10) * 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (demonBlinkActive) {
        // Twitching jagged shadow spike beneath Eggy during the 0.30s demon blink!
        ctx.save();
        ctx.fillStyle = 'rgba(127, 29, 29, 0.55)';
        ctx.beginPath();
        ctx.ellipse(vx + Math.sin(t * 65) * 8, vy + 66, 68, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (!v.isFake) {
      // Soft normal round wall/floor shadow behind genuine Eggy
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(vx + 10, vy + 8, 56, 58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw Visitor Eggy (unless Hunter already busted through on let_bad!)
    const showHunterJumpIn = phase === 'resolve' && lastAction === 'let_bad';
    if (!showHunterJumpIn) {
      drawSprite(ctx, assets.getEggy(v.showEggyId, vPose), vx, vy, 156, 156, {
        scaleX: vScaleX,
        scaleY: vScaleY,
        rot: vRot,
        shadow: vScaleY > 0,
      });

      // Draw visitor's held prop (either real prop or impostor's wrong_prop!)
      if (v.showProp) {
        const px = vx + 50;
        const py = vy - 24;
        drawSprite(ctx, assets.getProp(v.showProp), px, py, 74, 74, {
          rot: Math.sin(t * 5) * 0.14,
        });
      }

      // Sinister crimson slit-eyes during blink_demon flash!
      if (demonBlinkActive) {
        ctx.save();
        ctx.fillStyle = '#EF4444';
        ctx.shadowColor = '#EF4444';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.ellipse(vx - 17, vy - 16, 10, 5.5, 0.18, 0, Math.PI * 2);
        ctx.ellipse(vx + 17, vy - 16, 10, 5.5, -0.18, 0, Math.PI * 2);
        ctx.fill();
        // Vertical crimson/gold demon pupils
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.ellipse(vx - 17, vy - 16, 2.2, 5, 0, 0, Math.PI * 2);
        ctx.ellipse(vx + 17, vy - 16, 2.2, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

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
      const jp = Math.min(1, resP * 2.2);
      const hScale = 0.75 + jp * 0.72;
      drawSprite(ctx, assets.getHunter(v.hunterId), w / 2, wy + wh * 0.54, 230, 250, {
        scaleX: hScale,
        scaleY: hScale,
        rot: Math.sin(t * 24) * 0.08,
      });
      if (lastRevealText) {
        drawBadge(ctx, w / 2, wy + 30, `⚠️ 漏看破绽：${lastRevealText}`, {
          bg: 'rgba(127,29,29,0.94)',
          color: '#FEF08A',
          border: '#EF4444',
          fontSize: 15,
          h: 32,
          padX: 12,
        });
      }
    }

    // Security Shutter Slam Animation on block!
    if (phase === 'resolve' && (lastAction === 'block_ok' || lastAction === 'block_bad')) {
      const slamP = Math.min(1, resP / 0.24);
      const shutterH = wh * (0.86 * slamP);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(wx, wy, ww, shutterH);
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
      if (lastAction === 'block_ok' && slamP >= 0.9) {
        drawSprite(ctx, assets.getHunter(v.hunterId), w / 2, wy + shutterH * 0.42, 118, 118, {
          rot: Math.sin(t * 14) * 0.18,
          alpha: 0.92,
        });
        drawBadge(ctx, w / 2, wy + shutterH - 54, `🚨 ${lastRevealText}`, {
          bg: 'rgba(15,23,42,0.94)',
          color: '#FFD43B',
          border: '#FFD43B',
          fontSize: 16,
          h: 34,
          padX: 14,
        });
      }
    }

    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.moveTo(wx + 20, wy);
    ctx.lineTo(wx + 85, wy);
    ctx.lineTo(wx + 25, wy + wh);
    ctx.lineTo(wx - 40, wy + wh);
    ctx.closePath();
    ctx.fill();

    ctx.restore(); // end window clip

    ctx.strokeStyle = phase === 'inspect' && timeLeft < 2 ? '#EF4444' : '#94A3B8';
    ctx.lineWidth = 4;
    roundRectPath(ctx, wx, wy, ww, wh, 18);
    ctx.stroke();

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
    const y = safe.top + 23;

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

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0a1020');
    bg.addColorStop(0.5, '#131d36');
    bg.addColorStop(1, '#090d1a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const refBottom = drawRefCard(ctx, w, safe, v);
    drawDormDoorAndVisitor(ctx, w, h, refBottom, allowRect.y - 10, v);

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
