import * as THREE from 'three';
import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  createJuice, drawBadge, drawPillButton, drawResultCard,
  drawSoundButton, hitRect, roundRectPath,
} from '../../../shared/canvas-ui.js';
import {
  createEggyStage, EGGY_SKINS, EVO_FORMS,
  MAX_EVO_XP, OVERCHARGE_XP, SKIN_ORDER,
} from '../eggy3d.js';

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  assets.preload(SKIN_ORDER.map((id) => ['eggies', id === 'green' ? 'green_happy' : id === 'red' ? 'red_cheer' : `${id}_pose`]));

  const stage = createEggyStage(progress.selectedEggy || 'yellow');
  const juice = createJuice();

  let w = 390, h = 844;
  let t = 0;

  // Evolution & playful stats
  let maxUnlockedStage = 1;
  let rebornCount = 0;
  let totalActions = progress.squishes || 0;
  let pokeCount = 0;
  let pumpCount = 0;
  let morphCount = 0;
  let squashCount = 0;
  let flingCount = 0;
  let slapCount = 0;
  let crackCount = 0;
  let nextFishTurn = false;
  let showResult = false;
  let resultBtns = { btnRect: null, extraRect: null };
  let hintAlpha = 1;
  let noteTimer = 0;
  let starSparkTimer = 0;

  // Single-slot replaceable poke callout (prevents rapid tapping from stacking overlapping floatText)
  const pokeCallout = { text: '', x: 0, y: 0, color: '#FFF59D', size: 23, timer: 0, pop: 0 };
  let lastEvoBannerTime = -10;
  let barGradKey = '';
  let cachedBarGrad = null;

  function showPokeCallout(x, y, text, color = '#FFF59D', size = 23) {
    if (t - lastEvoBannerTime < 0.75) return;
    pokeCallout.x = x;
    pokeCallout.y = y;
    pokeCallout.text = text;
    pokeCallout.color = color;
    pokeCallout.size = size;
    pokeCallout.timer = 0.68;
    pokeCallout.pop = 1.0;
  }

  // Pointer interaction state
  let activePtr = null;
  let startX = 0, startY = 0;
  let lastX = 0, lastY = 0;
  let vxPx = 0, vyPx = 0;
  let pressTime = 0;
  let mode = 'none'; // 'press' | 'hold' | 'drag'
  let startHitLocal = null;
  let lastRubTime = -1;
  let rubTicks = 0;

  // HUD hitboxes
  let soundRect = { x: 0, y: 0, w: 0, h: 0 };
  let counterRect = { x: 0, y: 0, w: 130, h: 28 };
  let formBtnRect = { x: 0, y: 0, w: 140, h: 28 };
  let badgeBtnRect = { x: 0, y: 0, w: 68, h: 28 };
  let skinDots = [];
  let stripY = 600;
  let toyBtns = [];

  function computeHudRowRects(width, safeTop) {
    const rowY = safeTop + 38;
    const rowH = 28;
    const showVerdict = maxUnlockedStage >= 2 && totalActions >= 6;
    const gap = 6;

    if (maxUnlockedStage < 2) {
      const cW = Math.min(276, width - 32);
      counterRect = { x: Math.round(width / 2 - cW / 2), y: rowY, w: cW, h: rowH };
      formBtnRect = { x: 0, y: 0, w: 0, h: 0 };
      badgeBtnRect = { x: 0, y: 0, w: 0, h: 0 };
      return;
    }

    const vW = showVerdict ? 70 : 0;
    const fW = stage.evoStage === 6 ? 132 : 128;
    const avail = Math.min(366, width - 24);
    const usedRight = fW + gap + (showVerdict ? vW + gap : 0);
    const cW = Math.max(108, avail - usedRight);
    const totalRowW = cW + usedRight;
    const startXRow = Math.round(width / 2 - totalRowW / 2);

    counterRect = { x: startXRow, y: rowY, w: cW, h: rowH };
    formBtnRect = { x: startXRow + cW + gap, y: rowY, w: fW, h: rowH };
    badgeBtnRect = showVerdict
      ? { x: formBtnRect.x + fW + gap, y: rowY, w: vW, h: rowH }
      : { x: 0, y: 0, w: 0, h: 0 };
  }

  function safeCalloutY(rawY) {
    const safe = bridge.getSafeRect();
    return Math.max(safe.top + 88, Math.min(stripY - 26, rawY));
  }

  function triggerRebirthExplosion() {
    rebornCount++;
    maxUnlockedStage = 6;
    if (stage.shellRemaining > 0) {
      stage.crackShell(new THREE.Vector3(0, 0, 1.1), 24);
    }
    const eg = stage.projectEggyScreen(w, h);
    audio.play('firework', 0.92);
    audio.play('coin', 0.88, 1.18);
    audio.play('boing', 0.90, 1.32);
    juice.hitStop(0.045);
    juice.punch(12, -1, 0.2, 0.025);
    juice.flash('#FEF08A', 0.22, 0.08);
    juice.slash(eg.x, eg.y, Math.PI * 0.25, 128, '#FEF08A', 9);
    juice.slash(eg.x, eg.y, 0, 102, '#FF85B8', 7, false);
    juice.addShake(18);
    juice.burst(eg.x, eg.y, 48, ['#FFD43B', '#FEF08A', '#FF7EB6', '#4CC9F0', '#8CE99A', '#FFFFFF'], 440, 9.5);
    juice.ring(eg.x, eg.y, 175, '#FFD43B');
    juice.ring(eg.x, eg.y, 120, '#FF85B8');
    stage.setEvoStage(1);
    pokeCallout.timer = 0;
    lastEvoBannerTime = t;
    juice.floatText(w * 0.5, safeCalloutY(h * 0.30), '🎈 砰! 超载爆彩星转生小奶蛋!', '#FFD43B', 25);
  }

  function addGrowth(xpGain) {
    totalActions++;
    progress.squishes = totalActions;
    const nextXP = stage.growthXP + xpGain;

    // Overcharge burst if pumped past OVERCHARGE_XP at Lv.6!
    if (stage.evoStage === 6 && nextXP >= OVERCHARGE_XP) {
      triggerRebirthExplosion();
      return;
    }

    const res = stage.setGrowthXP(nextXP);
    if (res.stage > maxUnlockedStage) {
      maxUnlockedStage = res.stage;
    }

    if (res.evolved) {
      const form = EVO_FORMS[res.stage - 1];
      const eg = stage.projectEggyScreen(w, h);
      pokeCallout.timer = 0;
      lastEvoBannerTime = t;
      juice.hitStop(0.038);
      juice.punch(12, -1, 0.2, 0.025);
      juice.flash('#FEF08A', 0.22, 0.08);
      juice.slash(eg.x, eg.y, Math.PI * 0.25, 112, form.accent, 8);
      juice.addShake(13);
      if (res.stage === 6) {
        audio.play('firework', 0.92);
        audio.play('win', 0.88, 1.1);
        audio.play('coin', 0.82, 1.18);
      } else if (res.stage >= 4) {
        audio.play('combo', 0.88, 1.12);
        audio.play('win', 0.72, 1.08);
      } else {
        audio.play('boing', 0.86, form.pitch);
        audio.play('win', 0.68, 1.05);
      }
      juice.burst(eg.x, eg.y, 34, [form.accent, '#FFD43B', '#FF85B8', '#4CC9F0', '#FFFFFF'], 370, 8.5);
      juice.ring(eg.x, eg.y, 150, form.accent);
      juice.floatText(w * 0.5, safeCalloutY(eg.topY - 18), `${form.icon} 进化 Lv.${form.stage} ${form.name}!`, form.accent, 25);
    }
  }

  function screenToWorldDelta(dxPx, dyPx) {
    const factor = 6.2 / Math.max(360, h);
    return { dx: dxPx * factor, dy: -dyPx * factor };
  }

  function getVerdict() {
    if (maxUnlockedStage >= 6 || rebornCount > 0) {
      return {
        title: '六阶黄金巨无霸饲主',
        sub: rebornCount > 0
          ? `超载转生 ${rebornCount} 次 · 全6阶形态已解锁!`
          : '小奶蛋一路养成皇冠黄金巨无霸!',
      };
    }
    if (morphCount >= 3) {
      return { title: '百变捏脸揉面宗师', sub: `花式揉捏变形 ${morphCount} 次 · 手感大师!` };
    }
    if (slapCount + crackCount >= 3) {
      return { title: '脆皮咸鱼解压狂魔', sub: `敲碎糖衣 ${crackCount} 层 · 咸鱼连拍 ${slapCount} 次!` };
    }
    if (pumpCount >= 3) {
      return { title: '元气吹蛋充气王', sub: `狂吹充气 ${pumpCount} 次 · 圆滚滚超Q弹!` };
    }
    if (flingCount >= 3 || squashCount >= 3) {
      return { title: '弹力甩蛋大师', sub: '压扁弹飞+撞墙回弹 · 解压拉满!' };
    }
    return { title: '治愈揉蛋手艺人', sub: `已进化至 Lv.${maxUnlockedStage} ${EVO_FORMS[maxUnlockedStage - 1].name}!` };
  }

  function computeLayout() {
    const safe = bridge.getSafeRect();
    const bottomY = Math.min(h - 12, safe.bottom);

    // 3 Playful 3D Sculpt & Toy Buttons at very bottom
    const toyH = 50;
    const toyY = bottomY - toyH - 2;
    const toyGap = 8;
    const availW = Math.min(366, w - 24);
    const btnW = (availW - toyGap * 2) / 3;
    const startBtnX = w / 2 - availW / 2;
    toyBtns = [
      { id: 'pump', icon: '🫧', label: '狂吹长大', rect: { x: startBtnX, y: toyY, w: btnW, h: toyH } },
      { id: 'morph', icon: '🥞', label: '捏扁/拉长', rect: { x: startBtnX + btnW + toyGap, y: toyY, w: btnW, h: toyH } },
      { id: 'candy_fish', icon: '🍬', label: '裹脆皮', rect: { x: startBtnX + (btnW + toyGap) * 2, y: toyY, w: btnW, h: toyH } },
    ];

    // 6-Color Eggy Palette Bar directly ABOVE the 3 sculpt/toy buttons!
    const dotY = toyY - 26;
    stripY = dotY - 20;
    const dotStep = Math.min(48, (availW - 24) / SKIN_ORDER.length);
    const dotStartX = w / 2 - ((SKIN_ORDER.length - 1) * dotStep) / 2;
    skinDots = SKIN_ORDER.map((id, i) => ({
      id,
      cx: dotStartX + i * dotStep,
      cy: dotY,
      r: 15,
      rect: { x: dotStartX + i * dotStep - 21, y: dotY - 20, w: 42, h: 40 },
    }));

    computeHudRowRects(w, safe.top);

    // Dynamically frame 3D camera so even Lv.6 (1.40x) Golden Crown never touches top bar or bottom palette!
    stage.resize(w, h, {
      topPx: safe.top + 68,
      bottomPx: h - stripY + 8,
    });
  }

  function handleFormCycleTap() {
    hintAlpha = 0;
    if (stage.evoStage === 6) {
      triggerRebirthExplosion();
      return;
    }
    const nextStage = stage.evoStage < maxUnlockedStage ? stage.evoStage + 1 : 1;
    const spec = stage.setEvoStage(nextStage);
    const eg = stage.projectEggyScreen(w, h);
    audio.play('boing', 0.82, spec.pitch);
    audio.play('pop', 0.72, 1.08);
    juice.ring(eg.x, eg.y, 110, spec.accent);
    juice.burst(eg.x, eg.y, 18, [spec.accent, '#FFD43B', '#FFFFFF'], 270, 7);
    const msg = nextStage === 1
      ? '🥚 变回迷你糯米小蛋 (0.56x)!'
      : `${spec.icon} 切换 Lv.${spec.stage} ${spec.name}!`;
    juice.floatText(w * 0.5, safeCalloutY(eg.topY - 14), msg, spec.accent, 22);
  }

  function handleToy(id) {
    hintAlpha = 0;
    const eg = stage.projectEggyScreen(w, h);

    if (id === 'pump') {
      pumpCount++;
      stage.triggerPumpInflate();
      audio.play('boing', 0.88, stage.voicePitch);
      audio.play('giggle', 0.68, Math.min(1.65, stage.voicePitch * 1.04));
      juice.punch(6, 0, -1, 0.016);
      juice.slash(eg.x, eg.y, Math.PI * 0.25, 68, '#4CC9F0', 5.5);
      juice.ring(eg.x, eg.y, 105, '#4CC9F0');
      juice.burst(eg.x, eg.y, 18, ['#4CC9F0', '#FFFFFF', '#FFD43B', stage.currentSkin.body], 280, 7);
      const willOvercharge = stage.evoStage === 6 && (stage.growthXP + 9 < OVERCHARGE_XP);
      if (willOvercharge) {
        juice.floatText(eg.x, safeCalloutY(eg.topY - 12), '🎈 超载鼓肚皮! 再吹就爆彩星啦!', '#FFD43B', 21);
      } else if (stage.evoStage < 6) {
        juice.floatText(eg.x, safeCalloutY(eg.topY - 12), `🫧 呼呼长大! ${(Math.min(1.46, stage.continuousBaseScale + 0.09)).toFixed(2)}x`, '#7EDCF7', 23);
      }
      addGrowth(9);
    } else if (id === 'morph') {
      morphCount++;
      const m = stage.cycleMorphMode();
      const pitchShift = m.id === 'flat' ? 0.86 : m.id === 'tall' ? 1.24 : m.id === 'ball' ? 1.08 : 1.0;
      audio.play('boing', 0.86, Math.max(0.68, Math.min(1.7, stage.voicePitch * pitchShift)));
      audio.play('squish', 0.72, stage.voicePitch);
      juice.punch(7, 0, m.id === 'flat' ? 1 : -1, 0.016);
      juice.slash(eg.x, eg.y, m.id === 'flat' ? 0 : Math.PI * 0.5, 72, '#FF85B8', 6);
      juice.ring(eg.x, eg.y, 112, '#FF85B8');
      juice.burst(eg.x, eg.y, 16, ['#FF85B8', '#FFD43B', '#FFFFFF'], 250, 6.5);
      juice.floatText(eg.x, safeCalloutY(eg.topY - 12), `${m.icon} 变形 · ${m.name}!`, '#FFE066', 23);
      addGrowth(2);
    } else if (id === 'candy_fish') {
      if (stage.shellRemaining > 0) {
        // Slap the rock-candy coated Eggy with Salted Fish for crisp crack + fish_slap ASMR!
        slapCount++;
        audio.play('click', 0.45);
        stage.triggerFishSlap(() => {
          const cr = stage.crackShell(new THREE.Vector3(0.85, 0.1, 0.6), 9);
          audio.play('fish_slap', 0.92, 0.96 + Math.random() * 0.12);
          audio.play('crack', 0.92, 0.98 + Math.random() * 0.16);
          const hitEg = stage.projectEggyScreen(w, h);
          juice.hitStop(0.038);
          juice.punch(12, -1, 0.2, 0.025);
          juice.flash('#FEF08A', 0.22, 0.08);
          juice.slash(hitEg.x, hitEg.y, -0.32, 106, '#FEF08A', 8);
          juice.addShake(15);
          juice.burst(hitEg.x, hitEg.y, 26, ['#F59E0B', '#FEF08A', '#FFFFFF', '#FF595E'], 340, 8);
          juice.ring(hitEg.x, hitEg.y, 125, '#F59E0B');
          if (cr.remaining === 0) {
            crackCount++;
            nextFishTurn = false;
            audio.play('combo', 0.86, 1.16);
            juice.floatText(hitEg.x, safeCalloutY(hitEg.topY - 10), '🐟💥 咸鱼一拍脆皮全碎!!', '#FEF08A', 24);
            addGrowth(4);
          } else {
            juice.floatText(hitEg.x, safeCalloutY(hitEg.topY - 10), `啪+咔嚓!! 剩${cr.remaining}片`, '#FEF08A', 23);
            addGrowth(3);
          }
        });
      } else if (!nextFishTurn) {
        // Wrap in glossy crackable rock-candy shell!
        stage.buildCrispyShell();
        nextFishTurn = true;
        audio.play('pop', 0.82, 0.92);
        juice.punch(5, 0, 1, 0.014);
        juice.ring(eg.x, eg.y, 112, '#F59E0B');
        juice.floatText(eg.x, safeCalloutY(eg.topY - 12), '🍬 裹上糖衣脆皮! 点戳或拍咸鱼敲碎!', '#FEF08A', 20);
        addGrowth(2);
      } else {
        // Direct Salted Fish slap across soft jelly cheek!
        slapCount++;
        nextFishTurn = false;
        audio.play('click', 0.45);
        stage.triggerFishSlap(() => {
          audio.play('fish_slap', 0.92, 0.95 + Math.random() * 0.14);
          audio.play('giggle', 0.65, stage.voicePitch);
          const hitEg = stage.projectEggyScreen(w, h);
          juice.hitStop(0.036);
          juice.punch(12, -1, 0.2, 0.025);
          juice.flash('#FEF08A', 0.22, 0.08);
          juice.slash(hitEg.x, hitEg.y, -0.32, 100, '#FFD43B', 8);
          juice.addShake(14);
          juice.burst(hitEg.x, hitEg.y, 24, ['#FFD43B', '#FFFFFF', '#94A3B8', '#FF595E'], 320, 8);
          juice.ring(hitEg.x, hitEg.y, 120, '#FFD43B');
          juice.floatText(hitEg.x, safeCalloutY(hitEg.topY - 10), '🐟 啪!! Q弹拍晕长大!', '#FFD43B', 25);
          addGrowth(3);
        });
      }
    }
  }

  function resetStats() {
    maxUnlockedStage = 1;
    rebornCount = 0;
    totalActions = 0;
    pokeCount = 0;
    pumpCount = 0;
    morphCount = 0;
    squashCount = 0;
    flingCount = 0;
    slapCount = 0;
    crackCount = 0;
    nextFishTurn = false;
    showResult = false;
    stage.clearShell();
    stage.resetMorphMode();
    stage.setEvoStage(1, true);
    pokeCallout.timer = 0;
    pokeCallout.pop = 0;
    hintAlpha = 1;
    juice.clear();
  }

  return {
    layout(width, height) {
      w = width;
      h = height;
      barGradKey = '';
      computeLayout();
    },
    restart() {
      resetStats();
      audio.play('click', 0.6);
    },
    cancel() {
      if (activePtr !== null) {
        stage.setHoldSquash(false);
        activePtr = null;
        mode = 'none';
      }
    },
    update(dt) {
      t += dt;
      juice.update(dt);
      const simDt = juice.consumeDt(dt);
      if (hintAlpha > 0 && totalActions > 0) hintAlpha = Math.max(0, hintAlpha - dt * 2.2);
      if (pokeCallout.timer > 0) pokeCallout.timer = Math.max(0, pokeCallout.timer - dt);
      if (pokeCallout.pop > 0) pokeCallout.pop = Math.max(0, pokeCallout.pop - dt * 5.5);

      if (activePtr !== null && mode !== 'drag') {
        pressTime += simDt;
        if (pressTime > 0.2) {
          mode = 'hold';
          stage.setHoldSquash(true, pressTime - 0.2);
        }
      }

      // Lv.4 Electro Party King musical notes ambiance
      if (stage.evoStage === 4) {
        noteTimer -= simDt;
        if (noteTimer <= 0) {
          noteTimer = 0.58;
          const eg = stage.projectEggyScreen(w, h);
          const notes = ['♪', '♫', '♬', '✨'];
          const side = Math.random() < 0.5 ? -1 : 1;
          const nx = eg.x + side * (eg.r * 0.85 + Math.random() * 24);
          const ny = safeCalloutY(eg.y - eg.r * 0.45);
          juice.floatText(nx, ny, notes[Math.floor(t * 2) % notes.length], side > 0 ? '#22D3EE' : '#FF4D94', 21);
        }
      }

      // Lv.5 & Lv.6 subtle 2D sparkle glints complementing the 3D orbiting stars
      if (stage.evoStage >= 5) {
        starSparkTimer -= simDt;
        if (starSparkTimer <= 0) {
          starSparkTimer = stage.evoStage === 6 ? 0.24 : 0.28;
          const eg = stage.projectEggyScreen(w, h);
          const ang = Math.random() * Math.PI * 2;
          const sx = eg.x + Math.cos(ang) * (eg.r * 0.92);
          const sy = Math.max(90, Math.min(stripY - 24, eg.y + Math.sin(ang) * (eg.r * 0.85)));
          const cols = stage.evoStage === 6
            ? ['#FFD43B', '#FEF08A', '#FFFFFF']
            : ['#FF85B8', '#4CC9F0', '#E879F9', '#FFD43B', '#FFFFFF'];
          juice.burst(sx, sy, 2, cols, 110, 4.5);
        }
      }

      stage.update(simDt, (_wall, speed) => {
        audio.play(speed > 5 ? 'boing' : 'squish', Math.min(0.9, 0.45 + speed * 0.06), stage.voicePitch);
        const eg = stage.projectEggyScreen(w, h);
        juice.punch(Math.min(10, speed * 1.1), 0, 1, 0.015);
        juice.slash(eg.x, eg.y, Math.random() * Math.PI, 62, '#FFFBEB', 5.5);
        juice.burst(eg.x, eg.y, 10, ['#FFFFFF', stage.currentSkin.body, '#FFD43B'], 220, 5.5);
        addGrowth(2);
      });
    },
    render3D(renderer) {
      stage.render(renderer);
    },
    pointer(type, pt) {
      if (type === 'pointerdown') {
        audio.unlock();

        if (hitRect(pt, soundRect)) {
          audio.toggleMute();
          audio.play('click', 0.5);
          return;
        }

        if (showResult) {
          if (hitRect(pt, resultBtns.btnRect)) {
            audio.play('click', 0.65);
            showResult = false;
          } else if (hitRect(pt, resultBtns.extraRect)) {
            audio.play('pop', 0.65);
            resetStats();
          }
          return;
        }

        // Row 2: Switch Form / Rebirth to Baby Eggy pill (once Lv.2+ unlocked)
        if (maxUnlockedStage >= 2 && formBtnRect.w > 0 && hitRect(pt, formBtnRect)) {
          handleFormCycleTap();
          return;
        }

        // Row 2: Optional Verdict card pill
        if (badgeBtnRect.w > 0 && hitRect(pt, badgeBtnRect)) {
          audio.play('win', 0.72);
          showResult = true;
          return;
        }

        // 6 Eggy skin palette dots
        for (const d of skinDots) {
          if (hitRect(pt, d.rect)) {
            progress.selectedEggy = d.id;
            stage.setSkin(d.id);
            audio.play('pop', 0.72, stage.voicePitch);
            juice.ring(d.cx, d.cy, 34, EGGY_SKINS[d.id].body);
            const eg = stage.projectEggyScreen(w, h);
            showPokeCallout(w / 2, safeCalloutY(eg.topY - 14), `切换 ${EGGY_SKINS[d.id].name}!`, '#FFFFFF', 21);
            return;
          }
        }

        // 3 Sculpt & Toy buttons
        for (const b of toyBtns) {
          if (hitRect(pt, b.rect)) {
            handleToy(b.id);
            return;
          }
        }

        // Zero-Miss Full-Stage Touch Assist:
        // Any tap inside the open 3D stage zone engages poke/hold/drag on Eggy (clamping off-mesh taps onto nearest belly spot)!
        const safe = bridge.getSafeRect();
        const res = stage.raycastBody(pt.ndcX, pt.ndcY);
        const eg = stage.projectEggyScreen(w, h);
        const inOpenStage = pt.y > safe.top + 70 && pt.y < stripY - 8;
        if (res.hit || inOpenStage) {
          hintAlpha = 0;
          activePtr = pt.id;
          startX = lastX = pt.x;
          startY = lastY = pt.y;
          vxPx = 0;
          vyPx = 0;
          pressTime = 0;
          mode = 'press';
          lastRubTime = t - 0.1;

          const clampNx = Math.max(-0.88, Math.min(0.88, (pt.x - eg.x) / Math.max(46, eg.r * 1.08)));
          const clampNy = Math.max(-0.88, Math.min(0.88, -(pt.y - eg.y) / Math.max(46, eg.r * 1.08)));
          const clampNz = Math.sqrt(Math.max(0.28, 1.06 - clampNx * clampNx * 0.52 - clampNy * clampNy * 0.52));
          startHitLocal = res.hit
            ? res.localPt
            : new THREE.Vector3(clampNx, clampNy, clampNz);

          // Immediate rock-candy shell crack on tap if candy shell is active!
          if (stage.shellRemaining > 0) {
            const cr = stage.crackShell(startHitLocal, 5);
            stage.pokeAt(startHitLocal, 0.34);
            audio.play('crack', 0.9, 0.92 + Math.random() * 0.25);
            const distEg = Math.hypot(pt.x - eg.x, pt.y - eg.y);
            const clampD = Math.min(distEg, eg.r * 0.9);
            const fxX = distEg > 1 ? eg.x + ((pt.x - eg.x) / distEg) * clampD : eg.x;
            const fxY = distEg > 1 ? eg.y + ((pt.y - eg.y) / distEg) * clampD : eg.y;
            juice.punch(7.5, (eg.x - fxX) || 0, (eg.y - fxY) || 1, 0.017);
            juice.slash(fxX, fxY, Math.random() * Math.PI, cr.remaining === 0 ? 94 : 68, '#FEF08A', cr.remaining === 0 ? 7.5 : 6);
            juice.burst(fxX, fxY, 18, ['#F59E0B', '#FEF08A', '#FFFFFF'], 280, 7);
            juice.ring(fxX, fxY, 66, '#F59E0B');
            if (cr.remaining === 0) {
              crackCount++;
              audio.play('combo', 0.85, 1.15);
              juice.hitStop(0.032);
              juice.flash('#FEF08A', 0.20, 0.08);
              stage.setExpression('wink', 1.0);
              showPokeCallout(eg.x, safeCalloutY(eg.topY - 14), '🍬 脆皮全碎!! 咔嚓长大!', '#FEF08A', 24);
              addGrowth(4);
            } else {
              stage.setExpression('angry', 0.45);
              showPokeCallout(fxX, safeCalloutY(eg.topY - 14), `咔嚓! 剩${cr.remaining}片`, '#FEF08A', 21);
              addGrowth(2);
            }
            activePtr = null;
            mode = 'none';
          }
        }
      } else if (type === 'pointermove' && activePtr === pt.id) {
        const dx = pt.x - startX;
        const dy = pt.y - startY;
        const stepX = pt.x - lastX;
        const stepY = pt.y - lastY;
        vxPx = vxPx * 0.45 + stepX * 32;
        vyPx = vyPx * 0.45 + stepY * 32;
        lastX = pt.x;
        lastY = pt.y;

        if (mode !== 'drag' && Math.hypot(dx, dy) > 18) {
          mode = 'drag';
          stage.setHoldSquash(false);
        }
        if (mode === 'drag') {
          const wd = screenToWorldDelta(dx, dy);
          stage.setDragPull(wd.dx, wd.dy);

          // Continuous Belly-Rubbing ASMR + steady +1 growth XP every ~0.16s!
          if (t - lastRubTime >= 0.16 && Math.hypot(stepX, stepY) > 1.2) {
            const rubHit = stage.raycastBody(pt.ndcX, pt.ndcY);
            const eg = stage.projectEggyScreen(w, h);
            const distFromEggy = Math.hypot(pt.x - eg.x, pt.y - eg.y);
            if (rubHit.hit || distFromEggy < Math.max(125, eg.r * 1.6)) {
              lastRubTime = t;
              rubTicks++;
              const clampNx = Math.max(-0.88, Math.min(0.88, (pt.x - eg.x) / Math.max(46, eg.r * 1.08)));
              const clampNy = Math.max(-0.88, Math.min(0.88, -(pt.y - eg.y) / Math.max(46, eg.r * 1.08)));
              const rubLocal = rubHit.hit
                ? rubHit.localPt
                : new THREE.Vector3(clampNx, clampNy, 0.92);
              stage.pokeAt(rubLocal, 0.24, { micro: true });
              audio.play('squish', 0.42, Math.max(0.68, Math.min(1.72, stage.voicePitch + (rubTicks % 4) * 0.04)));
              juice.ring(pt.x, pt.y, 38, stage.currentForm.accent);
              juice.burst(pt.x, pt.y, 4, ['#FFFFFF', stage.currentSkin.belly, stage.currentForm.accent], 135, 4.5);
              addGrowth(1);
            }
          }
        }
      } else if ((type === 'pointerup' || type === 'pointercancel') && activePtr === pt.id) {
        const eg = stage.projectEggyScreen(w, h);
        if (mode === 'press') {
          // Quick Tap / Poke right on exact 3D spot -> grows Eggy immediately!
          pokeCount++;
          stage.pokeAt(startHitLocal, 0.46);
          const pitch = Math.max(0.68, Math.min(1.72, stage.voicePitch + ((pokeCount % 3) - 1) * 0.04));
          const sfx = stage.evoStage === 4
            ? (pokeCount % 2 === 0 ? 'combo' : 'squish')
            : (pokeCount % 3 === 0 ? 'giggle' : pokeCount % 2 === 0 ? 'squish' : 'pop');
          audio.play(sfx, 0.84, pitch);
          if (stage.evoStage === 6) audio.play('coin', 0.42, 1.16);

          const distEg = Math.hypot(pt.x - eg.x, pt.y - eg.y);
          const clampD = Math.min(distEg, eg.r * 0.88);
          const fxX = distEg > 1 ? eg.x + ((pt.x - eg.x) / distEg) * clampD : eg.x;
          const fxY = distEg > 1 ? eg.y + ((pt.y - eg.y) / distEg) * clampD : eg.y;
          if (distEg > eg.r * 1.05) {
            juice.ring(pt.x, pt.y, 34, 'rgba(255,255,255,0.65)');
          }
          juice.punch(4.8, (eg.x - fxX) * 0.02, (eg.y - fxY) * 0.02 + 0.5, 0.012);
          juice.slash(fxX, fxY, (pokeCount * 0.62) % Math.PI, stage.evoStage === 6 ? 76 : 58, stage.currentForm.accent, 5.5);
          juice.burst(fxX, fxY, 14, [stage.currentForm.accent, '#FFD43B', '#FFFFFF', stage.currentSkin.body], 245, 6.8);
          juice.ring(fxX, fxY, 62, stage.currentForm.accent);
          const babyWords = ['奶凶咕叽~', '好软糯!', '长大+1!', 'Q弹小奶蛋♡', '啵叽!'];
          const giantWords = ['巨无霸Duang!', '满屏Q弹!', '皇冠震颤!', '浑厚果冻~', '霸气软弹!'];
          const normalWords = ['好Q弹!', '长大啦~', '软乎乎!', '咕叽♡', 'Duang!'];
          const pool = stage.evoStage === 1 ? babyWords : stage.evoStage === 6 ? giantWords : normalWords;
          showPokeCallout(eg.x, safeCalloutY(eg.topY - 14), pool[pokeCount % pool.length], stage.evoStage === 6 ? '#FFD43B' : '#FFF59D', 23);
          addGrowth(2);
        } else if (mode === 'hold') {
          // Release Pancake Hold -> Super Bounce + +3 growth XP!
          squashCount++;
          stage.releaseBounce(pressTime - 0.2);
          audio.play('boing', 0.90, Math.max(0.68, Math.min(1.68, stage.voicePitch * 0.96 + Math.min(0.2, pressTime * 0.15))));
          juice.punch(10, 0, -1, 0.022);
          juice.slash(eg.x, eg.y + eg.r * 0.32, 0, 84, '#FFD43B', 7);
          juice.burst(eg.x, eg.y + eg.r * 0.4, 22, ['#FFD43B', '#FFFFFF', stage.currentSkin.body], 310, 8);
          juice.ring(eg.x, eg.y + eg.r * 0.4, 115, '#FFFFFF');
          showPokeCallout(eg.x, safeCalloutY(eg.topY - 14), '🥞 压扁弹飞!! 长大+3', '#FFD43B', 24);
          addGrowth(3);
        } else if (mode === 'drag') {
          // Elastic Fling off screen walls!
          const wv = screenToWorldDelta(vxPx * 0.65, vyPx * 0.65);
          const pull = screenToWorldDelta(startX - pt.x, startY - pt.y);
          const fx = Math.abs(wv.dx) > 1.8 ? wv.dx : pull.dx * 5.2;
          const fy = Math.abs(wv.dy) > 1.8 ? wv.dy : pull.dy * 5.2;
          stage.fling(fx, fy);
          if (Math.hypot(fx, fy) > 2.0) {
            flingCount++;
            audio.play('boing', 0.82, stage.voicePitch);
            showPokeCallout(eg.x, safeCalloutY(eg.topY - 14), '咻——! 弹墙拉扯!', '#4CC9F0', 23);
            addGrowth(2);
          } else {
            audio.play('squish', 0.58, stage.voicePitch);
          }
        }
        activePtr = null;
        mode = 'none';
        pressTime = 0;
      }
    },
    drawHUD(ctx, width, height) {
      const safe = bridge.getSafeRect();
      computeHudRowRects(width, safe.top);
      ctx.save();
      juice.applyShake(ctx, width, height);

      const curForm = stage.currentForm;
      const xp = stage.growthXP;
      const isMax = stage.evoStage === 6;
      const nextForm = !isMax ? EVO_FORMS[stage.evoStage] : null;
      const segStart = curForm.xp;
      const segEnd = nextForm ? nextForm.xp : OVERCHARGE_XP;
      const segPct = Math.max(0, Math.min(1, (xp - segStart) / Math.max(1, segEnd - segStart)));

      // =====================================================================
      // Row 1: Compact 6-Stage Evolution Growth Bar (never overlaps Sound btn)
      // =====================================================================
      const barX = 14;
      const barW = Math.max(180, width - 78);
      const barH = 24;
      const barY = safe.top + 10;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.66)';
      roundRectPath(ctx, barX - 3, barY - 3, barW + 6, barH + 6, 15);
      ctx.fill();

      const fillFrac = isMax ? Math.max(0.14, segPct) : segPct;
      const fillW = barW * fillFrac;
      const gKey = `${barX}|${barW}|${isMax ? 'max' : curForm.accent}`;
      if (gKey !== barGradKey) {
        barGradKey = gKey;
        cachedBarGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
        if (isMax) {
          cachedBarGrad.addColorStop(0, '#F59E0B');
          cachedBarGrad.addColorStop(0.5, '#FFD43B');
          cachedBarGrad.addColorStop(1, '#FEF08A');
        } else {
          cachedBarGrad.addColorStop(0, '#FF85B8');
          cachedBarGrad.addColorStop(0.5, curForm.accent);
          cachedBarGrad.addColorStop(1, '#4CC9F0');
        }
      }
      if (fillW >= 1.5) {
        ctx.save();
        roundRectPath(ctx, barX, barY, barW, barH, 12);
        ctx.clip();
        ctx.fillStyle = cachedBarGrad;
        roundRectPath(ctx, barX - 12, barY, fillW + 12, barH, 12);
        ctx.fill();
        ctx.restore();
      }

      ctx.strokeStyle = isMax ? '#FFD43B' : 'rgba(255,255,255,0.42)';
      ctx.lineWidth = isMax ? 2.4 : 1.8;
      roundRectPath(ctx, barX - 3, barY - 3, barW + 6, barH + 6, 15);
      ctx.stroke();

      const scaleStr = `${stage.continuousBaseScale.toFixed(2)}x`;
      const barLabel = isMax
        ? `${curForm.icon} Lv.6 ${curForm.name} · ${scaleStr} MAX`
        : `${curForm.icon} Lv.${curForm.stage} ${curForm.name} · ${scaleStr}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 12.5px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(15,23,42,0.82)';
      ctx.strokeText(barLabel, barX + barW / 2, barY + barH / 2 + 0.5, barW - 14);
      ctx.fillText(barLabel, barX + barW / 2, barY + barH / 2 + 0.5, barW - 14);

      // =====================================================================
      // Row 2: Compact Status + 🔄 切形态 / 变回小蛋 Pill + Optional 🏆 Verdict
      // =====================================================================
      const morphTag = stage.currentMorph.id === 'normal' ? stage.currentSkin.name : stage.currentMorph.btnLabel;
      if (maxUnlockedStage < 2) {
        drawBadge(ctx, width / 2, counterRect.y + counterRect.h / 2, `🥚 狂戳/揉肚皮/吹气 · 把小奶蛋捏大进化!`, {
          bg: 'rgba(15,23,42,0.56)', color: '#FFF8DB', fontSize: 12.5, h: 27, padX: 12,
        });
      } else {
        // Left status pill
        ctx.save();
        ctx.fillStyle = 'rgba(15,23,42,0.58)';
        roundRectPath(ctx, counterRect.x, counterRect.y, counterRect.w, counterRect.h, counterRect.h / 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.24)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = '#FFF8DB';
        ctx.font = '800 12px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          `已捏${totalActions}下·${morphTag}`,
          counterRect.x + counterRect.w / 2,
          counterRect.y + counterRect.h / 2 + 0.5,
          counterRect.w - 12
        );
        ctx.restore();

        // Form Switch / Rebirth to Baby Pill
        const isRebirth = stage.evoStage === 6;
        const isResetToBaby = !isRebirth && stage.evoStage === maxUnlockedStage;
        const formLabel = isRebirth
          ? '爆彩星变小蛋'
          : isResetToBaby
            ? `变回小蛋(1/${maxUnlockedStage})`
            : `切形态(${stage.evoStage + 1}/${maxUnlockedStage})`;
        const formIcon = isRebirth ? '🎈' : '🔄';
        const fPulse = isRebirth ? 1 + Math.sin(t * 7) * 0.035 : 1;

        ctx.save();
        ctx.translate(formBtnRect.x + formBtnRect.w / 2, formBtnRect.y + formBtnRect.h / 2);
        ctx.scale(fPulse, fPulse);
        ctx.translate(-(formBtnRect.x + formBtnRect.w / 2), -(formBtnRect.y + formBtnRect.h / 2));
        drawPillButton(ctx, formBtnRect, formLabel, {
          icon: formIcon,
          bg: isRebirth ? '#FF85B8' : '#38BDF8',
          bgBottom: isRebirth ? '#EC4899' : '#0284C7',
          text: '#FFFFFF',
          border: 'rgba(255,255,255,0.85)',
          fontSize: 11.5,
          radius: 14,
        });
        ctx.restore();

        // Compact Verdict button
        if (badgeBtnRect.w > 0) {
          drawPillButton(ctx, badgeBtnRect, '鉴定', {
            icon: '🏆', bg: '#FFD43B', bgBottom: '#F59E0B', text: '#1E1B4B', fontSize: 12, radius: 14,
          });
        }
      }

      // Single-slot replaceable poke callout (zero text stacking during fast tapping!)
      if (pokeCallout.timer > 0) {
        const sc = 1 + Math.sin(pokeCallout.pop * Math.PI) * 0.18;
        const alpha = Math.min(1, pokeCallout.timer * 3.4);
        const riseY = pokeCallout.y - (1 - pokeCallout.timer / 0.68) * 14;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `900 ${pokeCallout.size}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
        const halfW = ctx.measureText(pokeCallout.text).width * sc * 0.5 + 12;
        const drawX = Math.max(halfW, Math.min(width - halfW, pokeCallout.x));
        ctx.translate(drawX, riseY);
        ctx.scale(sc, sc);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 6;
        ctx.strokeStyle = 'rgba(15,23,42,0.86)';
        ctx.strokeText(pokeCallout.text, 0, 0);
        ctx.fillStyle = pokeCallout.color;
        ctx.fillText(pokeCallout.text, 0, 0);
        ctx.restore();
      }

      // Visual Belly Tap Cue right on Eggy's belly center + concise bottom gesture bar!
      if (hintAlpha > 0.05) {
        const eg = stage.projectEggyScreen(width, height);
        const bellyX = eg.x;
        const bellyY = eg.y + eg.r * 0.08;
        ctx.save();

        // Two animated expanding concentric tap ripples on Eggy's belly
        for (let k = 0; k < 2; k++) {
          const ph = (t * 1.65 + k * 0.5) % 1;
          const rr = 14 + ph * Math.max(38, eg.r * 0.72);
          ctx.globalAlpha = hintAlpha * (1 - ph) * 0.9;
          ctx.strokeStyle = k === 0 ? '#FFD43B' : '#FFFFFF';
          ctx.lineWidth = 3.2 - ph * 1.6;
          ctx.beginPath();
          ctx.arc(bellyX, bellyY, rr, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Soft glowing belly bullseye ring
        const corePulse = 1 + Math.sin(t * 7.2) * 0.12;
        ctx.globalAlpha = hintAlpha * 0.88;
        ctx.fillStyle = 'rgba(255, 212, 59, 0.24)';
        ctx.beginPath();
        ctx.arc(bellyX, bellyY, 16 * corePulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Bouncing 👆 hand poking right onto Eggy's belly!
        const pokeOffset = Math.max(0, Math.sin(t * 6.6)) * 11;
        ctx.globalAlpha = hintAlpha * 0.98;
        ctx.font = '900 32px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(15, 23, 42, 0.55)';
        ctx.shadowBlur = 8;
        ctx.fillText('👆', bellyX + 6, bellyY + 20 + pokeOffset);
        ctx.shadowBlur = 0;

        // Crisp floating micro-tag right beneath the bouncing hand
        const tagY = Math.min(stripY - 54, bellyY + 48 + pokeOffset * 0.45);
        drawBadge(ctx, bellyX, tagY, '狂戳捏大!', {
          bg: 'rgba(15, 23, 42, 0.84)',
          color: '#FEF08A',
          border: '#FFD43B',
          fontSize: 12.5,
          h: 25,
          padX: 11,
        });

        ctx.globalAlpha = hintAlpha * 0.92;
        drawBadge(ctx, width / 2, stripY - 22, '👆 戳肚皮长大 · 长按压扁 · 拉扯撞墙进化6阶!', {
          bg: 'rgba(15,23,42,0.66)', color: '#FFFFFF', fontSize: 12.5, h: 27, padX: 12,
        });
        ctx.restore();
      }

      // =====================================================================
      // Bottom Row A: 6-Color Eggy Palette Strip
      // =====================================================================
      const stripW = skinDots[skinDots.length - 1].cx - skinDots[0].cx + 48;
      const stripX = width / 2 - stripW / 2;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.46)';
      roundRectPath(ctx, stripX, stripY, stripW, 40, 20);
      ctx.fill();

      for (const d of skinDots) {
        const skin = EGGY_SKINS[d.id];
        const active = stage.currentSkin.id === d.id;
        ctx.save();
        if (active) {
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(d.cx, d.cy, d.r + 3.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = skin.body;
        ctx.beginPath();
        ctx.arc(d.cx, d.cy, active ? d.r : d.r - 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.arc(d.cx - 4.5, d.cy - 4.5, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // =====================================================================
      // Bottom Row B: 3 Playful 3D Sculpt & Toy Buttons
      // =====================================================================
      for (const b of toyBtns) {
        let icon = b.icon;
        let lbl = b.label;
        let bg = '#FFFFFF';
        let bgBot = '#E2E8F0';
        let textCol = '#1E293B';
        let borderCol = 'rgba(15,23,42,0.18)';

        if (b.id === 'pump') {
          if (stage.evoStage === 6) {
            icon = '🎈';
            lbl = '超载爆彩星';
            bg = '#FFD43B';
            bgBot = '#F59E0B';
            textCol = '#1E1B4B';
            borderCol = '#FEF08A';
          } else {
            bg = '#E0F7FF';
            bgBot = '#BAE6FD';
            textCol = '#0F172A';
            borderCol = '#38BDF8';
          }
        } else if (b.id === 'morph') {
          const m = stage.currentMorph;
          icon = m.icon;
          lbl = m.btnLabel;
          if (m.id !== 'normal') {
            bg = '#FF85B8';
            bgBot = '#EC4899';
            textCol = '#FFFFFF';
            borderCol = '#FFE3F1';
          }
        } else if (b.id === 'candy_fish') {
          if (stage.shellRemaining > 0) {
            icon = '🐟';
            lbl = `拍碎(${stage.shellRemaining})`;
            bg = '#F59E0B';
            bgBot = '#D97706';
            textCol = '#FFFFFF';
            borderCol = '#FEF08A';
          } else if (nextFishTurn) {
            icon = '🐟';
            lbl = '拍咸鱼';
            bg = '#FEF3C7';
            bgBot = '#FDE68A';
            textCol = '#1E293B';
            borderCol = '#F59E0B';
          } else {
            icon = '🍬';
            lbl = '裹脆皮';
          }
        }

        drawPillButton(ctx, b.rect, lbl, {
          icon, bg, bgBottom: bgBot, text: textCol,
          border: borderCol, fontSize: 13.5, radius: 17,
        });
      }

      // Top-right sound button
      soundRect = drawSoundButton(ctx, width - 32, safe.top + 22, audio.muted);

      juice.draw(ctx);
      ctx.restore();

      // Optional Verdict Result Card
      if (showResult) {
        const v = getVerdict();
        const sid = stage.currentSkin.id;
        const pose = sid === 'green' ? 'happy' : 'pose';
        const bestForm = EVO_FORMS[maxUnlockedStage - 1];
        resultBtns = drawResultCard(ctx, width, height, {
          title: '🏆 6阶进化鉴定',
          scoreText: `Lv.${maxUnlockedStage} ${bestForm.icon}`,
          badge: `✨ ${v.title} · 已捏${totalActions}下`,
          subtitle: v.sub,
          img: assets.getEggy(sid, pose),
          accent: '#FFD43B',
          btnLabel: '继续捏蛋',
          extraBtnLabel: '重新养成小蛋',
        });
      }
    },
  };
}
