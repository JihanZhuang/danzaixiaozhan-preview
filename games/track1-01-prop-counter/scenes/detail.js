import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, HUNTERS, EGGY_INFO } from '../../../shared/assets.js';
import {
  roundRectPath,
  hitRect,
  drawSprite,
  drawBadge,
  drawSoundButton,
  createJuice,
  drawResultCard,
} from '../../../shared/canvas-ui.js';

const STAGE_POOL = [
  {
    hunterId: 'clown',
    eggyId: 'yellow',
    bgTint: '#2b1038',
    hintIcon: '🐟',
    choices: [
      { id: 'fish', icon: '🐟', sprite: 'prop_fish', label: '咸鱼', outcome: 'crit', style: 'fish', gag: '咸鱼暴击!' },
      { id: 'headphones', icon: '🎧', sprite: 'prop_headphones', label: '耳机', outcome: 'vibe', style: 'vibe', gag: '电音摸鱼!' },
      { id: 'box', icon: '📦', label: '纸箱', outcome: 'fail', style: 'box', gag: '纸箱被锯飞!' },
    ],
  },
  {
    hunterId: 'catgirl',
    eggyId: 'pink',
    bgTint: '#2e1026',
    hintIcon: '🎈',
    choices: [
      { id: 'balloon', icon: '🎈', label: '气球', outcome: 'crit', style: 'balloon', gag: '带猫升天!' },
      { id: 'fish', icon: '🐟', sprite: 'prop_fish', label: '咸鱼', outcome: 'vibe', style: 'fish', gag: '甩鱼投喂!' },
      { id: 'box', icon: '📦', label: '纸箱', outcome: 'fail', style: 'box', gag: '猫最爱钻箱!' },
    ],
  },
  {
    hunterId: 'stella',
    eggyId: 'black',
    bgTint: '#0f1f3a',
    hintIcon: '⚡',
    choices: [
      { id: 'flash', icon: '⚡', label: '闪光', outcome: 'crit', style: 'flash', gag: '闪瞎追捕!' },
      { id: 'headphones', icon: '🎧', sprite: 'prop_headphones', label: '耳机', outcome: 'vibe', style: 'vibe', gag: '带节奏摇!' },
      { id: 'box', icon: '📦', label: '纸箱', outcome: 'fail', style: 'box', gag: '被拎出箱!' },
    ],
  },
  {
    hunterId: 'heather',
    eggyId: 'red',
    bgTint: '#32122b',
    hintIcon: '🎧',
    choices: [
      { id: 'headphones', icon: '🎧', sprite: 'prop_headphones', label: '耳机', outcome: 'crit', style: 'vibe', gag: '蹦迪劝退!' },
      { id: 'roll', icon: '💨', label: '滚走', outcome: 'vibe', style: 'roll', gag: '保龄球撞飞!' },
      { id: 'box', icon: '📦', label: '纸箱', outcome: 'fail', style: 'box', gag: '扎穿纸箱!' },
    ],
  },
  {
    hunterId: 'elephant',
    eggyId: 'yellow',
    bgTint: '#1e1c33',
    hintIcon: '💨',
    choices: [
      { id: 'roll', icon: '💨', label: '滚走', outcome: 'crit', style: 'roll', gag: '蛋仔保龄球!' },
      { id: 'balloon', icon: '🎈', label: '气球', outcome: 'vibe', style: 'balloon', gag: '气球吊大象!' },
      { id: 'box', icon: '📦', label: '纸箱', outcome: 'fail', style: 'box', gag: '一脚踩扁!' },
    ],
  },
  {
    hunterId: 'eileen',
    eggyId: 'red',
    bgTint: '#111c3d',
    hintIcon: '🐟',
    choices: [
      { id: 'fish', icon: '🐟', sprite: 'prop_fish', label: '咸鱼', outcome: 'crit', style: 'fish', gag: '咸鱼大风车!' },
      { id: 'flash', icon: '⚡', label: '闪光', outcome: 'vibe', style: 'flash', gag: '自拍闪光!' },
      { id: 'box', icon: '📦', label: '纸箱', outcome: 'fail', style: 'box', gag: '查水表翻车!' },
    ],
  },
];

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

  // Preload all sprites used in this game
  assets.preload([
    ['eggies', 'yellow_std'], ['eggies', 'yellow_walk'], ['eggies', 'yellow_pose'], ['eggies', 'yellow_sit'], ['eggies', 'yellow_look'],
    ['eggies', 'pink_std'], ['eggies', 'pink_walk'], ['eggies', 'pink_pose'], ['eggies', 'pink_sit'], ['eggies', 'pink_look'],
    ['eggies', 'black_std'], ['eggies', 'black_walk'], ['eggies', 'black_pose'], ['eggies', 'black_sit'],
    ['eggies', 'red_std'], ['eggies', 'red_run1'], ['eggies', 'red_cheer'], ['eggies', 'red_sit'], ['eggies', 'red_angry'],
    ['eggies', 'green_sleep'], ['eggies', 'blue_pose'],
    ['hunters', 'stella'], ['hunters', 'clown'], ['hunters', 'catgirl'],
    ['hunters', 'heather'], ['hunters', 'elephant'], ['hunters', 'eileen'],
    ['props', 'prop_fish'], ['props', 'prop_headphones'],
  ]);

  let W = 390;
  let H = 844;
  let t = 0;

  let stages = [];
  let stageIdx = 0;
  let phase = 'intro'; // 'intro' | 'choose' | 'act' | 'result'
  let phaseTimer = 0;
  let chooseTimeLeft = 4.0;
  const CHOOSE_DURATION = 4.0;
  const INTRO_DURATION = 0.6;
  const ACT_DURATION = 1.8;

  let hearts = 2;
  let score = 0;
  let activeChoice = null;
  let impactPlayed = false;
  let flashAlpha = 0;
  let freezeTimer = 0;
  let pressedBtnIdx = -1;

  // Ending trackers
  let fishWins = 0;
  let vibeWins = 0;
  let failCount = 0;
  let reactionSum = 0;
  let reactionCount = 0;
  let caughtByHunterId = 'clown';

  // UI hitboxes
  let soundRect = null;
  let choiceRects = [];
  let resultBtnRect = null;

  function buildRun() {
    stages = shuffle(STAGE_POOL).slice(0, 4).map((st) => ({
      ...st,
      choices: shuffle(st.choices),
    }));
    stageIdx = 0;
    hearts = 2;
    score = 0;
    fishWins = 0;
    vibeWins = 0;
    failCount = 0;
    reactionSum = 0;
    reactionCount = 0;
    caughtByHunterId = stages[0].hunterId;
    activeChoice = null;
    pressedBtnIdx = -1;
    flashAlpha = 0;
    freezeTimer = 0;
    juice.clear();
    startStage();
  }

  function startStage() {
    phase = 'intro';
    phaseTimer = 0;
    chooseTimeLeft = stageIdx === 0 ? CHOOSE_DURATION + 1.5 : CHOOSE_DURATION;
    activeChoice = null;
    impactPlayed = false;
    pressedBtnIdx = -1;
    audio.play('alarm', 0.55, 1.05);
    juice.addShake(8);
  }

  function triggerChoice(choice) {
    if (phase !== 'choose') return;
    const st = stages[stageIdx];
    const reactSec = Math.max(0.15, CHOOSE_DURATION - chooseTimeLeft);
    activeChoice = choice || { id: 'timeout', icon: '⏰', label: '超时', outcome: 'fail', style: 'timeout', gag: '发呆被抓!' };
    phase = 'act';
    phaseTimer = 0;
    impactPlayed = false;
    pressedBtnIdx = -1;

    if (activeChoice.outcome === 'crit' || activeChoice.outcome === 'vibe') {
      reactionSum += reactSec;
      reactionCount++;
      const speedBonus = Math.round(Math.max(0, chooseTimeLeft) * 45);
      const pts = (activeChoice.outcome === 'crit' ? 300 : 220) + speedBonus;
      score += pts;
      if (activeChoice.id === 'fish') fishWins++;
      if (activeChoice.id === 'headphones' || activeChoice.outcome === 'vibe') vibeWins++;
      audio.play('click', 0.65, 1.15);
    } else {
      failCount++;
      caughtByHunterId = st.hunterId;
      audio.play('click', 0.6, 0.8);
    }
  }

  function computeEnding() {
    const avgReact = reactionCount > 0 ? reactionSum / reactionCount : 4.0;
    if (hearts <= 0) {
      const hInfo = hunterById(caughtByHunterId);
      return {
        title: '变身人偶娃娃',
        badge: `被 ${hInfo.short} 打包带走`,
        subtitle: `得分 ${score} · 下次别钻纸箱啦!`,
        img: assets.getHunter(caughtByHunterId),
        accent: '#FF595E',
      };
    }
    if (fishWins >= 2) {
      return {
        title: '咸鱼大师',
        badge: '🐟 一鱼拍飞惊魂夜',
        subtitle: `通关4关 · 咸鱼暴击 ${fishWins} 次`,
        img: assets.getEggy('yellow', 'pose'),
        accent: '#FFD43B',
      };
    }
    if (vibeWins >= 2) {
      return {
        title: '淡定摸鱼王',
        badge: '🎧 追捕者都看懵了',
        subtitle: `丝滑整活过关 · 松弛感拉满`,
        img: assets.getEggy('green', 'sleep'),
        accent: '#4CC9F0',
      };
    }
    if (hearts === 2 && avgReact <= 1.35) {
      return {
        title: '闪电反杀战神',
        badge: `⚡ 均速 ${avgReact.toFixed(2)}s`,
        subtitle: '手速拉满 · 追捕者连夜辞职!',
        img: assets.getEggy('black', 'pose'),
        accent: '#A855F7',
      };
    }
    if (hearts === 2) {
      return {
        title: '反杀战神',
        badge: '🏆 无伤全关反杀',
        subtitle: '满血速通惊魂夜走廊!',
        img: assets.getEggy('red', 'pose'),
        accent: '#FFD43B',
      };
    }
    if (hearts === 1) {
      return {
        title: '丝血逃生大师',
        badge: '💓 差点变成玩偶',
        subtitle: '惊险翻盘 · 吓出蛋黄汗!',
        img: assets.getEggy('pink', 'look'),
        accent: '#FF7EB6',
      };
    }
    return {
      title: '全员安全逃生',
      badge: '🎉 惊魂夜通关',
      subtitle: '道具用得妙 · 追捕追不到!',
      img: assets.getEggy('yellow', 'std'),
      accent: '#8CE99A',
    };
  }

  function layout(w, h) {
    W = w;
    H = h;
    const safe = bridge.getSafeRect();
    const availW = safe.width;
    const gap = availW >= 340 ? 12 : 8;
    const btnW = Math.max(92, Math.min(118, Math.floor((availW - gap * 2) / 3)));
    const btnH = Math.max(92, Math.min(112, Math.floor(h * 0.135)));
    const totalW = btnW * 3 + gap * 2;
    const startX = (w - totalW) / 2;
    const btnY = safe.bottom - btnH - 14;

    choiceRects = [0, 1, 2].map((i) => ({
      x: startX + i * (btnW + gap),
      y: btnY,
      w: btnW,
      h: btnH,
    }));
  }

  function update(dt) {
    t += dt;
    flashAlpha = Math.max(0, flashAlpha - dt * 2.4);
    juice.update(dt);

    if (freezeTimer > 0) {
      freezeTimer -= dt;
      return;
    }

    if (phase === 'intro') {
      phaseTimer += dt;
      if (phaseTimer >= INTRO_DURATION) {
        phase = 'choose';
        phaseTimer = 0;
        chooseTimeLeft = stageIdx === 0 ? CHOOSE_DURATION + 1.5 : CHOOSE_DURATION;
      }
    } else if (phase === 'choose') {
      phaseTimer += dt;
      chooseTimeLeft -= dt;
      if (chooseTimeLeft <= 0) {
        chooseTimeLeft = 0;
        triggerChoice(null);
      }
    } else if (phase === 'act') {
      phaseTimer += dt;
      const p = Math.min(1, phaseTimer / ACT_DURATION);

      // Fire juicy impact right at p >= 0.34
      if (!impactPlayed && p >= 0.34) {
        impactPlayed = true;
        const style = activeChoice.style;
        const cx = W * 0.62;
        const cy = H * 0.44;
        if (activeChoice.outcome !== 'fail') {
          if (style === 'fish') {
            audio.play('fish_slap', 0.9, 1.0);
            audio.play('combo', 0.65, 1.15);
            freezeTimer = 0.075;
            juice.addShake(20);
            juice.burst(cx, cy, 28, ['#FFD43B', '#4CC9F0', '#FFFFFF', '#FF7EB6'], 360, 8);
            juice.ring(cx, cy, 130, '#FFD43B');
            juice.floatText(cx, cy - 50, activeChoice.gag, '#FFD43B', 30);
          } else if (style === 'vibe') {
            audio.play('combo', 0.85, 1.1);
            audio.play('giggle', 0.68, 1.08);
            juice.addShake(9);
            juice.burst(W * 0.36, cy, 24, ['#4CC9F0', '#FF7EB6', '#FFD43B', '#A855F7'], 280, 7);
            juice.ring(W * 0.36, cy, 140, '#4CC9F0');
            juice.floatText(W * 0.5, cy - 60, activeChoice.gag, '#4CC9F0', 30);
          } else if (style === 'roll') {
            audio.play('slam', 0.85, 1.05);
            audio.play('boing', 0.78, 1.2);
            freezeTimer = 0.065;
            juice.addShake(22);
            juice.burst(cx, cy, 30, ['#FFD43B', '#FF595E', '#FFFFFF'], 380, 8);
            juice.ring(cx, cy, 140, '#FF922B');
            juice.floatText(cx, cy - 55, activeChoice.gag, '#FFD43B', 30);
          } else if (style === 'flash') {
            audio.play('pop', 0.85, 1.45);
            audio.play('combo', 0.75, 1.2);
            flashAlpha = 0.95;
            juice.addShake(14);
            juice.burst(cx, cy, 26, ['#FFFFFF', '#FEF08A', '#38BDF8'], 320, 7);
            juice.floatText(W * 0.5, cy - 50, activeChoice.gag, '#FEF08A', 30);
          } else if (style === 'balloon') {
            audio.play('jump', 0.85, 1.15);
            audio.play('giggle', 0.65, 1.12);
            juice.addShake(8);
            juice.burst(cx, cy - 20, 24, ['#FF7EB6', '#FFD43B', '#4CC9F0', '#8CE99A'], 260, 8);
            juice.floatText(cx, cy - 60, activeChoice.gag, '#FF7EB6', 30);
          }
        } else {
          // Comedy fail!
          hearts = Math.max(0, hearts - 1);
          audio.play('boing', 0.85, 0.78);
          audio.play('fail', 0.75, 1.0);
          freezeTimer = 0.06;
          juice.addShake(22);
          juice.burst(W * 0.34, cy, 24, ['#FF595E', '#FFA94D', '#FFFFFF'], 320, 8);
          juice.ring(W * 0.34, cy, 110, '#FF595E');
          juice.floatText(W * 0.5, cy - 55, activeChoice.gag, '#FF595E', 30);
        }
      }

      if (phaseTimer >= ACT_DURATION) {
        if (hearts <= 0 || stageIdx >= stages.length - 1) {
          phase = 'result';
          phaseTimer = 0;
          if (hearts > 0) {
            audio.play('win', 0.8);
            audio.play('firework', 0.7);
            juice.burst(W * 0.5, H * 0.3, 36, ['#FFD43B', '#FF7EB6', '#4CC9F0', '#8CE99A'], 350, 8);
          } else {
            audio.play('fail', 0.85, 0.9);
          }
        } else {
          stageIdx++;
          startStage();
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
      if (phase === 'choose') {
        for (let i = 0; i < choiceRects.length; i++) {
          if (hitRect(pt, choiceRects[i])) {
            pressedBtnIdx = i;
            triggerChoice(stages[stageIdx].choices[i]);
            return;
          }
        }
      }
    } else if (type === 'pointerup' || type === 'pointercancel') {
      pressedBtnIdx = -1;
    }
  }

  function drawCorridor(ctx, w, h, st) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0a0718');
    grad.addColorStop(0.55, st.bgTint);
    grad.addColorStop(1, '#120a24');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Perspective dark manor corridor arches
    const vpX = w * 0.5;
    const vpY = h * 0.34;
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const k = 0.25 + i * 0.24;
      const aw = w * k * 1.12;
      const ah = h * k * 0.56;
      ctx.strokeStyle = `rgba(168, 85, 247, ${0.09 + i * 0.05})`;
      ctx.lineWidth = 4;
      roundRectPath(ctx, vpX - aw / 2, vpY - ah * 0.52, aw, ah, aw * 0.45);
      ctx.stroke();
    }

    // Perspective floor tiles
    const floorY = h * 0.56;
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
    floorGrad.addColorStop(0, '#1a1130');
    floorGrad.addColorStop(1, '#090612');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorY, w, h - floorY);

    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.5;
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(vpX + i * 18, floorY);
      ctx.lineTo(vpX + i * 115, h);
      ctx.stroke();
    }
    for (let r = 0; r < 5; r++) {
      const y = floorY + (h - floorY) * (r * r) / 22;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Swaying haunted spotlight cone from ceiling
    const sway = Math.sin(t * 2.1) * 38;
    const spotGrad = ctx.createRadialGradient(vpX + sway, h * 0.42, 10, vpX + sway, h * 0.45, w * 0.55);
    spotGrad.addColorStop(0, 'rgba(255, 238, 160, 0.16)');
    spotGrad.addColorStop(1, 'rgba(255, 238, 160, 0)');
    ctx.fillStyle = spotGrad;
    ctx.fillRect(0, 0, w, h);

    // Floating dust motes
    for (let i = 0; i < 14; i++) {
      const mx = ((i * 61.3 + t * 14) % (w + 20)) - 10;
      const my = ((i * 97.1 + Math.sin(t * 1.4 + i) * 26) % (h * 0.68));
      ctx.fillStyle = 'rgba(255, 212, 59, 0.22)';
      ctx.beginPath();
      ctx.arc(mx, my, 1.8 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }

    // Disco floor beams during vibe win!
    if (phase === 'act' && activeChoice?.style === 'vibe' && phaseTimer > ACT_DURATION * 0.32) {
      const colors = ['rgba(76,201,240,0.22)', 'rgba(255,126,182,0.22)', 'rgba(255,212,59,0.22)'];
      for (let i = 0; i < 3; i++) {
        const ang = Math.sin(t * 7 + i * 2.1) * 0.55;
        ctx.save();
        ctx.translate(w * (0.2 + i * 0.3), 0);
        ctx.rotate(ang);
        ctx.fillStyle = colors[i];
        ctx.beginPath();
        ctx.moveTo(-12, 0);
        ctx.lineTo(12, 0);
        ctx.lineTo(95, h * 0.72);
        ctx.lineTo(-95, h * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Urgent crimson vignette when timer < 1.5s
    if (phase === 'choose' && chooseTimeLeft < 1.6) {
      const pulse = 0.25 + 0.25 * Math.sin(t * 18);
      const vg = ctx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, h * 0.65);
      vg.addColorStop(0, 'rgba(239,68,68,0)');
      vg.addColorStop(1, `rgba(239,68,68,${pulse})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  function drawStageCharacters(ctx, w, h, st) {
    const floorY = h * 0.565;
    let eggyX = w * 0.27;
    let eggyY = floorY - 46;
    let eggyRot = 0;
    let eggyScaleX = 1;
    let eggyScaleY = 1;
    let eggyPose = 'look';

    let hunterX = w * 0.74;
    let hunterY = floorY - 68;
    let hunterRot = 0;
    let hunterScaleX = 1;
    let hunterScaleY = 1;
    let hunterAlpha = 1;

    const hInfo = hunterById(st.hunterId);

    if (phase === 'intro') {
      const p = Math.min(1, phaseTimer / INTRO_DURATION);
      const ease = 1 - Math.pow(1 - p, 3);
      eggyX = -60 + (w * 0.27 + 60) * ease;
      eggyY = floorY - 46 - Math.abs(Math.sin(p * Math.PI * 3)) * 18;
      eggyPose = 'walk';
      hunterX = w + 110 - (w * 0.26 + 110) * ease;
      hunterY = floorY - 68 - Math.sin(p * Math.PI) * 26;
      hunterScaleX = 0.8 + 0.2 * ease;
      hunterScaleY = 0.8 + 0.2 * ease;
    } else if (phase === 'choose') {
      // Eggy trembling with sweat drop; Hunter looming closer as timer ticks down
      const urgency = Math.max(0, Math.min(1, 1 - chooseTimeLeft / CHOOSE_DURATION));
      eggyX = w * 0.26 + Math.sin(t * 28) * (2 + urgency * 4);
      eggyY = floorY - 46 + Math.sin(t * 14) * 3;
      eggyScaleX = 1 + Math.sin(t * 12) * 0.04;
      eggyScaleY = 1 - Math.sin(t * 12) * 0.04;
      eggyPose = urgency > 0.65 ? 'sit' : 'look';

      hunterX = w * 0.75 - urgency * (w * 0.14);
      hunterY = floorY - 72 + Math.sin(t * 5) * 8;
      hunterRot = Math.sin(t * 4) * 0.06;
      hunterScaleX = 1 + urgency * 0.16;
      hunterScaleY = 1 + urgency * 0.16;
    } else if (phase === 'act' && activeChoice) {
      const p = Math.min(1, phaseTimer / ACT_DURATION);
      const style = activeChoice.style;
      const hitP = Math.max(0, (p - 0.34) / 0.66);

      if (style === 'fish') {
        eggyPose = p < 0.34 ? 'walk' : 'pose';
        eggyX = w * 0.27 + Math.sin(Math.min(1, p * 3) * Math.PI) * 28;
        if (hitP > 0) {
          hunterX = w * 0.72 + hitP * w * 0.85;
          hunterY = floorY - 72 - Math.sin(hitP * Math.PI) * 190 - hitP * 110;
          hunterRot = hitP * 14;
          hunterScaleX = Math.max(0.25, 1 - hitP * 0.65);
          hunterScaleY = Math.max(0.25, 1 - hitP * 0.65);
        }
      } else if (style === 'vibe') {
        eggyPose = 'pose';
        eggyX = w * 0.30;
        eggyY = floorY - 46 - Math.abs(Math.sin(t * 13)) * 22;
        eggyScaleX = 1 + Math.sin(t * 13) * 0.14;
        eggyScaleY = 1 - Math.sin(t * 13) * 0.12;
        if (hitP > 0) {
          hunterX = w * 0.72 + hitP * w * 0.55;
          hunterY = floorY - 72 + Math.sin(t * 8) * 10;
          hunterRot = Math.sin(t * 10) * 0.22;
          hunterAlpha = Math.max(0.15, 1 - hitP * 0.9);
        }
      } else if (style === 'roll') {
        eggyPose = 'pose';
        const dashP = Math.min(1, p / 0.55);
        eggyX = w * 0.26 + dashP * w * 0.52;
        eggyY = floorY - 46;
        eggyRot = dashP * 18;
        eggyScaleX = 1.15;
        eggyScaleY = 0.88;
        if (hitP > 0) {
          hunterX = w * 0.72 + hitP * w * 0.6;
          hunterY = floorY - 72 - hitP * 320;
          hunterRot = -hitP * 12;
        }
      } else if (style === 'flash') {
        eggyPose = 'pose';
        eggyX = w * 0.28;
        if (hitP > 0) {
          hunterX = w * 0.74 + Math.sin(hitP * 28) * 14 + hitP * w * 0.45;
          hunterY = floorY - 72 + Math.abs(Math.sin(hitP * 12)) * 14;
          hunterRot = 0.35 + Math.sin(hitP * 20) * 0.2;
          hunterAlpha = Math.max(0.15, 1 - hitP * 0.85);
        }
      } else if (style === 'balloon') {
        eggyPose = 'pose';
        eggyX = w * 0.27;
        if (hitP > 0) {
          hunterX = w * 0.72 + Math.sin(hitP * 10) * 24;
          hunterY = floorY - 72 - hitP * (h * 0.78);
          hunterRot = Math.sin(hitP * 12) * 0.28;
        }
      } else {
        // Fail: box or timeout!
        eggyPose = 'sit';
        if (hitP > 0) {
          hunterX = w * 0.62 - Math.sin(Math.min(1, hitP * 2) * Math.PI) * 52;
          eggyX = w * 0.27 - hitP * w * 0.62;
          eggyY = floorY - 46 - Math.sin(hitP * Math.PI) * 160;
          eggyRot = -hitP * 13;
        } else {
          hunterX = w * 0.74 - p * w * 0.28;
        }
      }
    }

    // Hunter menacing aura glow
    ctx.save();
    const aura = ctx.createRadialGradient(hunterX, hunterY, 16, hunterX, hunterY, 130);
    aura.addColorStop(0, `${hInfo.color}48`);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(hunterX, hunterY, 130, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Draw Hunter
    drawSprite(ctx, assets.getHunter(st.hunterId), hunterX, hunterY, 215, 235, {
      rot: hunterRot,
      scaleX: hunterScaleX,
      scaleY: hunterScaleY,
      alpha: hunterAlpha,
      shadow: true,
    });

    // Hunter name tag + danger exclamation
    if (phase === 'choose' || phase === 'intro') {
      drawBadge(ctx, hunterX, hunterY - 115, `⚠️ ${hInfo.short}`, {
        bg: 'rgba(15,23,42,0.82)',
        color: '#FCA5A5',
        border: hInfo.color,
        fontSize: 15,
        h: 30,
      });
    }

    // Draw Eggy (or cardboard box covering Eggy during box fail before flip!)
    const isBoxPreFlip = phase === 'act' && activeChoice?.style === 'box' && phaseTimer < ACT_DURATION * 0.36;
    if (!isBoxPreFlip) {
      drawSprite(ctx, assets.getEggy(st.eggyId, eggyPose), eggyX, eggyY, 138, 138, {
        rot: eggyRot,
        scaleX: eggyScaleX,
        scaleY: eggyScaleY,
        shadow: true,
      });
    } else {
      // Cute shaking cardboard box!
      ctx.save();
      ctx.translate(eggyX + Math.sin(t * 45) * 4, eggyY + 12);
      ctx.fillStyle = '#D97706';
      roundRectPath(ctx, -46, -42, 92, 82, 10);
      ctx.fill();
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-46, -8, 92, 14);
      ctx.fillStyle = '#FEF3C7';
      ctx.font = '900 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('📦', 0, 2);
      ctx.restore();
    }

    // Active prop visual animations during 'act'
    if (phase === 'act' && activeChoice) {
      const p = Math.min(1, phaseTimer / ACT_DURATION);
      const style = activeChoice.style;
      if (style === 'fish') {
        const flyP = Math.min(1, p / 0.36);
        const fx = w * 0.28 + (w * 0.68 - w * 0.28) * flyP + (p > 0.36 ? (p - 0.36) * 260 : 0);
        const fy = floorY - 58 - Math.sin(flyP * Math.PI) * 125 + (p > 0.36 ? (p - 0.36) * 180 : 0);
        drawSprite(ctx, assets.getProp('prop_fish'), fx, fy, 118, 118, { rot: p * 22 });
      } else if (style === 'vibe') {
        drawSprite(ctx, assets.getProp('prop_headphones'), eggyX, eggyY - 46, 96, 96, { rot: Math.sin(t * 14) * 0.2 });
        // Floating music notes & confused ??? above hunter
        ctx.save();
        ctx.font = '900 28px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#4CC9F0';
        ctx.fillText('🎵', eggyX - 48, eggyY - 62 - Math.sin(t * 9) * 14);
        ctx.fillStyle = '#FF7EB6';
        ctx.fillText('🎶', eggyX + 48, eggyY - 72 - Math.cos(t * 9) * 14);
        if (p > 0.34) {
          ctx.fillStyle = '#FFD43B';
          ctx.font = '900 34px system-ui, sans-serif';
          ctx.fillText('???', hunterX, hunterY - 96);
        }
        ctx.restore();
      } else if (style === 'balloon' && p > 0.2) {
        const bColors = ['#FF595E', '#FFD43B', '#4CC9F0', '#FF7EB6'];
        ctx.save();
        for (let i = 0; i < 4; i++) {
          const bx = hunterX + (i - 1.5) * 26;
          const by = hunterY - 108 - (i % 2) * 18;
          ctx.strokeStyle = 'rgba(255,255,255,0.65)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(hunterX, hunterY - 40);
          ctx.lineTo(bx, by + 18);
          ctx.stroke();
          ctx.fillStyle = bColors[i];
          ctx.beginPath();
          ctx.ellipse(bx, by, 18, 22, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (style === 'flash' && p < 0.45) {
        ctx.save();
        ctx.font = '900 42px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('📸', eggyX + 48, eggyY - 12);
        ctx.restore();
      } else if (style === 'box' && p >= 0.36) {
        // Flipped flying cardboard box
        const fp = (p - 0.36) / 0.64;
        ctx.save();
        ctx.translate(w * 0.32 + fp * 90, floorY - 80 - Math.sin(fp * Math.PI) * 150);
        ctx.rotate(fp * 10);
        ctx.fillStyle = '#D97706';
        roundRectPath(ctx, -32, -26, 64, 52, 8);
        ctx.fill();
        ctx.restore();
      }
    }

    // Shock bubble above Eggy during choose phase
    if (phase === 'choose') {
      ctx.save();
      const bx = eggyX + 38;
      const by = eggyY - 76 + Math.sin(t * 10) * 4;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(bx, by, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.font = '900 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', bx, by + 1);
      ctx.restore();
    }
  }

  function drawChoiceCards(ctx, w, h, st) {
    if (phase === 'result') return;
    const isInteractive = phase === 'choose';
    const topY = choiceRects[0].y;

    // Pulsing 4-second countdown bar right above choice buttons
    const barW = Math.min(w - 36, 338);
    const barH = 18;
    const barX = (w - barW) / 2;
    const barY = topY - 46;
    const roundMax = stageIdx === 0 ? CHOOSE_DURATION + 1.5 : CHOOSE_DURATION;
    const ratio = phase === 'intro' ? 1 : (phase === 'choose' ? Math.max(0, Math.min(1, chooseTimeLeft / roundMax)) : 0);

    ctx.save();
    // Prompt pill above timer
    const cueText = phase === 'choose'
      ? `⚡ 快选道具反杀!  ${chooseTimeLeft.toFixed(1)}s`
      : (phase === 'intro' ? '⚠️ 追捕者出没!' : activeChoice?.gag || '');
    const cueColor = phase === 'choose' && chooseTimeLeft < 1.5 ? '#FF595E' : '#FFD43B';
    drawBadge(ctx, w / 2, barY - 22, cueText, {
      bg: 'rgba(15,23,42,0.84)',
      color: cueColor,
      border: cueColor,
      fontSize: 17,
      h: 34,
    });

    // Countdown progress track
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    roundRectPath(ctx, barX, barY, barW, barH, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (ratio > 0.01) {
      const fillColor = ratio > 0.45 ? '#22C55E' : (ratio > 0.25 ? '#FACC15' : '#EF4444');
      ctx.fillStyle = fillColor;
      roundRectPath(ctx, barX + 2, barY + 2, Math.max(12, (barW - 4) * ratio), barH - 4, 7);
      ctx.fill();
    }
    ctx.restore();

    // 3 Glossy Icon Choice Cards (>= 92x92)
    st.choices.forEach((ch, idx) => {
      const rect = choiceRects[idx];
      const isSelected = activeChoice && activeChoice.id === ch.id;
      const isPressed = pressedBtnIdx === idx;
      const dy = isPressed ? 4 : 0;
      const pulse = isInteractive ? Math.sin(t * 7 + idx * 1.4) * 2.5 : 0;

      ctx.save();
      ctx.globalAlpha = isInteractive || isSelected ? 1 : 0.42;

      // 3D base shadow
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      roundRectPath(ctx, rect.x, rect.y + 7 + pulse, rect.w, rect.h, 22);
      ctx.fill();

      // Card surface gradient
      const bgGrad = ctx.createLinearGradient(rect.x, rect.y + dy + pulse, rect.x, rect.y + rect.h + dy + pulse);
      if (isSelected) {
        bgGrad.addColorStop(0, activeChoice.outcome === 'fail' ? '#EF4444' : '#FFD43B');
        bgGrad.addColorStop(1, activeChoice.outcome === 'fail' ? '#B91C1C' : '#F59E0B');
      } else {
        bgGrad.addColorStop(0, '#2E2252');
        bgGrad.addColorStop(1, '#1A1333');
      }
      ctx.fillStyle = bgGrad;
      roundRectPath(ctx, rect.x, rect.y + dy + pulse, rect.w, rect.h, 22);
      ctx.fill();

      // Gloss highlight top
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      roundRectPath(ctx, rect.x + 8, rect.y + dy + pulse + 5, rect.w - 16, rect.h * 0.36, 14);
      ctx.fill();

      // Crisp bright border
      ctx.strokeStyle = isSelected ? '#FFFFFF' : '#FFD43B';
      ctx.lineWidth = isSelected ? 4 : 2.5;
      roundRectPath(ctx, rect.x, rect.y + dy + pulse, rect.w, rect.h, 22);
      ctx.stroke();

      // Prop icon / official sprite
      const cx = rect.x + rect.w / 2;
      const iconY = rect.y + dy + pulse + rect.h * 0.4;
      ctx.fillStyle = '#FFFFFF';
      if (ch.sprite) {
        const drawn = drawSprite(ctx, assets.getProp(ch.sprite), cx, iconY, rect.w * 0.62, rect.h * 0.54);
        if (!drawn) {
          ctx.font = '900 38px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ch.icon, cx, iconY);
        }
      } else {
        ctx.font = '900 40px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ch.icon, cx, iconY);
      }

      // Ultra-short 2-char label
      ctx.fillStyle = isSelected ? '#111827' : '#FFFFFF';
      ctx.font = '900 18px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ch.label, cx, rect.y + dy + pulse + rect.h * 0.8);
      ctx.restore();
    });
  }

  function drawHud(ctx, w, h) {
    const safe = bridge.getSafeRect();
    const y = safe.top + 26;

    // Stage pill on left
    drawBadge(ctx, safe.left + 44, y, `第${stageIdx + 1}/4幕`, {
      bg: 'rgba(15,23,42,0.75)',
      color: '#FFD43B',
      border: 'rgba(255,212,59,0.5)',
      fontSize: 15,
      h: 34,
      padX: 12,
    });

    // Hearts + score center
    const heartsStr = '❤️'.repeat(hearts) + '🖤'.repeat(2 - hearts);
    drawBadge(ctx, w * 0.5, y, `${heartsStr}  ${score}分`, {
      bg: 'rgba(15,23,42,0.75)',
      color: '#FFFFFF',
      border: 'rgba(255,255,255,0.22)',
      fontSize: 15,
      h: 34,
      padX: 14,
    });

    // Top-right Sound Button inside safe area
    soundRect = drawSoundButton(ctx, safe.right - 26, y, audio.muted);
  }

  function draw(ctx, w, h) {
    const st = stages[stageIdx] || STAGE_POOL[0];
    ctx.save();
    juice.applyShake(ctx);
    drawCorridor(ctx, w, h, st);
    drawStageCharacters(ctx, w, h, st);
    juice.draw(ctx);
    ctx.restore();

    // Camera flash whiteout overlay
    if (flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(255,255,255,${flashAlpha})`;
      ctx.fillRect(0, 0, w, h);
    }

    drawChoiceCards(ctx, w, h, st);
    drawHud(ctx, w, h);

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
    pressedBtnIdx = -1;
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
