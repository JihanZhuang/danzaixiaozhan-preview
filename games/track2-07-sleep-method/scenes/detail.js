import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  createEndlessGoal,
  createJuice,
  drawBadge,
  drawCachedBg,
  drawCashOutChip,
  drawPillButton,
  drawResultCard,
  drawSoundButton,
  drawSprite,
  drawZeigarnikBar,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';

const SLEEP_TITLES = [
  '🌱 沾枕微醺蛋',
  '🫧 呼噜吹泡王',
  '🐑 云海牧羊神',
  '🐟 梦游御鱼仙',
  '👑 雷打不动睡神',
  '🌌 盗梦宇宙至尊',
];

const DREAM_REALMS = [
  { name: '第1重·凌晨浅眠屋', top: '#070B22', mid: '#121B42', bot: '#1E1B4B', accent: '#67E8F9' },
  { name: '第2重·云海数羊境', top: '#090D2A', mid: '#1B1952', bot: '#311E5E', accent: '#A78BFA' },
  { name: '第3重·咸鱼星河梦', top: '#051529', mid: '#0F2E52', bot: '#1D3557', accent: '#38BDF8' },
  { name: '第4重·流金太虚梦', top: '#1A0B2E', mid: '#3B1554', bot: '#581C87', accent: '#FACC15' },
  { name: '第5重·九天睡神界', top: '#1C091E', mid: '#4A1238', bot: '#701A45', accent: '#FB7185' },
];

