import * as THREE from 'three';
import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  createJuice, drawBadge, drawPillButton, drawResultCard,
  drawSoundButton, hitRect, roundRectPath,
} from '../../../shared/canvas-ui.js';
import { createEggyStage, EGGY_SKINS, SKIN_ORDER } from '../eggy3d.js';

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  // Preload Eggy sprites for the optional verdict card!
  assets.preload(SKIN_ORDER.map((id) => ['eggies', id === 'green' ? 'green_happy' : id === 'red' ? 'red_cheer' : `${id}_pose`]));

  const stage = createEggyStage(progress.selectedEggy || 'yellow');
  const juice = createJuice();

  let w = 390, h = 844;
  let t = 0;

  // Decompression & playful stats
  let meter = 0; // 0..100
  let level = 0;
  let totalActions = progress.squishes || 0;
  let pokeCount = 0;
  let squashCount = 0;
  let flingCount = 0;
  let slapCount = 0;
  let crackCount = 0;
  let danceTime = 0;
  let showResult = false;
  let resultBtns = { btnRect: null, extraRect: null };
  let hintAlpha = 1;
  let noteTimer = 0;
  let overloadSparkTimer = 0;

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
  let counterRect = { x: 0, y: 0, w: 180, h: 32 };
  let badgeBtnRect = { x: 0, y: 0, w: 114, h: 32 };
  let skinDots = [];
  let toyBtns = [];

  function computeHudRowRects(width, safeTop) {
    const rowY = safeTop + 54;
    const rowH = 32;
    const btnW = 114;
    const gap = 8;
    const cW = Math.min(182, Math.max(150, width - btnW - gap - 32));
    const totalRowW = cW + gap + btnW;
    const startRowX = Math.round(width / 2 - totalRowW / 2);
    counterRect = { x: startRowX, y: rowY, w: cW, h: rowH };
    badgeBtnRect = { x: startRowX + cW + gap, y: rowY, w: btnW, h: rowH };
  }

  function addMeter(amount, cx = w * 0.5, cy = h * 0.45, isPoke = false) {
    totalActions++;
    progress.squishes = totalActions;
    const gain = (isPoke && stage.overloadTier >= 3) ? amount * 2 : amount;
    meter += gain;
    while (meter >= 100) {
      meter -= 100;
      level++;
      stage.triggerOverload(level);
      juice.addShake(15);
      if (level === 1) {
        audio.play('boing', 0.88, 1.24);
        audio.play('giggle', 0.82, 1.16);
        audio.play('win', 0.65, 1.06);
        juice.burst(w * 0.5, h * 0.38, 34, ['#FF85B8', '#FFD43B', '#4CC9F0', '#FFFFFF'], 360, 8.5);
        juice.ring(w * 0.5, h * 0.44, 155, '#FF85B8');
        juice.floatText(w * 0.5, h * 0.27, '🎈 Lv.1 充气巨蛋态!', '#FF85B8', 28);
      } else if (level === 2) {
        audio.play('combo', 0.9, 1.16);
        audio.play('firework', 0.82);
        audio.play('win', 0.65, 1.1);
        juice.burst(w * 0.5, h * 0.38, 40, ['#FFD43B', '#FF7EB6', '#4CC9F0', '#8CE99A', '#C084FC', '#FFFFFF'], 400, 9);
        juice.ring(w * 0.5, h * 0.44, 165, '#4CC9F0');
        juice.floatText(w * 0.5, h * 0.27, '💃 Lv.2 狂欢乱舞态!', '#4CC9F0', 28);
      } else {
        audio.play('firework', 0.92);
        audio.play('win', 0.85, 1.14);
        audio.play('coin', 0.82, 1.2);
        juice.burst(w * 0.5, h * 0.38, 46, ['#FFD43B', '#FDE047', '#F59E0B', '#FFFFFF'], 430, 9.5);
        juice.ring(w * 0.5, h * 0.44, 175, '#FFD43B');
        juice.floatText(w * 0.5, h * 0.27, '👑 传说黄金果冻蛋觉醒!', '#FFD43B', 28);
      }
    }
    void cx; void cy;
  }

  function screenToWorldDelta(dxPx, dyPx) {
    // Approximate mapping at z=0 plane for our FOV=38 camera
    const factor = 5.4 / Math.max(360, h);
    return { dx: dxPx * factor, dy: -dyPx * factor };
  }

  function getVerdict() {
    if (slapCount >= 4 && slapCount >= crackCount) {
      return { title: '咸鱼连拍狂魔', badge: `🐟 狂拍 ${slapCount} 次`, sub: '蛋仔头顶星星已转成风火轮!' };
    }
    if (crackCount >= 2) {
      return { title: '脆皮糖衣粉碎机', badge: `🔨 敲碎 ${crackCount} 层脆皮`, sub: '咔嚓解压手感直接拉满!' };
    }
    if (danceTime >= 6) {
      return { title: '蛋仔岛蹦迪领舞', badge: `🎧 蹦迪 ${Math.round(danceTime)} 秒`, sub: '戴上耳机谁都不爱，节奏感拉满!' };
    }
    if (flingCount >= 4) {
      return { title: '弹力甩蛋大师', badge: `🌀 甩墙 ${flingCount} 次`, sub: '撞墙回弹超Q弹，蛋仔已晕头转向!' };
    }
    if (squashCount >= 3) {
      return { title: '绝世揉面宗师', badge: `🥞 压扁 ${squashCount} 次`, sub: '一秒压成蛋饼，弹飞天花板!' };
    }
    return { title: '治愈揉蛋手艺人', badge: `🫧 狂捏 ${totalActions} 下`, sub: '今天份压力已全部揉进蛋仔肚皮!' };
  }

  function computeLayout() {
    const safe = bridge.getSafeRect();
    const bottomY = Math.min(h - 22, safe.bottom);

    // 3 toy buttons at bottom
    const toyY = bottomY - 62;
    const toyGap = 10;
    const availW = Math.min(360, w - 28);
    const btnW = (availW - toyGap * 2) / 3;
    const startBtnX = w / 2 - availW / 2;
    toyBtns = [
      { id: 'fish', icon: '🐟', label: '拍咸鱼', rect: { x: startBtnX, y: toyY, w: btnW, h: 56 } },
      { id: 'shell', icon: '🔨', label: '敲脆皮', rect: { x: startBtnX + btnW + toyGap, y: toyY, w: btnW, h: 56 } },
      { id: 'disco', icon: '🎧', label: '戴耳机', rect: { x: startBtnX + (btnW + toyGap) * 2, y: toyY, w: btnW, h: 56 } },
    ];

    // 6 Eggy color dot strip directly above toy buttons
    const dotY = toyY - 38;
    const dotStep = Math.min(48, (availW - 20) / SKIN_ORDER.length);
    const dotStartX = w / 2 - ((SKIN_ORDER.length - 1) * dotStep) / 2;
    skinDots = SKIN_ORDER.map((id, i) => ({
      id,
      cx: dotStartX + i * dotStep,
      cy: dotY,
      r: 17,
      rect: { x: dotStartX + i * dotStep - 22, y: dotY - 22, w: 44, h: 44 },
    }));

    // Side-by-side non-overlapping sub-badge + Verdict button below meter
    computeHudRowRects(w, safe.top);
  }

  function handleToy(id) {
    hintAlpha = 0;
    if (id === 'fish') {
      slapCount++;
      audio.play('click', 0.5);
      stage.triggerFishSlap(() => {
        audio.play('fish_slap', 0.92, 0.96 + Math.random() * 0.12);
        juice.addShake(15);
        juice.burst(w * 0.5, h * 0.44, 24, ['#FFD43B', '#FFFFFF', '#94A3B8', '#FF595E'], 320, 8);
        juice.ring(w * 0.5, h * 0.44, 120, '#FFD43B');
        juice.floatText(w * 0.5, h * 0.34, '啪!! 晕了!', '#FFD43B', 30);
        addMeter(16);
      });
    } else if (id === 'shell') {
      if (stage.shellRemaining > 0) {
        // Also crack a chunk if tapped directly on button while coated!
        const res = stage.crackShell(new THREE.Vector3(0, 0, 1.2), 7);
        audio.play('crack', 0.88, 0.95 + Math.random() * 0.18);
        juice.addShake(9);
        juice.burst(w * 0.5, h * 0.45, 18, ['#F59E0B', '#FDE68A', '#FFFFFF'], 290, 7);
        if (res.remaining === 0) {
          crackCount++;
          audio.play('combo', 0.85, 1.15);
          juice.floatText(w * 0.5, h * 0.34, '脆皮全碎!! 爽!', '#FDE68A', 28);
          addMeter(24);
        } else {
          juice.floatText(w * 0.5, h * 0.38, '咔嚓!', '#FDE68A', 26);
          addMeter(8);
        }
      } else {
        stage.buildCrispyShell();
        audio.play('pop', 0.8, 0.85);
        juice.ring(w * 0.5, h * 0.45, 110, '#F59E0B');
        juice.floatText(w * 0.5, h * 0.34, '裹上糖衣脆皮! 狂点敲碎!', '#FDE68A', 22);
      }
    } else if (id === 'disco') {
      const on = stage.toggleHeadphones();
      audio.play(on ? 'combo' : 'pop', 0.82, on ? 1.1 : 0.85);
      juice.ring(w * 0.5, h * 0.42, 115, '#38BDF8');
      juice.floatText(w * 0.5, h * 0.32, on ? '🎧 电音蹦迪开麦!' : '摘下耳机', '#38BDF8', 24);
      if (on) addMeter(12);
    }
  }

  function resetStats() {
    meter = 0;
    level = 0;
    totalActions = 0;
    pokeCount = 0;
    squashCount = 0;
    flingCount = 0;
    slapCount = 0;
    crackCount = 0;
    danceTime = 0;
    showResult = false;
    stage.clearOverload();
    stage.clearShell();
    if (stage.headphonesOn) stage.toggleHeadphones();
    juice.clear();
  }

  return {
    layout(width, height) {
      w = width;
      h = height;
      stage.resize(w, h);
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
      if (hintAlpha > 0 && totalActions > 0) hintAlpha = Math.max(0, hintAlpha - dt * 1.4);

      if (activePtr !== null && mode !== 'drag') {
        pressTime += dt;
        if (pressTime > 0.2) {
          mode = 'hold';
          stage.setHoldSquash(true, pressTime - 0.2);
        }
      }

      if (stage.headphonesOn) {
        danceTime += dt;
        noteTimer -= dt;
        if (noteTimer <= 0) {
          noteTimer = 0.46;
          const beatStep = Math.floor(danceTime / 0.46);
          const notes = ['♪', '♫', '♬', '✨'];
          const nx = w * (0.28 + Math.random() * 0.44);
          const ny = h * (0.30 + Math.random() * 0.16);
          juice.floatText(nx, ny, notes[beatStep % notes.length], '#38BDF8', 24);
          audio.play(beatStep % 2 === 0 ? 'pop' : 'click', 0.36, beatStep % 4 === 0 ? 1.18 : 0.94);
        }
      }

      // Active Overload Mode ambient sparkles!
      if (stage.overloadTimer > 0) {
        overloadSparkTimer -= dt;
        if (stage.overloadTier === 2 && overloadSparkTimer <= 0) {
          overloadSparkTimer = 0.11;
          const ang = Math.random() * Math.PI * 2;
          const sx = w * 0.5 + Math.cos(ang) * (70 + Math.random() * 48);
          const sy = h * 0.46 + Math.sin(ang) * (80 + Math.random() * 52);
          juice.burst(sx, sy, 4, ['#FF7EB6', '#FFD43B', '#4CC9F0', '#8CE99A', '#C084FC', '#FFFFFF'], 175, 5.5);
        } else if (stage.overloadTier >= 3 && overloadSparkTimer <= 0) {
          overloadSparkTimer = 0.20;
          const ang = Math.random() * Math.PI * 2;
          const sx = w * 0.5 + Math.cos(ang) * (75 + Math.random() * 45);
          const sy = h * 0.46 + Math.sin(ang) * (85 + Math.random() * 45);
          juice.burst(sx, sy, 3, ['#FFD43B', '#FDE047', '#FFFFFF'], 150, 5.5);
        }
      }

      stage.update(dt, (_wall, speed) => {
        audio.play(speed > 5 ? 'boing' : 'squish', Math.min(0.9, 0.45 + speed * 0.06), 0.9 + Math.random() * 0.2);
        juice.addShake(Math.min(13, speed * 1.4));
        juice.burst(w * 0.5, h * 0.46, 12, ['#FFFFFF', stage.currentSkin.body, '#FFD43B'], 240, 6);
        addMeter(7);
      });
      juice.update(dt);
    },
    render3D(renderer) {
      stage.render(renderer);
    },
    pointer(type, pt) {
      if (type === 'pointerdown') {
        audio.unlock();

        // Sound button always accessible
        if (hitRect(pt, soundRect)) {
          audio.toggleMute();
          audio.play('click', 0.5);
          return;
        }

        // Result verdict overlay handling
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

        // Optional Verdict button (clickable once >= 5 actions or Lv >= 1)
        if ((level >= 1 || totalActions >= 5) && hitRect(pt, badgeBtnRect)) {
          audio.play('win', 0.72);
          showResult = true;
          return;
        }

        // 6 Eggy skin dots
        for (const d of skinDots) {
          if (hitRect(pt, d.rect)) {
            progress.selectedEggy = d.id;
            stage.setSkin(d.id);
            audio.play('pop', 0.72, 1.05);
            juice.ring(d.cx, d.cy, 36, EGGY_SKINS[d.id].body);
            juice.floatText(w / 2, h * 0.29, `切换 ${EGGY_SKINS[d.id].name}!`, '#FFFFFF', 22);
            return;
          }
        }

        // 3 Toy buttons
        for (const b of toyBtns) {
          if (hitRect(pt, b.rect)) {
            handleToy(b.id);
            return;
          }
        }

        // Direct 3D Eggy raycast interaction!
        const res = stage.raycastBody(pt.ndcX, pt.ndcY);
        const distCenter = Math.hypot(pt.x - w * 0.5, pt.y - h * 0.48);
        if (res.hit || distCenter < Math.min(w, h) * 0.34) {
          activePtr = pt.id;
          startX = lastX = pt.x;
          startY = lastY = pt.y;
          vxPx = 0;
          vyPx = 0;
          pressTime = 0;
          mode = 'press';
          lastRubTime = t - 0.1;
          startHitLocal = res.hit
            ? res.localPt
            : new THREE.Vector3(((pt.x - w * 0.5) / (w * 0.25)) * 0.85, -((pt.y - h * 0.48) / (h * 0.22)) * 0.85, 0.95);

          // Immediate crisp shell crack on tap if crispy shell is active!
          if (stage.shellRemaining > 0) {
            const cr = stage.crackShell(startHitLocal, 5);
            stage.pokeAt(startHitLocal, 0.32);
            audio.play('crack', 0.9, 0.92 + Math.random() * 0.25);
            juice.addShake(8);
            juice.burst(pt.x, pt.y, 18, ['#F59E0B', '#FEF08A', '#FFFFFF'], 280, 7);
            juice.ring(pt.x, pt.y, 66, '#F59E0B');
            if (cr.remaining === 0) {
              crackCount++;
              audio.play('combo', 0.85, 1.15);
              stage.setExpression('wink', 1.0);
              juice.floatText(pt.x, pt.y - 30, '脆皮全碎!! 咔嚓爽!', '#FEF08A', 28);
              addMeter(25, pt.x, pt.y, true);
            } else {
              stage.setExpression('angry', 0.45);
              juice.floatText(pt.x, pt.y - 26, `咔嚓! 剩${cr.remaining}片`, '#FEF08A', 22);
              addMeter(7, pt.x, pt.y, true);
            }
            activePtr = null;
            mode = 'none';
            return;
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

        if (mode !== 'drag' && Math.hypot(dx, dy) > 20) {
          mode = 'drag';
          stage.setHoldSquash(false);
        }
        if (mode === 'drag') {
          const wd = screenToWorldDelta(dx, dy);
          stage.setDragPull(wd.dx, wd.dy);

          // Continuous Finger-Rubbing ASMR Jelly Micro-Ripples every ~0.16s!
          if (t - lastRubTime >= 0.16 && Math.hypot(stepX, stepY) > 1.2) {
            const rubHit = stage.raycastBody(pt.ndcX, pt.ndcY);
            const distFromEggy = Math.hypot(pt.x - (w * 0.5 + wd.dx * 75), pt.y - (h * 0.48 - wd.dy * 75));
            if (rubHit.hit || distFromEggy < Math.min(w, h) * 0.36) {
              lastRubTime = t;
              rubTicks++;
              const rubLocal = rubHit.hit
                ? rubHit.localPt
                : new THREE.Vector3(
                    Math.max(-0.92, Math.min(0.92, ((pt.x - w * 0.5) / (w * 0.26)) - stage.eggyRoot.position.x * 0.55)),
                    Math.max(-0.92, Math.min(0.92, -((pt.y - h * 0.48) / (h * 0.22)) - stage.eggyRoot.position.y * 0.5)),
                    0.94
                  );
              stage.pokeAt(rubLocal, 0.23, { micro: true });
              audio.play('squish', 0.38, 1.04 + (rubTicks % 5) * 0.05);
              juice.ring(pt.x, pt.y, 38, stage.overloadTier >= 3 ? '#FFD43B' : '#FFFFFF');
              juice.burst(pt.x, pt.y, 4, ['#FFFFFF', stage.currentSkin.belly, '#FFD43B'], 135, 4.5);
              addMeter(2, pt.x, pt.y, true);
            }
          }
        }
      } else if ((type === 'pointerup' || type === 'pointercancel') && activePtr === pt.id) {
        if (mode === 'press') {
          // Quick Tap / Poke right on exact 3D spot!
          pokeCount++;
          stage.pokeAt(startHitLocal, 0.46);
          if (stage.overloadTier === 1) {
            // Lv.1 Inflated Giant Eggy: high-pitched boing + giggle pokes!
            audio.play('boing', 0.84, 1.30 + (pokeCount % 4) * 0.05);
            audio.play('giggle', 0.72, 1.18);
          } else {
            const sfx = stage.headphonesOn ? 'combo' : (pokeCount % 3 === 0 ? 'giggle' : pokeCount % 2 === 0 ? 'squish' : 'pop');
            audio.play(sfx, 0.82, 0.92 + (pokeCount % 6) * 0.05);
            if (stage.overloadTier >= 3) audio.play('coin', 0.45, 1.25);
          }
          juice.burst(pt.x, pt.y, 14, ['#FF7EB6', '#FFD43B', '#FFFFFF', stage.currentSkin.body], 250, 7);
          juice.ring(pt.x, pt.y, 64, stage.overloadTier >= 3 ? '#FFD43B' : '#FFFFFF');
          const words = ['好软~', 'Q弹!', '咕叽!', '捏一下♡', 'Duang!'];
          const word = stage.overloadTier >= 3 ? `${words[pokeCount % words.length]} ×2!` : words[pokeCount % words.length];
          juice.floatText(pt.x, pt.y - 26, word, stage.overloadTier >= 3 ? '#FFD43B' : '#FFF59D', 24);
          addMeter(6, pt.x, pt.y, true);
        } else if (mode === 'hold') {
          // Release Pancake Hold -> Super Bounce!
          squashCount++;
          stage.releaseBounce(pressTime - 0.2);
          audio.play('boing', 0.9, 0.92 + Math.min(0.3, pressTime * 0.2));
          juice.addShake(10);
          juice.burst(w * 0.5, h * 0.55, 22, ['#FFD43B', '#FFFFFF', stage.currentSkin.body], 310, 8);
          juice.ring(w * 0.5, h * 0.55, 115, '#FFFFFF');
          juice.floatText(w * 0.5, h * 0.36, '弹飞!! Boing~', '#FFD43B', 28);
          addMeter(12);
        } else if (mode === 'drag') {
          // Elastic Fling off screen walls!
          const wv = screenToWorldDelta(vxPx * 0.65, vyPx * 0.65);
          const pull = screenToWorldDelta(startX - pt.x, startY - pt.y);
          const fx = Math.abs(wv.dx) > 1.8 ? wv.dx : pull.dx * 5.2;
          const fy = Math.abs(wv.dy) > 1.8 ? wv.dy : pull.dy * 5.2;
          stage.fling(fx, fy);
          if (Math.hypot(fx, fy) > 2.0) {
            flingCount++;
            audio.play('boing', 0.82, 1.08);
            juice.floatText(pt.x, pt.y - 24, '咻——!', '#4CC9F0', 25);
            addMeter(10);
          } else {
            audio.play('squish', 0.55, 1.12);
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
      juice.applyShake(ctx);

      // Top Decompression Meter Bar
      const barW = Math.min(220, width - 124);
      const barH = 26;
      const barX = width / 2 - barW / 2;
      const barY = safe.top + 14;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
      roundRectPath(ctx, barX - 4, barY - 4, barW + 8, barH + 8, 17);
      ctx.fill();

      const fillW = Math.max(12, (barW * Math.min(100, meter)) / 100);
      const mGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
      mGrad.addColorStop(0, '#FF7EB6');
      mGrad.addColorStop(0.5, '#FFD43B');
      mGrad.addColorStop(1, '#4CC9F0');
      ctx.fillStyle = mGrad;
      roundRectPath(ctx, barX, barY, fillW, barH, 13);
      ctx.fill();

      ctx.strokeStyle = stage.overloadTimer > 0 ? '#FFD43B' : 'rgba(255,255,255,0.45)';
      ctx.lineWidth = stage.overloadTimer > 0 ? 2.5 : 2;
      roundRectPath(ctx, barX - 4, barY - 4, barW + 8, barH + 8, 17);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 13px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(15,23,42,0.8)';
      const meterLabel = level > 0 ? `解压 Lv.${level} · ${Math.round(meter)}%` : `解压值 ${Math.round(meter)}%`;
      ctx.strokeText(meterLabel, width / 2, barY + barH / 2 + 1);
      ctx.fillText(meterLabel, width / 2, barY + barH / 2 + 1);

      // Row 2: Clean non-overlapping sub-badge & "🏆 鉴定手劲" pill button
      const unlockedVerdict = level >= 1 || totalActions >= 5;
      const countLabel = `已狂捏 ${totalActions} 下 · ${stage.currentSkin.name}`;
      if (!unlockedVerdict) {
        drawBadge(ctx, width / 2, counterRect.y + counterRect.h / 2, countLabel, {
          bg: 'rgba(15,23,42,0.54)', color: '#FFF8DB', fontSize: 13, h: 28, padX: 13,
        });
      } else {
        // Left pill: fixed bounded counter box
        ctx.save();
        ctx.fillStyle = 'rgba(15,23,42,0.56)';
        roundRectPath(ctx, counterRect.x, counterRect.y, counterRect.w, counterRect.h, counterRect.h / 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.24)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#FFF8DB';
        ctx.font = '800 12.5px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(countLabel, counterRect.x + counterRect.w / 2, counterRect.y + counterRect.h / 2 + 0.5, counterRect.w - 16);
        ctx.restore();

        // Right pill: clickable Verdict button with gentle pulse
        const pulse = level >= 1 ? 1 + Math.sin(t * 6) * 0.035 : 1;
        ctx.save();
        ctx.translate(badgeBtnRect.x + badgeBtnRect.w / 2, badgeBtnRect.y + badgeBtnRect.h / 2);
        ctx.scale(pulse, pulse);
        ctx.translate(-(badgeBtnRect.x + badgeBtnRect.w / 2), -(badgeBtnRect.y + badgeBtnRect.h / 2));
        drawPillButton(ctx, badgeBtnRect, '鉴定手劲', {
          icon: '🏆', bg: '#FFD43B', bgBottom: '#F59E0B', text: '#1E1B4B', fontSize: 13, radius: 16,
        });
        ctx.restore();
      }

      // Row 3: Sleek glowing Active Overload Mode pill while Overload is active!
      if (stage.overloadTimer > 0) {
        const rem = stage.overloadTimer.toFixed(1);
        let ovText = `🎈 充气巨蛋态 · ${rem}s`;
        let ovBg = 'rgba(190, 24, 93, 0.84)';
        let ovBorder = '#F9A8D4';
        let ovColor = '#FFF1F2';
        if (stage.overloadTier === 2) {
          ovText = `💃 狂欢乱舞态 · ${rem}s`;
          ovBg = 'rgba(3, 105, 161, 0.86)';
          ovBorder = '#7DD3FC';
          ovColor = '#F0F9FF';
        } else if (stage.overloadTier >= 3) {
          ovText = `👑 黄金果冻传说态 (解压×2) · ${rem}s`;
          ovBg = 'rgba(146, 64, 14, 0.90)';
          ovBorder = '#FDE047';
          ovColor = '#FEF9C3';
        }
        const ovCy = counterRect.y + counterRect.h + 18;
        const glowPulse = 1 + Math.sin(t * 9) * 0.03;
        ctx.save();
        ctx.translate(width / 2, ovCy);
        ctx.scale(glowPulse, glowPulse);
        ctx.shadowColor = ovBorder;
        ctx.shadowBlur = 12;
        drawBadge(ctx, 0, 0, ovText, {
          bg: ovBg, color: ovColor, border: ovBorder, fontSize: 12.5, h: 27, padX: 13,
        });
        ctx.restore();
      }

      // First-second non-intrusive visual gesture cue
      if (hintAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = hintAlpha * 0.9;
        drawBadge(ctx, width / 2, height * 0.72, '点戳 · 长按压扁 · 揉肚皮/甩墙', {
          bg: 'rgba(15,23,42,0.62)', color: '#FFFFFF', fontSize: 14, h: 32,
        });
        ctx.restore();
      }

      // 6 Eggy Color Dot Strip
      const stripW = skinDots[skinDots.length - 1].cx - skinDots[0].cx + 52;
      const stripX = width / 2 - stripW / 2;
      const stripY = skinDots[0].cy - 24;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      roundRectPath(ctx, stripX, stripY, stripW, 48, 24);
      ctx.fill();

      for (const d of skinDots) {
        const skin = EGGY_SKINS[d.id];
        const active = stage.currentSkin.id === d.id;
        ctx.save();
        if (active) {
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(d.cx, d.cy, d.r + 4, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = skin.body;
        ctx.beginPath();
        ctx.arc(d.cx, d.cy, active ? d.r : d.r - 2, 0, Math.PI * 2);
        ctx.fill();
        // Cute specular dot
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.arc(d.cx - 5, d.cy - 5, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3 Iconic Toy Buttons
      for (const b of toyBtns) {
        const isShellActive = b.id === 'shell' && stage.shellRemaining > 0;
        const isDiscoActive = b.id === 'disco' && stage.headphonesOn;
        const bg = isDiscoActive ? '#38BDF8' : isShellActive ? '#F59E0B' : '#FFFFFF';
        const bgBot = isDiscoActive ? '#0284C7' : isShellActive ? '#D97706' : '#E2E8F0';
        const textCol = (isDiscoActive || isShellActive) ? '#FFFFFF' : '#1E293B';
        const lbl = isShellActive ? `敲碎(${stage.shellRemaining})` : isDiscoActive ? '蹦迪中' : b.label;
        drawPillButton(ctx, b.rect, lbl, {
          icon: b.icon, bg, bgBottom: bgBot, text: textCol,
          border: (isDiscoActive || isShellActive) ? '#FFFBEB' : 'rgba(15,23,42,0.18)',
          fontSize: 15, radius: 18,
        });
      }

      // Top-right sound button
      soundRect = drawSoundButton(ctx, width - 34, safe.top + 28, audio.muted);

      juice.draw(ctx);
      ctx.restore();

      // Optional Verdict Result Card
      if (showResult) {
        const v = getVerdict();
        const sid = stage.currentSkin.id;
        const pose = sid === 'green' ? 'happy' : sid === 'red' ? 'pose' : 'pose';
        resultBtns = drawResultCard(ctx, width, height, {
          title: '🏆 蛋仔手劲鉴定',
          scoreText: `${totalActions} 捏`,
          badge: `✨ ${v.title}`,
          subtitle: v.sub,
          img: assets.getEggy(sid, pose),
          accent: '#FFD43B',
          btnLabel: '继续狂捏',
          extraBtnLabel: '重置解压计数',
        });
      }
    },
  };
}
