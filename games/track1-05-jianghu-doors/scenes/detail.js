import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  roundRectPath,
  hitRect,
  drawSprite,
  drawBadge,
  drawSoundButton,
  createJuice,
  drawResultCard,
} from '../../../shared/canvas-ui.js';

const GATE_PAIRS = [
  {
    left: {
      id: 'fish', icon: '🐟', sprite: 'prop_fish', label: '咸鱼秘籍',
      power: 42, funny: 24, eggy: 'yellow', pose: 'pose', gag: '咸鱼龙卷风!',
      tag: 'fish', color: '#F59E0B',
    },
    right: {
      id: 'disco', icon: '🎧', sprite: 'prop_headphones', label: '电音神功',
      power: 18, funny: 46, eggy: 'blue', pose: 'pose', gag: '江湖蹦大迪!',
      tag: 'disco', color: '#38BDF8',
    },
  },
  {
    left: {
      id: 'sleep', icon: '💤', label: '躺平装睡',
      power: 6, funny: 50, eggy: 'green', pose: 'sleep', gag: '呼噜震退追捕!',
      tag: 'sleep', color: '#22C55E', hunter: 'eileen',
    },
    right: {
      id: 'elephant', icon: '⚡', label: '硬刚疯象',
      power: 50, funny: 18, eggy: 'red', pose: 'angry', gag: '铁头顶飞疯象!',
      tag: 'hunter', color: '#EF4444', hunter: 'elephant',
    },
  },
  {
    left: {
      id: 'ramen', icon: '🍜', label: '神秘大锅',
      power: 28, funny: 38, eggy: 'pink', pose: 'pose', gag: '暴吃变巨蛋!',
      tag: 'food', color: '#FB923C',
    },
    right: {
      id: 'butterfly', icon: '🦋', label: '追蝴蝶去',
      power: 12, funny: 44, eggy: 'green', pose: 'look', gag: '羽化登仙啦!',
      tag: 'butterfly', color: '#A855F7',
    },
  },
  {
    left: {
      id: 'coins', icon: '💰', label: '疯狂捡币',
      power: 34, funny: 28, eggy: 'yellow', pose: 'pose', gag: '金币下暴雨!',
      tag: 'coin', color: '#EAB308',
    },
    right: {
      id: 'dance', icon: '💃', label: '尬舞劝退',
      power: 20, funny: 48, eggy: 'pink', pose: 'walk', gag: '小丑看傻眼!',
      tag: 'disco', color: '#EC4899', hunter: 'clown',
    },
  },
  {
    left: {
      id: 'cultivate', icon: '🔥', label: '闭关成神',
      power: 54, funny: 12, eggy: 'red', pose: 'pose', gag: '御风直冲云霄!',
      tag: 'power', color: '#DC2626',
    },
    right: {
      id: 'undercover', icon: '🎭', label: '卧底惊魂',
      power: 36, funny: 36, eggy: 'black', pose: 'pose', gag: '混成追捕大哥!',
      tag: 'hunter', color: '#6366F1', hunter: 'stella',
    },
  },
  {
    left: {
      id: 'bonk', icon: '🥁', label: '敲晕猫女',
      power: 44, funny: 24, eggy: 'black', pose: 'walk', gag: '一锤送上天!',
      tag: 'power', color: '#F97316', hunter: 'catgirl',
    },
    right: {
      id: 'melon', icon: '🍉', label: '吃瓜看戏',
      power: 8, funny: 52, eggy: 'blue', pose: 'sit', gag: '吃瓜笑到最后!',
      tag: 'sleep', color: '#10B981',
    },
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

export function createDetail(progress, bridge) {
  const audio = progress._audio || (progress._audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_walk'], ['eggies', 'yellow_pose'], ['eggies', 'yellow_std'],
    ['eggies', 'pink_walk'], ['eggies', 'pink_pose'],
    ['eggies', 'blue_pose'], ['eggies', 'blue_sit'],
    ['eggies', 'green_sleep'], ['eggies', 'green_butterfly'],
    ['eggies', 'red_angry'], ['eggies', 'red_cheer'],
    ['eggies', 'black_walk'], ['eggies', 'black_pose'],
    ['props', 'prop_fish'], ['props', 'prop_headphones'],
    ['hunters', 'elephant'], ['hunters', 'clown'], ['hunters', 'eileen'],
    ['hunters', 'stella'], ['hunters', 'catgirl'],
  ]);

  let W = 390;
  let H = 844;
  let t = 0;

  let runPairs = [];
  let gateIdx = 0;
  const TOTAL_GATES = 5;
  const CHOOSE_DURATION = 4.6;
  const ACT_DURATION = 1.5;

  let phase = 'choose'; // 'choose' | 'act' | 'result'
  let phaseTimer = 0;
  let timeLeft = CHOOSE_DURATION;

  let power = 10;
  let funny = 10;
  let displayPower = 10;
  let displayFunny = 10;
  let currentEggy = 'yellow';
  let currentPose = 'walk';
  let pickedSide = ''; // 'left' | 'right'
  let activeChoice = null;
  let tags = {};
  let roadScroll = 0;
  let autoCount = 0;

  // Swipe tracking
  let pointerStart = null;

  // Hitboxes
  let soundRect = null;
  let leftGateRect = null;
  let rightGateRect = null;
  let resultBtnRect = null;

  function buildRun() {
    runPairs = shuffle(GATE_PAIRS).slice(0, TOTAL_GATES).map((pair) => {
      // Randomly swap left/right occasionally for fresh replayability
      return Math.random() < 0.5 ? { left: pair.left, right: pair.right } : { left: pair.right, right: pair.left };
    });
    gateIdx = 0;
    power = 10;
    funny = 10;
    displayPower = 10;
    displayFunny = 10;
    currentEggy = 'yellow';
    currentPose = 'walk';
    pickedSide = '';
    activeChoice = null;
    tags = {};
    autoCount = 0;
    pointerStart = null;
    juice.clear();
    startGate();
  }

  function startGate() {
    phase = 'choose';
    phaseTimer = 0;
    timeLeft = gateIdx === 0 ? CHOOSE_DURATION + 1.5 : CHOOSE_DURATION;
    pickedSide = '';
    activeChoice = null;
    audio.play('pop', 0.45, 0.95 + gateIdx * 0.06);
  }

  function chooseGate(side, isAuto = false) {
    if (phase !== 'choose') return;
    const pair = runPairs[gateIdx];
    const ch = side === 'left' ? pair.left : pair.right;
    pickedSide = side;
    activeChoice = ch;
    phase = 'act';
    phaseTimer = 0;
    if (isAuto) autoCount++;

    power += ch.power;
    funny += ch.funny;
    tags[ch.tag] = (tags[ch.tag] || 0) + 1;
    currentEggy = ch.eggy;
    currentPose = ch.pose;

    // Signature SFX & Particles per choice!
    const fxX = W * 0.5;
    const fxY = H * 0.56;
    if (ch.id === 'fish') {
      audio.play('fish_slap', 0.85, 1.05);
      audio.play('combo', 0.65, 1.15);
      juice.addShake(16);
      juice.burst(fxX, fxY, 26, ['#FFD43B', '#4CC9F0', '#FFFFFF'], 320, 8);
    } else if (ch.id === 'disco' || ch.id === 'dance') {
      audio.play('combo', 0.8, 1.15);
      audio.play('boing', 0.7, 1.25);
      juice.addShake(10);
      juice.burst(fxX, fxY, 28, ['#4CC9F0', '#FF7EB6', '#FFD43B', '#A855F7'], 310, 7);
    } else if (ch.id === 'coins') {
      audio.play('coin', 0.85, 1.1);
      audio.play('coin', 0.7, 1.35);
      juice.burst(fxX, fxY - 40, 32, ['#FFD43B', '#FEF08A', '#F59E0B'], 340, 8);
    } else if (ch.id === 'elephant' || ch.id === 'bonk' || ch.id === 'cultivate') {
      audio.play('crack', 0.8, 1.05);
      audio.play('firework', 0.75, 1.0);
      juice.addShake(20);
      juice.burst(fxX, fxY, 30, ['#EF4444', '#FFD43B', '#F97316', '#FFFFFF'], 360, 9);
    } else if (ch.id === 'sleep' || ch.id === 'melon') {
      audio.play('squish', 0.8, 0.9);
      audio.play('boing', 0.6, 0.95);
      juice.burst(fxX, fxY, 18, ['#8CE99A', '#4CC9F0', '#FFFFFF'], 220, 7);
    } else {
      audio.play('jump', 0.8, 1.15);
      audio.play('combo', 0.68, 1.1);
      juice.addShake(12);
      juice.burst(fxX, fxY, 24, [ch.color, '#FFD43B', '#FFFFFF'], 290, 8);
    }

    juice.ring(fxX, fxY, 130, ch.color);
    juice.floatText(fxX, fxY - 68, ch.gag, '#FFD43B', 28);
    juice.floatText(W * 0.3, H * 0.28, `⚔️+${ch.power}`, '#F97316', 22);
    juice.floatText(W * 0.7, H * 0.28, `🤣+${ch.funny}`, '#38BDF8', 22);
  }

  function computeEnding() {
    if (autoCount >= 4) {
      return {
        title: '佛系逛街蛋',
        badge: '🚶 随缘选门 · 佛系闯江湖',
        subtitle: `⚔️武力 ${power}  ·  🤣搞笑 ${funny}`,
        img: assets.getEggy('blue', 'sit'),
        accent: '#94A3B8',
      };
    }
    if ((tags.fish || 0) >= 1 && power >= funny) {
      return {
        title: '咸鱼武林盟主',
        badge: '🐟 一条咸鱼打遍全江湖',
        subtitle: `⚔️武力 ${power}  ·  🤣搞笑 ${funny}`,
        img: assets.getEggy('yellow', 'pose'),
        accent: '#FFD43B',
      };
    }
    if ((tags.sleep || 0) >= 1 && funny >= power + 25) {
      return {
        title: '摆烂宗师',
        badge: '💤 躺平装睡竟然登顶武林',
        subtitle: `⚔️武力 ${power}  ·  🤣搞笑 ${funny}`,
        img: assets.getEggy('green', 'sleep'),
        accent: '#8CE99A',
      };
    }
    if ((tags.disco || 0) >= 1 && funny >= 135) {
      return {
        title: '电音舞王',
        badge: '🎧 蹦迪尬舞震慑各大门派',
        subtitle: `⚔️武力 ${power}  ·  🤣搞笑 ${funny}`,
        img: assets.getEggy('blue', 'pose'),
        accent: '#4CC9F0',
      };
    }
    if ((tags.hunter || 0) >= 2) {
      return {
        title: '惊魂夜编外大侠',
        badge: '🎭 追捕者见了都要叫大哥',
        subtitle: `⚔️武力 ${power}  ·  🤣搞笑 ${funny}`,
        img: assets.getEggy('black', 'pose'),
        accent: '#A855F7',
      };
    }
    if (power >= 175) {
      return {
        title: '暴走战神蛋',
        badge: '🔥 武力爆表 · 江湖第一猛蛋',
        subtitle: `⚔️武力 ${power}  ·  🤣搞笑 ${funny}`,
        img: assets.getEggy('red', 'angry'),
        accent: '#EF4444',
      };
    }
    if (funny >= 175) {
      return {
        title: '江湖整活之王',
        badge: '🤣 靠抽象统一蛋仔武林',
        subtitle: `⚔️武力 ${power}  ·  🤣搞笑 ${funny}`,
        img: assets.getEggy('pink', 'pose'),
        accent: '#FF7EB6',
      };
    }
    if ((tags.butterfly || 0) >= 1 && funny >= power) {
      return {
        title: '蝴蝶仙蛋',
        badge: '🦋 追着蝴蝶飞升成仙',
        subtitle: `⚔️武力 ${power}  ·  🤣搞笑 ${funny}`,
        img: assets.getEggy('green', 'look'),
        accent: '#C084FC',
      };
    }
    if ((tags.coin || 0) >= 1 || (tags.food || 0) >= 1) {
      return {
        title: '发财干饭大侠',
        badge: '💰 炫完拉面顺手赚大钱',
        subtitle: `⚔️武力 ${power}  ·  🤣搞笑 ${funny}`,
        img: assets.getEggy('yellow', 'std'),
        accent: '#F59E0B',
      };
    }
    if ((tags.hunter || 0) >= 1) {
      return {
        title: '惊魂夜编外大侠',
        badge: '⚡ 跨界闯荡惊魂江湖',
        subtitle: `⚔️武力 ${power}  ·  🤣搞笑 ${funny}`,
        img: assets.getEggy('red', 'pose'),
        accent: '#F97316',
      };
    }
    return {
      title: '暗影神秘客',
      badge: '⚔️ 文武搞笑双修奇才',
      subtitle: `⚔️武力 ${power}  ·  🤣搞笑 ${funny}`,
      img: assets.getEggy('black', 'pose'),
      accent: '#38BDF8',
    };
  }

  function layout(w, h) {
    W = w;
    H = h;
    const safe = bridge.getSafeRect();
    const gap = 14;
    const gw = Math.max(140, Math.min(176, Math.floor((safe.width - gap) / 2)));
    const gh = Math.max(185, Math.min(240, Math.floor(h * 0.285)));
    const totalW = gw * 2 + gap;
    const sx = (w - totalW) / 2;
    const gy = safe.top + Math.max(132, h * 0.175);

    leftGateRect = { x: sx, y: gy, w: gw, h: gh };
    rightGateRect = { x: sx + gw + gap, y: gy, w: gw, h: gh };
  }

  function update(dt) {
    t += dt;
    juice.update(dt);
    roadScroll += dt * (phase === 'act' ? 320 : 120);

    // Smooth meter fill animation
    displayPower += (power - displayPower) * Math.min(1, dt * 8);
    displayFunny += (funny - displayFunny) * Math.min(1, dt * 8);

    if (phase === 'choose') {
      phaseTimer += dt;
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        chooseGate(Math.random() < 0.5 ? 'left' : 'right', true);
      }
    } else if (phase === 'act') {
      phaseTimer += dt;
      if (phaseTimer >= ACT_DURATION) {
        if (gateIdx >= TOTAL_GATES - 1) {
          phase = 'result';
          phaseTimer = 0;
          audio.play('win', 0.85);
          audio.play('firework', 0.78);
          juice.burst(W * 0.5, H * 0.30, 40, ['#FFD43B', '#FF7EB6', '#4CC9F0', '#8CE99A'], 360, 8);
        } else {
          gateIdx++;
          startGate();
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
        pointerStart = { x: pt.x, y: pt.y };
        // Direct tap on left/right gate triggers immediately!
        if (hitRect(pt, leftGateRect)) {
          pointerStart = null;
          chooseGate('left');
          return;
        }
        if (hitRect(pt, rightGateRect)) {
          pointerStart = null;
          chooseGate('right');
          return;
        }
      }
    } else if (type === 'pointermove') {
      // Swipe left or right anywhere on screen!
      if (phase === 'choose' && pointerStart) {
        const dx = pt.x - pointerStart.x;
        if (Math.abs(dx) >= 34) {
          pointerStart = null;
          chooseGate(dx < 0 ? 'left' : 'right');
        }
      }
    } else if (type === 'pointerup') {
      // Tapping left half or right half of the road also chooses cleanly!
      if (phase === 'choose' && pointerStart) {
        const safe = bridge.getSafeRect();
        if (pt.y > safe.top + 90) {
          chooseGate(pt.x < W * 0.5 ? 'left' : 'right');
        }
        pointerStart = null;
      }
    } else if (type === 'pointercancel') {
      pointerStart = null;
    }
  }

  function drawJianghuBackdrop(ctx, w, h) {
    // Ancient golden ink sunset sky
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    sky.addColorStop(0, '#1e120d');
    sky.addColorStop(0.45, '#592919');
    sky.addColorStop(0.85, '#c26b2a');
    sky.addColorStop(1, '#e6b15c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Giant golden ink sun disc
    ctx.save();
    const sunGrad = ctx.createRadialGradient(w * 0.5, h * 0.30, 12, w * 0.5, h * 0.30, 115);
    sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
    sunGrad.addColorStop(0.55, 'rgba(251, 146, 60, 0.35)');
    sunGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.30, 115, 0, Math.PI * 2);
    ctx.fill();

    // Layered ink-wash misty mountains
    const drawMountain = (baseY, amp, freq, phaseShift, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 24) {
        const y = baseY - Math.abs(Math.sin(x * freq + phaseShift)) * amp - Math.cos(x * freq * 0.5) * (amp * 0.4);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    };
    drawMountain(h * 0.52, 65, 0.011, 0.4, '#3d221c');
    drawMountain(h * 0.58, 48, 0.015, 2.2, '#241614');

    // Perspective ancient stone Jianghu road
    const roadTopY = h * 0.53;
    const roadGrad = ctx.createLinearGradient(0, roadTopY, 0, h);
    roadGrad.addColorStop(0, '#332419');
    roadGrad.addColorStop(1, '#1a120c');
    ctx.fillStyle = roadGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.20, roadTopY);
    ctx.lineTo(w * 0.80, roadTopY);
    ctx.lineTo(w * 1.18, h);
    ctx.lineTo(-w * 0.18, h);
    ctx.closePath();
    ctx.fill();

    // Glowing gold lane edges & scrolling stone flag lines
    ctx.strokeStyle = 'rgba(255, 212, 59, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.20, roadTopY);
    ctx.lineTo(-w * 0.14, h);
    ctx.moveTo(w * 0.80, roadTopY);
    ctx.lineTo(w * 1.14, h);
    ctx.stroke();

    // Scrolling stone slabs
    ctx.strokeStyle = 'rgba(255, 232, 163, 0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const frac = ((i / 7) + (roadScroll % 100) / 700) % 1;
      const y = roadTopY + (h - roadTopY) * (frac * frac);
      const spread = 0.30 + frac * 0.35;
      ctx.beginPath();
      ctx.moveTo(w * (0.5 - spread), y);
      ctx.lineTo(w * (0.5 + spread), y);
      ctx.stroke();
    }

    // Center divider dashed line
    ctx.strokeStyle = 'rgba(255, 212, 59, 0.22)';
    ctx.setLineDash([12, 14]);
    ctx.beginPath();
    ctx.moveTo(w * 0.5, roadTopY);
    ctx.lineTo(w * 0.5, h);
    ctx.stroke();
    ctx.setLineDash([]);

    // Drifting crimson maple petals & gold specks
    for (let i = 0; i < 14; i++) {
      const px = ((i * 83 + t * 28 + Math.sin(t + i) * 20) % (w + 30)) - 15;
      const py = ((i * 71 + t * 44) % (h * 0.72));
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(t * 2 + i);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,212,59,0.55)' : 'rgba(239,68,68,0.55)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawWoodenGate(ctx, rect, choice, side) {
    const isChosen = phase === 'act' && pickedSide === side;
    const isFaded = phase === 'act' && pickedSide !== side;
    const p = phase === 'act' ? Math.min(1, phaseTimer / ACT_DURATION) : 0;
    const pulse = phase === 'choose' ? Math.sin(t * 6 + (side === 'left' ? 0 : Math.PI)) * 3 : 0;

    ctx.save();
    if (isFaded) ctx.globalAlpha = Math.max(0.1, 1 - p * 2.4);
    const scale = isChosen ? 1 + Math.min(0.25, p * 0.45) : 1;
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2 + pulse;

    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);

    // Ornate upturned temple roof eaves
    ctx.fillStyle = '#7F1D1D';
    ctx.beginPath();
    ctx.moveTo(rect.x - 14, rect.y + 18);
    ctx.quadraticCurveTo(cx, rect.y - 24, rect.x + rect.w + 14, rect.y + 18);
    ctx.lineTo(rect.x + rect.w + 4, rect.y + 32);
    ctx.lineTo(rect.x - 4, rect.y + 32);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Vermilion wooden pillars
    ctx.fillStyle = '#991B1B';
    ctx.fillRect(rect.x + 6, rect.y + 28, 16, rect.h - 28);
    ctx.fillRect(rect.x + rect.w - 22, rect.y + 28, 16, rect.h - 28);

    // Glowing inner portal door surface
    const portalGrad = ctx.createLinearGradient(rect.x, rect.y + 30, rect.x, rect.y + rect.h);
    portalGrad.addColorStop(0, `${choice.color}cc`);
    portalGrad.addColorStop(1, '#1c120d');
    ctx.fillStyle = portalGrad;
    roundRectPath(ctx, rect.x + 22, rect.y + 32, rect.w - 44, rect.h - 36, 12);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Swaying red lanterns on corners
    const sway = Math.sin(t * 4 + (side === 'left' ? 0 : 1.5)) * 3;
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.ellipse(rect.x + 2 + sway, rect.y + 42, 7, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(rect.x + rect.w - 2 + sway, rect.y + 42, 7, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Huge crisp visual icon / prop sprite inside gate
    const iconY = rect.y + rect.h * 0.48;
    if (choice.sprite) {
      const ok = drawSprite(ctx, assets.getProp(choice.sprite), cx, iconY, rect.w * 0.62, rect.h * 0.44, {
        rot: Math.sin(t * 4) * 0.14,
      });
      if (!ok) {
        ctx.font = '900 46px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(choice.icon, cx, iconY);
      }
    } else {
      ctx.font = '900 48px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(choice.icon, cx, iconY);
    }

    // Top golden plaque with ultra-short 4-char label
    ctx.fillStyle = '#1E110A';
    roundRectPath(ctx, rect.x + 12, rect.y + rect.h - 46, rect.w - 24, 38, 12);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#FEF08A';
    ctx.font = '900 18px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(choice.label, cx, rect.y + rect.h - 26);

    // Direction tag above roof
    drawBadge(ctx, cx, rect.y - 6, side === 'left' ? '⬅️ 左门' : '右门 ➡️', {
      bg: 'rgba(28, 18, 13, 0.9)',
      color: '#FFD43B',
      border: '#FFD43B',
      fontSize: 13,
      h: 26,
      padX: 10,
    });
    ctx.restore();
  }

  function drawEggyAndTransformation(ctx, w, h) {
    const safe = bridge.getSafeRect();
    let ex = w * 0.5;
    let ey = safe.bottom - 95;
    let eScaleX = 1;
    let eScaleY = 1;
    let eRot = 0;

    if (phase === 'choose') {
      // Energetic Eggy trotting forward on the road!
      ey += Math.abs(Math.sin(t * 10)) * -14;
      eRot = Math.sin(t * 10) * 0.08;
      eScaleX = 1 + Math.sin(t * 10) * 0.06;
      eScaleY = 1 - Math.sin(t * 10) * 0.06;
    } else if (phase === 'act' && activeChoice) {
      const p = Math.min(1, phaseTimer / ACT_DURATION);
      const dashP = Math.min(1, p / 0.25);
      const gagP = Math.max(0, (p - 0.25) / 0.75);
      const targetX = pickedSide === 'left' ? w * 0.28 : w * 0.72;
      ex = w * 0.5 + (targetX - w * 0.5) * Math.sin(dashP * Math.PI * 0.5) * (1 - gagP) + (w * 0.5 - targetX) * gagP * 0.5;
      ey = (safe.bottom - 95) - dashP * 110;

      // Exaggerated comedy transformation visuals!
      const id = activeChoice.id;
      if (id === 'fish') {
        eScaleX = 1 + gagP * 0.75;
        eScaleY = 1 + gagP * 0.75;
        eRot = gagP * 14;
        // Giant orbiting fish tornado!
        for (let k = 0; k < 3; k++) {
          const ang = t * 12 + (k * Math.PI * 2) / 3;
          drawSprite(ctx, assets.getProp('prop_fish'), ex + Math.cos(ang) * 84, ey + Math.sin(ang) * 44, 86, 86, { rot: ang });
        }
      } else if (id === 'disco' || id === 'dance') {
        // Neon disco beams!
        const cols = ['rgba(56,189,248,0.28)', 'rgba(244,114,182,0.28)', 'rgba(250,204,21,0.28)'];
        for (let i = 0; i < 3; i++) {
          ctx.save();
          ctx.translate(w * (0.2 + i * 0.3), 0);
          ctx.rotate(Math.sin(t * 9 + i) * 0.45);
          ctx.fillStyle = cols[i];
          ctx.beginPath();
          ctx.moveTo(-10, 0);
          ctx.lineTo(10, 0);
          ctx.lineTo(90, h);
          ctx.lineTo(-90, h);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        eScaleX = 1.15 + Math.sin(t * 18) * 0.2;
        eScaleY = 1.15 - Math.sin(t * 18) * 0.2;
        ey -= Math.abs(Math.sin(t * 16)) * 34;
        eRot = Math.sin(t * 16) * 0.28;
      } else if (id === 'ramen') {
        // Grows GIANT chubby Q-bouncy!
        const chub = 1 + Math.sin(gagP * Math.PI) * 0.95;
        eScaleX = chub * 1.15;
        eScaleY = chub * 0.92;
      } else if (id === 'sleep' || id === 'melon') {
        eScaleX = 1.25;
        eScaleY = 1.15;
        ctx.save();
        ctx.font = '900 32px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#BAE6FD';
        ctx.fillText(id === 'sleep' ? '💤 Zzz' : '🍉 炫瓜!', ex + 58, ey - 58 - gagP * 40);
        ctx.restore();
      } else if (id === 'butterfly' || id === 'cultivate') {
        // Rockets gracefully upward into golden clouds!
        ey -= gagP * 175;
        eScaleX = 1.2;
        eScaleY = 1.2;
        ctx.save();
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(ex, ey, 65 + Math.sin(t * 16) * 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (id === 'coins') {
        eRot = gagP * 10;
        eScaleX = 1.2;
        eScaleY = 1.2;
        ctx.save();
        ctx.font = '900 28px system-ui, sans-serif';
        for (let c = 0; c < 6; c++) {
          const cx = ex + Math.sin(c * 2.1 + t * 4) * 95;
          const cy = ey - 120 + ((t * 220 + c * 42) % 190);
          ctx.fillText('🪙', cx, cy);
        }
        ctx.restore();
      } else {
        eScaleX = 1.3;
        eScaleY = 1.3;
        ey -= Math.abs(Math.sin(gagP * Math.PI * 3)) * 28;
      }

      // Cameo Hunter reaction during gag!
      if (activeChoice.hunter) {
        let hx = w * 0.80;
        let hy = ey - 24;
        let hRot = 0;
        if (id === 'elephant' || id === 'bonk') {
          hx = w * 0.72 + gagP * w * 0.65;
          hy = ey - 30 - gagP * 260;
          hRot = gagP * 14;
        } else {
          hx = w * 0.78;
          hy = ey - 16 + Math.sin(t * 6) * 8;
          hRot = Math.sin(t * 8) * 0.14;
        }
        drawSprite(ctx, assets.getHunter(activeChoice.hunter), hx, hy, 155, 170, { rot: hRot, shadow: true });
        if (id === 'sleep' || id === 'dance') {
          ctx.save();
          ctx.fillStyle = '#FFD43B';
          ctx.font = '900 32px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('???', hx, hy - 86);
          ctx.restore();
        }
      }
    }

    // Draw our hero Eggy!
    drawSprite(ctx, assets.getEggy(currentEggy, currentPose), ex, ey, 146, 146, {
      scaleX: eScaleX,
      scaleY: eScaleY,
      rot: eRot,
      shadow: true,
    });

    // Headphones accessory when disco active
    if (phase === 'act' && activeChoice?.id === 'disco') {
      drawSprite(ctx, assets.getProp('prop_headphones'), ex, ey - 50, 92, 92, { rot: eRot * 0.5 });
    }
  }

  function drawHudAndMeters(ctx, w) {
    const safe = bridge.getSafeRect();
    const topY = safe.top + 24;

    drawBadge(ctx, safe.left + 46, topY, `第${gateIdx + 1}/${TOTAL_GATES}门`, {
      bg: 'rgba(28,18,13,0.86)',
      color: '#FFD43B',
      border: '#FFD43B',
      fontSize: 15,
      h: 32,
      padX: 12,
    });

    // Countdown badge in top center
    const centerText = phase === 'choose'
      ? `👈 点门 / 左右滑 👉  ${timeLeft.toFixed(1)}s`
      : (activeChoice?.gag || '江湖奇遇!');
    drawBadge(ctx, w * 0.5, topY, centerText, {
      bg: 'rgba(28,18,13,0.86)',
      color: phase === 'choose' && timeLeft < 1.5 ? '#FF595E' : '#FEF08A',
      border: 'rgba(255,212,59,0.45)',
      fontSize: 14,
      h: 32,
      padX: 12,
    });

    soundRect = drawSoundButton(ctx, safe.right - 26, topY, audio.muted);

    // Dual Jianghu Meters right below top HUD: ⚔️ 武力值 & 🤣 搞笑值
    const meterY = safe.top + 60;
    const meterW = Math.min(158, (safe.width - 20) / 2);
    const drawMeter = (x, label, val, maxVal, color) => {
      ctx.save();
      ctx.fillStyle = 'rgba(20,12,8,0.82)';
      roundRectPath(ctx, x, meterY, meterW, 28, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const frac = Math.min(1, Math.max(0.08, val / maxVal));
      ctx.fillStyle = color;
      roundRectPath(ctx, x + 3, meterY + 3, (meterW - 6) * frac, 22, 11);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 13px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      const txt = `${label} ${Math.round(val)}`;
      ctx.strokeText(txt, x + meterW / 2, meterY + 14);
      ctx.fillText(txt, x + meterW / 2, meterY + 14);
      ctx.restore();
    };

    drawMeter(w / 2 - meterW - 6, '⚔️武力', displayPower, 220, '#F97316');
    drawMeter(w / 2 + 6, '🤣搞笑', displayFunny, 220, '#38BDF8');
  }

  function draw(ctx, w, h) {
    const pair = runPairs[gateIdx] || GATE_PAIRS[0];

    ctx.save();
    juice.applyShake(ctx);
    drawJianghuBackdrop(ctx, w, h);

    if (phase !== 'result') {
      drawWoodenGate(ctx, leftGateRect, pair.left, 'left');
      drawWoodenGate(ctx, rightGateRect, pair.right, 'right');
      drawEggyAndTransformation(ctx, w, h);
    }

    juice.draw(ctx);
    ctx.restore();

    drawHudAndMeters(ctx, w);

    if (phase === 'result') {
      const end = computeEnding();
      const res = drawResultCard(ctx, w, h, {
        title: end.title,
        scoreText: `${power + funny} 江湖值`,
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
    pointerStart = null;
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