const HAZARD_SPECS = [
  { kind: 'alarm', icon: '⏰', tag: '06:30夺命闹钟', color: '#FF4D6D', rim: '#FECDD3', r: 24 },
  { kind: 'boss_msg', icon: '💬', tag: '老板:在吗改一版', color: '#10B981', rim: '#A7F3D0', r: 25 },
  { kind: 'coffee', icon: '🧋', tag: '超浓冰美式', color: '#D97706', rim: '#FDE68A', r: 23 },
  { kind: 'phone', icon: '📱', tag: '再刷亿条蓝光', color: '#3B82F6', rim: '#BFDBFE', r: 24 },
  { kind: 'mosquito', icon: '🦟', tag: '耳边嗡嗡蚊', color: '#A855F7', rim: '#E9D5FF', r: 21 },
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  assets.preload([
    ['eggies', 'green_sleep'],
    ['eggies', 'green_happy'],
    ['eggies', 'red_std'],
    ['eggies', 'red_angry'],
    ['eggies', 'yellow_pose'],
    ['eggies', 'pink_pose'],
    ['eggies', 'blue_std'],
    ['props', 'prop_fish'],
  ]);

  const juice = createJuice();
  const endlessGoal = createEndlessGoal(progress, 't2_sleep_hold', 450, SLEEP_TITLES, '分');

  let viewW = 390;
  let viewH = 844;
  let t = 0;

  // Layout bounds
  let skyTop = 148;
  let bedTop = 640;
  let heroX = 106;
  let holdPadRect = { x: 54, y: 740, w: 282, h: 54 };
  let soundRect = { x: 0, y: 0, w: 0, h: 0 };
  let cashOutRect = { x: 0, y: 0, w: 0, h: 0 };
  let resultBtns = { btnRect: null, extraRect: null };

  // Gameplay state
  let phase = 'ready'; // 'ready' | 'playing' | 'paused_report' | 'gameover'
  let isHolding = false;
  let activePtrId = null;

  let score = 0;
  let scoreFloat = 0;
  let dreamLayer = 1;
  let pillows = 3; // 3 Moon-Pillows (lives)
  let maxDepthMult = 1;
  let sheepCount = 0;
  let smashedNightmares = 0;
  let grazeCount = 0;

  // Hero vertical dream-flight physics
  let heroY = 580;
  let heroVy = 0;
  let heroTilt = 0;
  let dreamDim = 0; // 0 = bright awake bedroom, 1 = deep starry dreamland
  let holdStreakSec = 0;
  let bubbleRadius = 0;
  let bubbleBankScore = 0;
  let hurtInvuln = 0;
  let wakeShockTimer = 0;

  // Deep-Sleep Fever ("雷打不动·黄金死睡霸体": smashes through alarms & boss messages!)
  let feverGauge = 0; // 0..100
  let godSleepTimer = 0; // >0 = invincible golden bulldozer sleep!
  let holdTickCooldown = 0;
  let snoreChimeStep = 0;

  // Scrolling world entities
  let stars = [];
  let dreamItems = []; // { type: 'star'|'sheep'|'hoop'|'fish_pillow', x, y, vx, r, phase, sheepSkin, passed }
  let hazards = []; // { spec, x, y, baseY, vx, r, waveAmp, waveFreq, phase, grazed, smashed, vxOut, vyOut, rot, vrot }
  let zzzTrail = []; // { x, y, vx, vy, life, maxLife, size, text, color }

  let itemSpawnTimer = 0;
  let hazardSpawnTimer = 0;
  let lowMosquitoTimer = 3.6;
  let wavePatternIdx = 0;
  let bannerText = '';
  let bannerColor = '#FDE047';
  let bannerTimer = 0;

  function initBgStars() {
    stars = [];
    for (let i = 0; i < 28; i++) {
      stars.push({
        x: Math.random() * 420,
        y: 90 + Math.random() * 620,
        r: 1.2 + (i % 3) * 0.9,
        spd: 18 + (i % 4) * 14,
        twinkle: Math.random() * Math.PI * 2,
      });
    }
  }
  initBgStars();

  function computeLayout(w, h) {
    viewW = w;
    viewH = h;
    const safe = bridge.getSafeRect();
    const cx = w * 0.5;

    skyTop = safe.top + 96;
    const padH = 52;
    const padY = safe.bottom - padH - 4;
    const padSymW = bridge.getSymSafeWidth(padY + padH * 0.5, 48);
    const padW = Math.min(286, Math.max(196, padSymW));
    holdPadRect = { x: Math.round(cx - padW * 0.5), y: padY, w: padW, h: padH };

    bedTop = holdPadRect.y - 62;
    if (bedTop - skyTop < 250) {
      bedTop = Math.max(skyTop + 240, h - 122);
    }
    heroX = Math.round(clamp(w * 0.27, safe.left + 54, w * 0.34));
    heroY = clamp(heroY, skyTop + 26, bedTop - 18);

    for (let i = 0; i < dreamItems.length; i++) {
      dreamItems[i].y = clamp(dreamItems[i].y, skyTop + 30, bedTop - 28);
    }
    for (let i = 0; i < hazards.length; i++) {
      hazards[i].baseY = clamp(hazards[i].baseY, skyTop + 28, bedTop - 20);
      hazards[i].y = clamp(hazards[i].y, skyTop + 26, bedTop - 16);
    }
  }

  function getAuroraY(xPos) {
    const span = Math.max(150, bedTop - skyTop - 64);
    const wave = Math.sin(xPos * 0.009 + t * 2.05) * 0.23 + Math.cos(xPos * 0.0045 - t * 1.15) * 0.09;
    return skyTop + 34 + span * clamp(0.40 + wave, 0.14, 0.78);
  }

  function isInAurora() {
    return (isHolding || godSleepTimer > 0) && Math.abs(heroY - getAuroraY(heroX)) <= 36;
  }

  function getDepthSpec() {
    if (godSleepTimer > 0) {
      return { mult: 6, label: '👑 雷打不动·死睡霸体', color: '#FDE047', magnet: 148 };
    }
    if (!isHolding) {
      return { mult: 1, label: '😳 睁眼浅醒翻身', color: '#93C5FD', magnet: 38 };
    }
    if (holdStreakSec >= 5.2) {
      return { mult: 5, label: '🌌 灵魂出窍神睡 ×5', color: '#F472B6', magnet: 122 };
    }
    if (holdStreakSec >= 3.0) {
      return { mult: 3, label: '🫧 呼噜震天深睡 ×3', color: '#FACC15', magnet: 96 };
    }
    if (holdStreakSec >= 1.3) {
      return { mult: 2, label: '🌙 4-7-8呼吸入梦 ×2', color: '#67E8F9', magnet: 74 };
    }
    return { mult: 1, label: '😴 闭眼入睡中 ×1', color: '#A7F3D0', magnet: 54 };
  }

  function showBanner(txt, col = '#FDE047', dur = 1.65) {
    bannerText = txt;
    bannerColor = col;
    bannerTimer = dur;
  }

  function addScore(pts) {
    scoreFloat += pts;
    score = Math.floor(scoreFloat);
    progress.score = Math.max(progress.score || 0, score);
    const res = endlessGoal.updateScore(score);
    if (res.leveledUp) {
      audio.play('win', 0.65, 1.08);
      showBanner(`🏆 晋升【${res.unlockedTitle}】! 下一目标 ${res.nextTarget}分`, '#FDE047', 1.8);
      juice.ring(heroX, heroY, 96, '#FDE047');
    } else if (res.justBrokeBest) {
      audio.play('combo', 0.72, 1.16);
      showBanner('🔥 打破本场最高睡眠纪录！继续睡穿宇宙！', '#FB7185', 1.7);
    }
  }

  function resetGame() {
    phase = 'ready';
    isHolding = false;
    activePtrId = null;
    score = 0;
    scoreFloat = 0;
    dreamLayer = 1;
    pillows = 3;
    maxDepthMult = 1;
    sheepCount = 0;
    smashedNightmares = 0;
    grazeCount = 0;

    heroY = bedTop - 20;
    heroVy = 0;
    heroTilt = 0;
    dreamDim = 0.15;
    holdStreakSec = 0;
    bubbleRadius = 0;
    bubbleBankScore = 0;
    hurtInvuln = 0;
    wakeShockTimer = 0;

    feverGauge = 0;
    godSleepTimer = 0;
    holdTickCooldown = 0;
    snoreChimeStep = 0;

    dreamItems = [];
    hazards = [];
    zzzTrail = [];
    itemSpawnTimer = 0.2;
    hazardSpawnTimer = 1.35;
    lowMosquitoTimer = 3.8;
    wavePatternIdx = 0;
    bannerTimer = 0;
    endlessGoal.reset();
    juice.clear();

    // Seed an inviting upward diagonal arc of Sheep-Eggies & Dream Stars right in front of Eggy!
    const spanH = Math.max(180, bedTop - skyTop - 60);
    for (let i = 0; i < 6; i++) {
      const frac = 0.78 - i * 0.11;
      dreamItems.push({
        type: i === 2 || i === 5 ? 'sheep' : 'star',
        x: heroX + 86 + i * 44,
        y: skyTop + 34 + spanH * clamp(frac, 0.16, 0.85),
        vx: -145,
        r: i === 2 || i === 5 ? 22 : 13,
        phase: i * 0.7,
        sheepSkin: i % 2 === 0 ? 'yellow' : 'pink',
        passed: false,
      });
    }
  }

  function triggerDreamBreakthrough(fromFishPickup = false) {
    dreamLayer++;
    if (pillows < 3) pillows++;
    feverGauge = 0;
    godSleepTimer = Math.max(godSleepTimer, fromFishPickup ? 5.2 : 5.8);

    audio.play('firework', 0.86);
    audio.play('win', 0.78, 1.06);
    juice.hitStop(0.04);
    juice.punch(11, 1, -0.3, 0.025);
    juice.flash('#FDE047', 0.22, 0.10);
    juice.ring(heroX, heroY, 150, '#FDE047');
    juice.burst(heroX, heroY, 28, ['#FDE047', '#67E8F9', '#F472B6', '#FFFFFF'], 330, 7.5);

    const realm = DREAM_REALMS[(dreamLayer - 1) % DREAM_REALMS.length];
    showBanner(
      fromFishPickup
        ? `🐟 抱紧黄金咸鱼枕！雷打不动死睡霸体 · 撞碎一切闹钟！`
        : `✨ 睡穿第 ${dreamLayer - 1} 层！进入【${realm.name}】· 护梦枕+1 & 霸体死睡!`,
      '#FDE047',
      2.2,
    );
    addScore(260 + dreamLayer * 60);
  }

  function spawnDreamRibbon() {
    const topY = skyTop + 34;
    const botY = bedTop - 36;
    const span = Math.max(140, botY - topY);
    const speed = -(152 + Math.min(115, (dreamLayer - 1) * 14));
    const pat = wavePatternIdx++ % 4;
    const startX = viewW + 34;

    if (pat === 0) {
      // High Deep-Dream Arch of Stars + Center Sheep-Eggy + Golden Dream Hoop
      for (let i = 0; i < 5; i++) {
        const arc = Math.sin((i / 4) * Math.PI);
        const y = topY + span * (0.48 - arc * 0.34);
        dreamItems.push({
          type: i === 2 ? 'sheep' : 'star',
          x: startX + i * 40,
          y,
          vx: speed,
          r: i === 2 ? 22 : 13,
          phase: i * 0.6,
          sheepSkin: (wavePatternIdx + i) % 2 === 0 ? 'yellow' : 'pink',
          passed: false,
        });
      }
      dreamItems.push({
        type: 'hoop',
        x: startX + 80,
        y: topY + span * 0.22,
        vx: speed,
        r: 36,
        phase: 0,
        sheepSkin: 'yellow',
        passed: false,
      });
    } else if (pat === 1) {
      // Wave slalom (high -> low -> high) encouraging hold -> release exhale -> hold!
      for (let i = 0; i < 6; i++) {
        const y = topY + span * (0.25 + 0.52 * (0.5 + 0.5 * Math.cos(i * 0.95)));
        dreamItems.push({
          type: i % 3 === 1 ? 'sheep' : 'star',
          x: startX + i * 42,
          y,
          vx: speed,
          r: i % 3 === 1 ? 22 : 13,
          phase: i * 0.8,
          sheepSkin: i % 2 === 0 ? 'pink' : 'blue',
          passed: false,
        });
      }
    } else if (pat === 2) {
      // Ascending staircase to Deep-Dream heaven + chance of Golden Salted-Fish Super Pillow!
      for (let i = 0; i < 5; i++) {
        const y = topY + span * (0.76 - i * 0.14);
        const isFish = i === 4 && Math.random() < 0.55;
        dreamItems.push({
          type: isFish ? 'fish_pillow' : (i === 3 ? 'sheep' : 'star'),
          x: startX + i * 42,
          y,
          vx: speed,
          r: isFish ? 26 : (i === 3 ? 22 : 13),
          phase: i * 0.5,
          sheepSkin: 'yellow',
          passed: false,
        });
      }
    } else {
      // Twin Sheep-Eggy cloud cluster + Dream Hoop at mid-upper altitude
      dreamItems.push({
        type: 'hoop',
        x: startX + 24,
        y: topY + span * 0.36,
        vx: speed,
        r: 36,
        phase: 0.3,
        sheepSkin: 'pink',
        passed: false,
      });
      for (let i = 0; i < 4; i++) {
        dreamItems.push({
          type: i === 1 || i === 3 ? 'sheep' : 'star',
          x: startX + 40 + i * 44,
          y: topY + span * (0.34 + (i % 2) * 0.12),
          vx: speed,
          r: i === 1 || i === 3 ? 22 : 13,
          phase: i,
          sheepSkin: i === 1 ? 'yellow' : 'pink',
          passed: false,
        });
      }
    }
  }

  function spawnHazard(forceLow = false) {
    const topY = skyTop + 34;
    const botY = bedTop - 24;
    const span = Math.max(140, botY - topY);
    const baseSpd = -(178 + Math.min(135, (dreamLayer - 1) * 17) + Math.random() * 26);

    let spec;
    let y;
    if (forceLow) {
      // Low mosquito or vibrating bedside phone skimming near bed level so holding lifts you safely over it!
      spec = Math.random() < 0.6 ? HAZARD_SPECS[4] : HAZARD_SPECS[3];
      y = botY - 8 - Math.random() * 24;
    } else {
      // Pick upper/mid lane leaving huge >= 65% vertical safe corridor!
      spec = HAZARD_SPECS[Math.floor(Math.random() * 4)];
      const band = Math.random();
      if (band < 0.44) {
        // Upper sky alarm / boss message -> release briefly to glide underneath!
        y = topY + span * (0.12 + Math.random() * 0.22);
      } else if (band < 0.80) {
        // Mid-altitude coffee / phone -> either hold above it or dip below it!
        y = topY + span * (0.44 + Math.random() * 0.18);
      } else {
        // Lower-mid hazard -> hold to soar high above it!
        y = topY + span * (0.72 + Math.random() * 0.16);
      }
    }

    hazards.push({
      spec,
      x: viewW + 46,
      y,
      baseY: y,
      vx: baseSpd,
      r: spec.r,
      waveAmp: spec.kind === 'coffee' || spec.kind === 'mosquito' ? 16 : 5,
      waveFreq: spec.kind === 'mosquito' ? 5.2 : 2.6,
      phase: Math.random() * Math.PI * 2,
      grazed: false,
      smashed: false,
      vxOut: 0,
      vyOut: 0,
      rot: 0,
      vrot: 0,
    });
  }

  function bankExhaleBubble() {
    if (holdStreakSec >= 0.85 && bubbleBankScore >= 25) {
      const bonus = Math.round(bubbleBankScore);
      addScore(bonus);
      audio.play('pop', 0.62, 1.16);
      juice.ring(heroX + 18, heroY - 12, 56, '#67E8F9');
      juice.floatText(heroX + 36, heroY - 28, `🫧 呼气落袋 +${bonus}`, '#A5F3FC', 19);
    }
    holdStreakSec = 0;
    bubbleBankScore = 0;
  }

  function handleSleepPress(ptrId) {
    if (phase === 'ready') {
      phase = 'playing';
      showBanner('😴 闭眼深睡升空！吃绵羊蛋 · 松手翻身躲闹钟！', '#67E8F9', 2.0);
    }
    if (phase !== 'playing') return;
    if (!isHolding) {
      isHolding = true;
      activePtrId = ptrId;
      snoreChimeStep = 0;
      audio.play('boing', 0.50, 0.92);
      zzzTrail.push({
        x: heroX - 10,
        y: heroY - 20,
        vx: -38,
        vy: -42,
        life: 0.75,
        maxLife: 0.75,
        size: 16,
        text: '闭眼入睡~',
        color: '#A5F3FC',
      });
    }
  }

  function handleSleepRelease(ptrId) {
    if (!isHolding) return;
    if (ptrId !== null && activePtrId !== null && ptrId !== activePtrId) return;
    isHolding = false;
    activePtrId = null;
    if (phase === 'playing') {
      bankExhaleBubble();
    }
  }

  function update(dt) {
    t += dt;
    if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);
    if (hurtInvuln > 0) hurtInvuln = Math.max(0, hurtInvuln - dt);
    if (wakeShockTimer > 0) wakeShockTimer = Math.max(0, wakeShockTimer - dt);

    // Background parallax stars always drift gently
    const starMult = phase === 'playing' ? (isHolding ? 1.85 : 1.0) : 0.45;
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.x -= s.spd * starMult * dt;
      if (s.x < -10) {
        s.x = viewW + 12;
        s.y = skyTop - 20 + Math.random() * Math.max(240, bedTop - skyTop + 40);
      }
    }

    if (phase === 'paused_report' || phase === 'gameover') {
      juice.update(dt);
      return;
    }

    const simDt = juice.consumeDt(dt);

    if (phase === 'ready') {
      heroY = bedTop - 20 + Math.sin(t * 3.2) * 3;
      dreamDim += (0.18 - dreamDim) * (1 - Math.exp(-6 * dt));
      juice.update(dt);
      return;
    }

    // === PLAYING STATE ===
    if (godSleepTimer > 0) {
      godSleepTimer = Math.max(0, godSleepTimer - simDt);
    }

    // Smooth bedroom <-> deep starry dreamland transition
    const targetDim = (isHolding || godSleepTimer > 0) ? 1.0 : 0.28;
    dreamDim += (targetDim - dreamDim) * (1 - Math.exp(-7.5 * simDt));

    // Silky damped spring-buoyancy vertical flight (zero jerky twitch!)
    if (isHolding) {
      holdStreakSec += simDt;
      const targetUpVy = godSleepTimer > 0 ? -285 : -245;
      heroVy += (targetUpVy - heroVy) * (1 - Math.exp(-8.2 * simDt));
      bubbleRadius = Math.min(36, 12 + holdStreakSec * 4.5 + Math.sin(t * 6.5) * 2.2);
    } else {
      const onBed = heroY >= bedTop - 21;
      const targetDownVy = onBed ? 0 : 228;
      heroVy += (targetDownVy - heroVy) * (1 - Math.exp(-7.4 * simDt));
      bubbleRadius = Math.max(0, bubbleRadius - simDt * 95);
    }

    heroY += heroVy * simDt;
    // Soft ceiling cushion & soft cloud mattress floor (NEITHER hurts the player!)
    const minHeroY = skyTop + 28;
    const maxHeroY = bedTop - 20;
    if (heroY < minHeroY) {
      heroY = minHeroY;
      if (heroVy < 0) heroVy = 0;
    } else if (heroY > maxHeroY) {
      heroY = maxHeroY;
      if (heroVy > 0) heroVy = 0;
    }
    heroTilt += (clamp(heroVy * 0.0011, -0.26, 0.24) - heroTilt) * (1 - Math.exp(-10 * simDt));

    const depth = getDepthSpec();
    if (depth.mult > maxDepthMult) maxDepthMult = depth.mult;

    // Continuous Deep-Sleep score stream, soothing musical snore ticks & Zzz trail
    const surfingAurora = isInAurora();
    if (isHolding || godSleepTimer > 0) {
      const streamBoost = surfingAurora ? 1.45 : 1.0;
      const rate = (26 + dreamLayer * 5) * depth.mult * streamBoost;
      addScore(rate * simDt);
      bubbleBankScore += rate * 0.55 * simDt;
      if (godSleepTimer <= 0) {
        const feverRate = (6.8 + depth.mult * 1.35) * (surfingAurora ? 1.55 : 1.0);
        feverGauge = Math.min(100, feverGauge + feverRate * simDt);
        if (feverGauge >= 100) {
          triggerDreamBreakthrough(false);
        }
      }

      holdTickCooldown -= simDt;
      if (holdTickCooldown <= 0) {
        holdTickCooldown = godSleepTimer > 0 ? 0.24 : (surfingAurora ? 0.32 : 0.42);
        audio.playCombo('pop', Math.min(9, snoreChimeStep++), surfingAurora ? 0.42 : 0.34);
        if (zzzTrail.length < 18) {
          zzzTrail.push({
            x: heroX + 12,
            y: heroY - 18,
            vx: -65 - Math.random() * 25,
            vy: -32 - Math.random() * 22,
            life: 0.72,
            maxLife: 0.72,
            size: 13 + Math.min(9, depth.mult * 1.6),
            text: surfingAurora ? '甜梦流✨' : (depth.mult >= 3 ? 'Zzz✨' : 'Zzz'),
            color: surfingAurora ? '#FDE047' : depth.color,
          });
        }
      }
    }

    // Update Zzz floating notes
    for (let i = zzzTrail.length - 1; i >= 0; i--) {
      const z = zzzTrail[i];
      z.life -= simDt;
      if (z.life <= 0) {
        zzzTrail.splice(i, 1);
        continue;
      }
      z.x += z.vx * simDt;
      z.y += z.vy * simDt;
    }

    // Spawn Dream Collectibles
    itemSpawnTimer -= simDt;
    if (itemSpawnTimer <= 0) {
      itemSpawnTimer = 1.55 - Math.min(0.45, (dreamLayer - 1) * 0.05);
      spawnDreamRibbon();
    }

    // Spawn Midnight Sleep-Killer Hazards
    hazardSpawnTimer -= simDt;
    if (hazardSpawnTimer <= 0) {
      const baseGap = Math.max(0.88, 1.58 - (dreamLayer - 1) * 0.09);
      hazardSpawnTimer = baseGap + Math.random() * 0.35;
      spawnHazard(false);
    }

    // Anti-idle bedside mosquito/phone sweep if player rests awake on the mattress too long
    if (!isHolding && heroY >= maxHeroY - 8) {
      lowMosquitoTimer -= simDt;
      if (lowMosquitoTimer <= 0) {
        lowMosquitoTimer = 2.6;
        spawnHazard(true);
      }
    } else {
      lowMosquitoTimer = Math.min(3.5, lowMosquitoTimer + simDt * 0.5);
    }

    // Update Dream Collectibles & Magnetic Suction
    for (let i = dreamItems.length - 1; i >= 0; i--) {
      const it = dreamItems[i];
      it.x += it.vx * simDt;
      it.phase += simDt * 3.4;

      if (it.x < -60) {
        dreamItems.splice(i, 1);
        continue;
      }

      const dx = heroX - it.x;
      const dy = heroY - it.y;
      const dist = Math.hypot(dx, dy);

      // Magnetic vacuum pull on stars & sheep while eyes are closed!
      if ((isHolding || godSleepTimer > 0) && it.type !== 'hoop' && dist < depth.magnet && dist > 1) {
        const pull = (1 - dist / depth.magnet) * 420 * simDt;
        it.x += (dx / dist) * pull;
        it.y += (dy / dist) * pull;
      }

      const hitDist = it.type === 'hoop' ? it.r + 22 : it.r + 28;
      if (dist <= hitDist && !it.passed) {
        if (it.type === 'star') {
          const pts = 25 * depth.mult;
          addScore(pts);
          feverGauge = Math.min(100, feverGauge + 3.2);
          audio.play('coin', 0.42, 1.15 + Math.min(0.4, depth.mult * 0.06), 36);
          juice.burst(it.x, it.y, 6, ['#FDE047', '#FFFFFF'], 150, 4.5);
          dreamItems.splice(i, 1);
        } else if (it.type === 'sheep') {
          sheepCount++;
          const pts = 95 * depth.mult;
          addScore(pts);
          feverGauge = Math.min(100, feverGauge + 13.5);
          audio.playCombo('boing', sheepCount % 8, 0.68);
          juice.ring(it.x, it.y, 58, '#FDE047');
          juice.burst(it.x, it.y, 12, ['#FFFFFF', '#FDE047', '#F472B6'], 210, 5.5);
          juice.floatText(it.x, it.y - 18, `🐑 数羊#${sheepCount} +${pts}`, '#FEF08A', 20);
          if (feverGauge >= 100 && godSleepTimer <= 0) {
            triggerDreamBreakthrough(false);
          }
          dreamItems.splice(i, 1);
        } else if (it.type === 'hoop') {
          it.passed = true;
          const asleepBonus = isHolding || godSleepTimer > 0;
          const pts = (asleepBonus ? 180 : 70) * depth.mult;
          addScore(pts);
          feverGauge = Math.min(100, feverGauge + (asleepBonus ? 16 : 6));
          audio.play('combo', 0.72, asleepBonus ? 1.18 : 1.0);
          juice.ring(it.x, it.y, 76, '#67E8F9');
          juice.floatText(it.x, it.y - 24, asleepBonus ? `🌙 深睡穿环 +${pts}!` : `穿环 +${pts}`, '#67E8F9', 21);
          if (feverGauge >= 100 && godSleepTimer <= 0) {
            triggerDreamBreakthrough(false);
          }
        } else if (it.type === 'fish_pillow') {
          audio.play('fish_slap', 0.85, 1.08);
          triggerDreamBreakthrough(true);
          dreamItems.splice(i, 1);
        }
      }
    }

    // Update Midnight Sleep-Killer Hazards
    for (let i = hazards.length - 1; i >= 0; i--) {
      const hz = hazards[i];
      if (hz.smashed) {
        hz.x += hz.vxOut * simDt;
        hz.y += hz.vyOut * simDt;
        hz.vyOut += 540 * simDt;
        hz.rot += hz.vrot * simDt;
        if (hz.x > viewW + 120 || hz.y < -120 || hz.y > viewH + 120) {
          hazards.splice(i, 1);
        }
        continue;
      }

      hz.x += hz.vx * simDt;
      hz.phase += simDt * hz.waveFreq;
      hz.y = clamp(hz.baseY + Math.sin(hz.phase) * hz.waveAmp, skyTop + 26, bedTop - 16);

      if (hz.x < -70) {
        hazards.splice(i, 1);
        continue;
      }

      const dx = hz.x - heroX;
      const dy = hz.y - heroY;
      const dist = Math.hypot(dx, dy);
      const hitR = hz.r + (godSleepTimer > 0 ? 36 : 21);

      if (dist <= hitR) {
        if (godSleepTimer > 0) {
          // INVINCIBLE GOLDEN DEAD-SLEEP BULLDOZER: smash alarms & boss messages into orbit!
          hz.smashed = true;
          hz.vxOut = 420 + Math.random() * 160;
          hz.vyOut = -320 - Math.random() * 180;
          hz.vrot = (Math.random() < 0.5 ? -1 : 1) * 14;
          smashedNightmares++;
          const pts = 280 + dreamLayer * 30;
          addScore(pts);
          audio.play('fish_slap', 0.85, 1.05 + (smashedNightmares % 4) * 0.06);
          audio.play('slam', 0.68, 1.12);
          juice.hitStop(0.032);
          juice.punch(9, 1, -0.3, 0.02);
          juice.slash(hz.x, hz.y, -0.35, 86, '#FDE047', 7);
          juice.burst(hz.x, hz.y, 18, ['#FDE047', '#FB7185', '#FFFFFF'], 300, 6.5);
          juice.floatText(hz.x, hz.y - 20, `💥 梦中撞碎${hz.spec.icon} +${pts}!`, '#FDE047', 21);
          continue;
        }

        if (hurtInvuln <= 0) {
          // Woken up! Pop snot bubble & consume 1 Moon-Pillow
          pillows--;
          hurtInvuln = 1.45;
          wakeShockTimer = 0.55;
          holdStreakSec = 0;
          bubbleBankScore = 0;
          bubbleRadius = 0;
          audio.play('crack', 0.82, 1.05);
          audio.play('alarm', 0.65, 1.08);
          juice.hitStop(0.045);
          juice.punch(12, -1, 0.4, 0.024);
          juice.flash('#FB7185', 0.24, 0.09);
          juice.burst(heroX + 12, heroY - 10, 20, ['#BAE6FD', '#FB7185', '#FFFFFF'], 260, 6);
          juice.floatText(heroX + 26, heroY - 28, `💥 被${hz.spec.tag}吵醒!`, '#FDA4AF', 21);
          hazards.splice(i, 1);

          if (pillows <= 0) {
            isHolding = false;
            activePtrId = null;
            phase = 'gameover';
            audio.play('fail', 0.72);
            return;
          }
          continue;
        }
      } else if (
        !hz.grazed
        && isHolding
        && hurtInvuln <= 0
        && hz.x < heroX - 6
        && dist <= hitR + 30
      ) {
        // Near-miss graze while keeping eyes shut!
        hz.grazed = true;
        grazeCount++;
        const pts = 140 * depth.mult;
        addScore(pts);
        feverGauge = Math.min(100, feverGauge + 10);
        audio.play('combo', 0.64, 1.24);
        juice.ring(heroX, heroY, 54, '#FDE047');
        juice.floatText(heroX + 28, heroY - 30, `😎 擦边装睡不醒 +${pts}!`, '#FDE047', 19);
      }
    }

    juice.update(dt);
  }

  function drawCloudBed(ctx, w) {
    const bedY = bedTop;
    const bedH = holdPadRect.y - 8 - bedY;
    ctx.save();
    // Soft mattress base
    ctx.fillStyle = '#312E81';
    roundRectPath(ctx, 14, bedY + 6, w - 28, Math.max(26, bedH), 18);
    ctx.fill();
    ctx.fillStyle = '#6366F1';
    roundRectPath(ctx, 14, bedY, w - 28, Math.max(22, bedH - 5), 18);
    ctx.fill();
    // Fluffy pillow on the left under Eggy's sleeping spot
    ctx.fillStyle = '#F8FAFC';
    roundRectPath(ctx, heroX - 46, bedY - 8, 92, 24, 12);
    ctx.fill();
    ctx.strokeStyle = '#C7D2FE';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Rolling quilted wave puffs along mattress top
    ctx.fillStyle = 'rgba(224, 231, 255, 0.24)';
    const scrollOff = (t * 95) % 56;
    for (let x = -scrollOff; x < w - 20; x += 56) {
      ctx.beginPath();
      ctx.arc(24 + x, bedY + 14, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDreamItem(ctx, it) {
    const bob = Math.sin(it.phase) * 4;
    const ix = it.x;
    const iy = it.y + bob;
    ctx.save();
    if (it.type === 'star') {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
      ctx.beginPath();
      ctx.arc(ix, iy, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.font = '800 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⭐', ix, iy + 1);
    } else if (it.type === 'sheep') {
      // Fluffy cloud wool puffs + cute Eggy sprite = Counting-Sheep Eggy!
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      for (let a = 0; a < 6; a++) {
        const ang = (a / 6) * Math.PI * 2 + t * 1.5;
        ctx.beginPath();
        ctx.arc(ix + Math.cos(ang) * 14, iy + Math.sin(ang) * 12, 10, 0, Math.PI * 2);
        ctx.fill();
      }
      const slug = it.sheepSkin === 'pink' ? 'pink' : (it.sheepSkin === 'blue' ? 'blue' : 'yellow');
      const pose = slug === 'blue' ? 'std' : 'pose';
      drawSprite(ctx, assets.getEggy(slug, pose), ix, iy + 2, 36, 36);
      ctx.fillStyle = '#FEF08A';
      ctx.font = '900 10.5px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('绵羊蛋', ix, iy - 23);
    } else if (it.type === 'hoop') {
      ctx.strokeStyle = it.passed ? '#86EFAC' : '#FACC15';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.ellipse(ix, iy, 15, it.r, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(ix, iy, 19, it.r + 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (it.type === 'fish_pillow') {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.30)';
      ctx.beginPath();
      ctx.arc(ix, iy, 31 + Math.sin(t * 8) * 3, 0, Math.PI * 2);
      ctx.fill();
      drawSprite(ctx, assets.getProp('prop_fish'), ix, iy, 54, 54, { rot: Math.sin(t * 4) * 0.25 });
      drawBadge(ctx, ix, iy - 30, '霸体死睡枕!', {
        bg: 'rgba(180, 83, 9, 0.92)',
        color: '#FFFBEB',
        border: '#FDE047',
        fontSize: 10.5,
        padX: 7,
        h: 19,
      });
    }
    ctx.restore();
  }

  function drawHazard(ctx, hz) {
    ctx.save();
    ctx.translate(hz.x, hz.y);
    if (hz.smashed) {
      ctx.rotate(hz.rot);
    } else {
      const shake = Math.sin(t * 28 + hz.phase) * 0.08;
      ctx.rotate(shake);
    }

    // Danger pulsing ring
    ctx.fillStyle = 'rgba(244, 63, 94, 0.20)';
    ctx.beginPath();
    ctx.arc(0, 0, hz.r + 7 + Math.sin(t * 9) * 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hz.spec.color;
    ctx.beginPath();
    ctx.arc(0, 0, hz.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hz.spec.rim;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.font = '700 23px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hz.spec.icon, 0, 1);

    if (!hz.smashed) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      roundRectPath(ctx, -46, -hz.r - 21, 92, 17, 8.5);
      ctx.fill();
      ctx.strokeStyle = hz.spec.rim;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#FFFBEB';
      ctx.font = '800 10px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.fillText(hz.spec.tag, 0, -hz.r - 12.5, 86);
    }
    ctx.restore();
  }

  function drawHeroEggy(ctx) {
    if (hurtInvuln > 0 && Math.floor(hurtInvuln * 16) % 2 === 0 && wakeShockTimer <= 0) {
      // Brief invulnerability blink
    }
    const asleep = isHolding || godSleepTimer > 0;
    const scale = godSleepTimer > 0 ? 1.28 : 1.0;

    ctx.save();
    ctx.translate(heroX, heroY);
    ctx.rotate(heroTilt);
    ctx.scale(scale, scale);

    // Golden Dead-Sleep Bulldozer Aura & Salted-Fish Mount!
    if (godSleepTimer > 0) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.26)';
      ctx.beginPath();
      ctx.arc(0, 0, 52 + Math.sin(t * 12) * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      drawSprite(ctx, assets.getProp('prop_fish'), 2, 18, 86, 52, { rot: 0.1 });
    } else if (asleep) {
      // Soft floating dream cloud cushion under sleeping Eggy
      ctx.fillStyle = 'rgba(224, 242, 254, 0.30)';
      ctx.beginPath();
      ctx.ellipse(-2, 22, 34, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Choose expressive Eggy sprite: blissfully sleeping `green_sleep` when holding, wide-eyed awake when released!
    const img = wakeShockTimer > 0
      ? assets.getEggy('red', 'angry')
      : (asleep ? assets.getEggy('green', 'sleep') : assets.getEggy('red', 'std'));
    const squashX = asleep ? 1 + Math.sin(t * 5.2) * 0.04 : 1;
    const squashY = asleep ? 1 - Math.sin(t * 5.2) * 0.04 : 1;
    drawSprite(ctx, img, 0, 0, 72, 72, { scaleX: squashX, scaleY: squashY, shadow: true });

    // Inflating glossy translucent Dream Snot-Bubble while holding sleep!
    if (bubbleRadius > 2) {
      const bx = 24 + bubbleRadius * 0.42;
      const by = -8 - bubbleRadius * 0.28;
      ctx.fillStyle = godSleepTimer > 0 ? 'rgba(254, 240, 138, 0.48)' : 'rgba(186, 230, 253, 0.42)';
      ctx.beginPath();
      ctx.arc(bx, by, bubbleRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = godSleepTimer > 0 ? '#FDE047' : 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      // Specular bubble highlight dot
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(bx - bubbleRadius * 0.34, by - bubbleRadius * 0.34, Math.max(2.5, bubbleRadius * 0.22), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function getSleepRank() {
    if (score >= 4500 || dreamLayer >= 5) return '👑 国家一级雷打不动睡神';
    if (score >= 2200 || dreamLayer >= 3) return '🐟 梦游骑咸鱼控梦大师';
    if (score >= 900) return '🫧 呼噜大鼻涕泡熟睡王';
    return '🦉 凌晨三点浅眠修仙蛋';
  }

  function draw(ctx, w, h) {
    if (w !== viewW || h !== viewH) computeLayout(w, h);
    const safe = bridge.getSafeRect();
    const cx = w * 0.5;
    const realm = DREAM_REALMS[(dreamLayer - 1) % DREAM_REALMS.length];

    // 1. C2D-06-Safe Offscreen-Baked Starry Dream Background
    drawCachedBg(ctx, w, h, realm.top, realm.bot, realm.mid);

    ctx.save();
    juice.applyShake(ctx, w, h);

    // Velvet Deep-Dream atmospheric dimming & Golden Deep-Dream upper sky zone band!
    if (dreamDim > 0.05) {
      ctx.fillStyle = `rgba(4, 7, 22, ${(dreamDim * 0.34).toFixed(3)})`;
      ctx.fillRect(-20, -20, w + 40, h + 40);
    }

    // Upper High-Multiplier Deep-Dream Zone guide band
    const deepZoneH = Math.round((bedTop - skyTop) * 0.38);
    ctx.fillStyle = godSleepTimer > 0 ? 'rgba(250, 204, 21, 0.13)' : 'rgba(56, 189, 248, 0.08)';
    ctx.fillRect(0, skyTop, w, deepZoneH);
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(16, skyTop + deepZoneH);
    ctx.lineTo(w - 16, skyTop + deepZoneH);
    ctx.stroke();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
    ctx.font = '800 11px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('🌌 高空深睡高倍区 (长按飘入美梦暴涨)', w - 18, skyTop + 16);

    // Undulating Sweet-Dream Aurora Stream (长按控高乘风滑翔甜梦带)
    const surfing = isInAurora();
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = surfing ? 'rgba(250, 204, 21, 0.22)' : 'rgba(56, 189, 248, 0.13)';
    ctx.lineWidth = 40;
    ctx.beginPath();
    for (let sx = 0; sx <= w + 24; sx += 24) {
      const sy = getAuroraY(sx);
      if (sx === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.strokeStyle = surfing ? 'rgba(254, 240, 138, 0.62)' : 'rgba(165, 243, 252, 0.32)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // Parallax twinkling stars & glowing crescent moon
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const alpha = 0.35 + 0.55 * Math.abs(Math.sin(t * 2.4 + s.twinkle));
      ctx.fillStyle = `rgba(254, 249, 195, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(254, 240, 138, 0.86)';
    ctx.beginPath();
    ctx.arc(w - 56, skyTop + 44, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = realm.top;
    ctx.beginPath();
    ctx.arc(w - 48, skyTop + 39, 18, 0, Math.PI * 2);
    ctx.fill();

    // Soft Cloud Mattress Floor
    drawCloudBed(ctx, w);

    // Dream Collectibles
    for (let i = 0; i < dreamItems.length; i++) {
      drawDreamItem(ctx, dreamItems[i]);
    }

    // Incoming right-edge telegraph markers & Midnight Hazards
    for (let i = 0; i < hazards.length; i++) {
      const hz = hazards[i];
      if (!hz.smashed && hz.x > w + 4) {
        ctx.fillStyle = '#FB7185';
        roundRectPath(ctx, w - 30, hz.y - 13, 26, 26, 8);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(hz.spec.icon, w - 17, hz.y + 1);
      } else {
        drawHazard(ctx, hz);
      }
    }

    // Floating Zzz trail
    for (let i = 0; i < zzzTrail.length; i++) {
      const z = zzzTrail[i];
      ctx.save();
      ctx.globalAlpha = clamp(z.life / z.maxLife, 0, 1);
      ctx.fillStyle = z.color;
      ctx.font = `900 ${Math.round(z.size)}px "PingFang SC", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(z.text, z.x, z.y);
      ctx.restore();
    }

    // Hero Sleeping/Waking Eggy
    drawHeroEggy(ctx);

    // Ready-State Visual Onboarding Prompt right over Eggy
    if (phase === 'ready') {
      const pulse = 1 + Math.sin(t * 5.5) * 0.04;
      ctx.save();
      ctx.translate(cx, (skyTop + bedTop) * 0.48);
      ctx.scale(pulse, pulse);
      drawBadge(ctx, 0, 0, '👇 按住屏幕不放 = 闭眼吹泡入睡升空！', {
        bg: 'rgba(15, 23, 42, 0.92)',
        color: '#FEF08A',
        border: '#FACC15',
        fontSize: 15,
        h: 36,
        padX: 16,
        maxWidth: w - 32,
      });
      drawBadge(ctx, 0, 42, '松开手指 = 呼气落袋下潜 · 躲开闹钟与老板消息', {
        bg: 'rgba(15, 23, 42, 0.84)',
        color: '#A5F3FC',
        border: 'rgba(103, 232, 249, 0.55)',
        fontSize: 12.5,
        h: 28,
        padX: 12,
        maxWidth: w - 32,
      });
      ctx.restore();
    }

    juice.draw(ctx);
    ctx.restore();

    // === 2. Capsule-Safe Top HUD (Zero Overlap on Narrow Portrait Screens) ===
    const row1Y = safe.top + 22;
    const rightSafe = bridge.getRightSafeX(row1Y, 10);
    const soundX = Math.min(w - 30, rightSafe - 20);
    soundRect = drawSoundButton(ctx, soundX, row1Y, audio.muted);

    const cashW = 76;
    const cashCx = soundX - 28 - cashW * 0.5;
    cashOutRect = drawCashOutChip(ctx, cashCx, row1Y, '🌅睡醒结算', { w: cashW, h: 28 });

    // Score & Moon-Pillows cleanly occupy [safe.left + 10, cashOutRect.x - 10]
    const leftSlotL = safe.left + 10;
    const leftSlotR = Math.max(leftSlotL + 96, cashOutRect.x - 10);
    const leftSlotW = leftSlotR - leftSlotL;
    const heartsStr = '🌙'.repeat(Math.max(0, pillows)) + '·'.repeat(Math.max(0, 3 - pillows));
    drawBadge(ctx, Math.round(leftSlotL + leftSlotW * 0.5), row1Y, `💤 ${score}  ${heartsStr}`, {
      bg: 'rgba(15, 23, 42, 0.88)',
      color: '#FEF08A',
      border: '#FACC15',
      fontSize: 13.5,
      h: 29,
      padX: 10,
      maxWidth: leftSlotW,
    });

    // Row 2: Zeigarnik Next-Rank Bar
    const row2Y = safe.top + 54;
    const row2SymW = bridge.getSymSafeWidth(row2Y, 14);
    drawZeigarnikBar(ctx, cx, row2Y, endlessGoal, score, {
      w: Math.min(336, row2SymW),
      h: 20,
    });

    // Row 3: Dream-Layer + Sleep Depth + Bulldozer Fever Bar
    const row3Y = safe.top + 78;
    const barW = Math.min(328, bridge.getSymSafeWidth(row3Y, 16));
    const barX = cx - barW * 0.5;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    roundRectPath(ctx, barX, row3Y - 8, barW, 17, 8.5);
    ctx.fill();
    const fillRatio = godSleepTimer > 0 ? clamp(godSleepTimer / 5.8, 0, 1) : clamp(feverGauge / 100, 0.04, 1);
    ctx.fillStyle = godSleepTimer > 0 ? '#FACC15' : (surfing ? '#34D399' : '#38BDF8');
    roundRectPath(ctx, barX + 2, row3Y - 6, Math.max(12, (barW - 4) * fillRatio), 13, 6.5);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 10.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const depth = getDepthSpec();
    ctx.fillText(
      godSleepTimer > 0
        ? `👑 第${dreamLayer}重 · 雷打不动死睡霸体 (${godSleepTimer.toFixed(1)}s) 撞碎一切闹钟!`
        : `第${dreamLayer}重 · ${depth.label}${surfing ? ' ✨甜梦加速' : ''} · 霸体 ${Math.floor(feverGauge)}%`,
      cx,
      row3Y + 0.5,
      barW - 14,
    );
    ctx.restore();

    // Dynamic Breakthrough Banner
    if (bannerTimer > 0) {
      drawBadge(ctx, cx, skyTop + 36, bannerText, {
        bg: 'rgba(15, 23, 42, 0.92)',
        color: bannerColor,
        border: bannerColor,
        fontSize: 13.5,
        h: 30,
        padX: 13,
        maxWidth: w - 24,
      });
    }

    // === 3. Bottom Tactile Hold-to-Sleep Bar (Symmetric Safe Width, clear of bottom-right audio icon!) ===
    drawPillButton(
      ctx,
      holdPadRect,
      isHolding ? '😴 深睡吹泡升空中 · 松手翻身躲避' : '👇 按住不放 = 闭眼开始睡觉',
      {
        bg: isHolding ? '#38BDF8' : '#FACC15',
        bgBottom: isHolding ? '#0284C7' : '#D97706',
        text: isHolding ? '#082F49' : '#111827',
        fontSize: 16.5,
        pressed: isHolding,
        subLabel: isHolding
          ? `连续深睡 ${holdStreakSec.toFixed(1)}s · 当前 ${depth.mult}倍美梦收益`
          : '全屏任意处长按均可入睡 · 不限时无尽闯梦',
        shimmer: isHolding ? null : t,
      },
    );

    // === 4. Voluntary Sleep Report OR Wake-Up Game-Over Modal ===
    if (phase === 'paused_report' || phase === 'gameover') {
      resultBtns = drawResultCard(ctx, w, h, {
        title: phase === 'paused_report' ? '蛋仔睡眠质量诊断书' : '闹钟吵醒 · 本觉战报',
        scoreText: `美梦 ${score} 分`,
        badge: `${getSleepRank()} · 睡穿第 ${dreamLayer} 重梦`,
        subtitle: `数绵羊蛋 ${sheepCount} 只 · 梦中撞碎闹钟 ${smashedNightmares} 个 · 最高 ×${maxDepthMult} 深睡`,
        img: assets.getEggy('green', 'sleep'),
        accent: '#FACC15',
        btnLabel: phase === 'paused_report' ? '继续接着睡 (保留进度)' : '再睡亿觉!',
        extraBtnLabel: phase === 'paused_report' ? '从头重睡新开局' : '',
      });
    }
  }

  function pointer(type, pt) {
    if (type === 'pointerdown') {
      audio.unlock();

      if (phase === 'paused_report') {
        if (resultBtns.btnRect && hitRect(pt, resultBtns.btnRect)) {
          audio.play('click', 0.65);
          phase = 'playing';
          return;
        }
        if (resultBtns.extraRect && hitRect(pt, resultBtns.extraRect)) {
          audio.play('boing', 0.72);
          resetGame();
          return;
        }
        return;
      }

      if (phase === 'gameover') {
        if (!resultBtns.btnRect || hitRect(pt, resultBtns.btnRect)) {
          audio.play('boing', 0.75);
          resetGame();
        }
        return;
      }

      if (hitRect(pt, soundRect)) {
        audio.toggleMute();
        return;
      }

      if (hitRect(pt, cashOutRect)) {
        handleSleepRelease(null);
        audio.play('win', 0.65);
        phase = 'paused_report';
        return;
      }

      handleSleepPress(pt.id);
    } else if (type === 'pointerup' || type === 'pointercancel') {
      handleSleepRelease(pt.id);
    }
  }

  computeLayout(viewW, viewH);
  resetGame();

  return {
    playable() { return true; },
    layout: computeLayout,
    update,
    draw,
    pointer,
    cancel() { handleSleepRelease(null); },
    restart: resetGame,
  };
}
