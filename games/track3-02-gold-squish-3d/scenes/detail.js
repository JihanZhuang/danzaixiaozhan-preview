import { createAssetBank } from '../../../shared/assets.js';
import { createAudio } from '../../../shared/audio.js';
import {
  createJuice,
  drawBadge,
  drawPillButton,
  drawSoundButton,
  drawSprite,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';
import {
  createFortuneEggyStage,
  EGGY_3D_PALETTE,
  FORTUNE_SLIPS,
  PRISMATIC_FORTUNE_SLIP,
  SHELL_RARITIES,
} from '../fortune-eggy-3d.js';

export function createDetail(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());
  assets.preload([['props', 'prop_fish']]);

  const stage = createFortuneEggyStage(0);
  const juice = createJuice();

  let width = 390;
  let height = 844;
  let t = 0;

  let coins = 0;
  let crackedEggs = 0;
  let wrapCount = 0;
  let dupStreak = 0;
  const unlockedSet = new Set();
  let grandFinaleUnlocked = false;
  let finaleBannerTimer = 0;
  let finaleFireworkWave = 0;

  let activeFortune = null;
  let fortunePop = 0;

  let pointerDown = false;
  let lastRubTime = 0;
  let fishSwing = 0;

  let soundRect = null;
  let newEggBtn = { x: 0, y: 0, w: 180, h: 56 };
  let fishBtn = { x: 0, y: 0, w: 140, h: 56 };

  function updateLayout(w, h) {
    width = w;
    height = h;
    stage.resize(w, h);
    const safe = bridge.getSafeRect();
    const gap = 12;
    const totalW = Math.min(safe.width - 8, 360);
    const btnY = safe.bottom - 66;
    const leftW = Math.round(totalW * 0.56);
    const rightW = totalW - leftW - gap;
    const startX = (w - totalW) / 2;
    newEggBtn = { x: startX, y: btnY, w: leftW, h: 56 };
    fishBtn = { x: startX + leftW + gap, y: btnY, w: rightW, h: 56 };
  }

  function getTotalCoinMult() {
    const rarity = stage.getCurrentRarity();
    return rarity.mult * (grandFinaleUnlocked ? 2 : 1);
  }

  function rollShellRarity() {
    // Egg #1 starts as Classic Gold; Egg #2 guarantees an exciting rare/prismatic showcase;
    // afterwards: 45% Gold, 35% Emerald Jade (x2), 20% Prismatic Rainbow (x3)!
    if (wrapCount === 1) {
      return Math.random() < 0.38 ? 'prismatic' : 'jade';
    }
    const r = Math.random();
    if (r < 0.20) return 'prismatic';
    if (r < 0.55) return 'jade';
    return 'gold';
  }

  function pickNextEggyIndex() {
    const cur = stage.getEggyIndex();
    const total = EGGY_3D_PALETTE.length;

    if (unlockedSet.size < total) {
      const uncollected = [];
      for (let i = 0; i < total; i++) {
        if (!unlockedSet.has(EGGY_3D_PALETTE[i].id) && i !== cur) {
          uncollected.push(i);
        }
      }
      if (uncollected.length === 0) {
        for (let i = 0; i < total; i++) {
          if (!unlockedSet.has(EGGY_3D_PALETTE[i].id)) uncollected.push(i);
        }
      }
      // 78% smart anti-duplicate bias (100% if previous wrap was a duplicate!) so 5/6 never stalls
      if (uncollected.length > 0 && (dupStreak >= 1 || Math.random() < 0.78)) {
        dupStreak = 0;
        return uncollected[Math.floor(Math.random() * uncollected.length)];
      }
      dupStreak++;
    }

    const others = [];
    for (let i = 0; i < total; i++) {
      if (i !== cur) others.push(i);
    }
    return others[Math.floor(Math.random() * others.length)];
  }

  function triggerGrandFinale() {
    grandFinaleUnlocked = true;
    finaleBannerTimer = 4.4;
    finaleFireworkWave = 3;
    coins += 1888;

    audio.play('win', 0.88);
    audio.play('firework', 0.88);
    audio.play('giggle', 0.82, 1.08);
    audio.play('combo', 0.82, 1.18);

    stage.spawnCoins3D({ x: 0, y: 0.45, z: 0.8 }, 38, 6.2);
    stage.spawnFirework3D({ x: -1.4, y: 1.7, z: -0.6 }, 42, [0xffd43b, 0xf472b6, 0x38bdf8, 0x10b981, 0xfff3bf]);
    stage.spawnFirework3D({ x: 1.4, y: 1.7, z: -0.6 }, 42, [0xffd43b, 0xff595e, 0xfde047, 0xc084fc, 0xffffff]);
    stage.spawnFirework3D({ x: 0, y: 2.15, z: -0.8 }, 48, [0xffd43b, 0xfff3bf, 0xff922b, 0x38bdf8]);

    juice.addShake(20);
    juice.burst(width * 0.25, height * 0.32, 30, ['#FFD43B', '#F472B6', '#38BDF8', '#FFF3BF'], 380, 8);
    juice.burst(width * 0.75, height * 0.30, 30, ['#FFD43B', '#6EE7B7', '#FF595E', '#FFF3BF'], 380, 8);
    juice.burst(width * 0.50, height * 0.42, 38, ['#FFD43B', '#FDE047', '#FF922B', '#FFFFFF'], 420, 9);
    juice.ring(width * 0.5, height * 0.44, 195, '#FFD43B');
    juice.floatText(width * 0.5, height * 0.26, '👑 6/6 全满贯! +1888🪙 · 永久×2加成!', '#FFD43B', 25);
  }

  function triggerCrackFeedback(pt, res) {
    const total = res.totalChunks || 12;
    const broken = total - (res.intactCount ?? 0);
    const rarity = stage.getCurrentRarity();
    const mult = getTotalCoinMult();

    if (res.shatteredAll) {
      crackedEggs++;
      const reward = 288 * mult;
      coins += reward;
      progress.score = coins;

      const pal = stage.getCurrentPalette();
      const wasFull = unlockedSet.size === EGGY_3D_PALETTE.length;
      unlockedSet.add(pal.id);

      activeFortune = rarity.id === 'prismatic'
        ? PRISMATIC_FORTUNE_SLIP
        : FORTUNE_SLIPS[(crackedEggs - 1) % FORTUNE_SLIPS.length];
      fortunePop = 1;

      if (!wasFull && unlockedSet.size === EGGY_3D_PALETTE.length) {
        triggerGrandFinale();
      } else {
        audio.play('win', 0.85);
        audio.play('firework', 0.8);
        audio.play('giggle', 0.72, 1.05);
        juice.addShake(rarity.id === 'prismatic' ? 17 : 14);
        juice.burst(width * 0.5, height * 0.45, 36, rarity.fx2D.concat(['#FF595E']), 370, 8);
        juice.ring(width * 0.5, height * 0.48, 155, rarity.borderColor);
        const multTag = mult > 1 ? ` (×${mult})` : '';
        juice.floatText(width * 0.5, height * 0.34, `🎊 ${pal.name} 驾到! +${reward}🪙${multTag}`, '#FFD43B', 25);
      }
    } else if (res.cracked > 0) {
      const gain = 28 * res.cracked * mult;
      coins += gain;
      progress.score = coins;
      const pitch = Math.min(1.72, 0.88 + rarity.pitchBoost + (broken / total) * 0.45);
      audio.play('crack', 0.82, pitch);
      audio.play('coin', 0.66, Math.min(1.68, 0.96 + rarity.pitchBoost * 0.5 + (broken / total) * 0.3));
      juice.addShake(7);
      juice.burst(pt.x, pt.y, 16, rarity.fx2D, 260, 6);
      juice.ring(pt.x, pt.y, 74, rarity.borderColor);
      juice.floatText(pt.x, pt.y - 24, `咔嚓! +${gain}🪙`, rarity.textColor, 24);
    } else if (res.freeSquish) {
      const gain = 8 * (grandFinaleUnlocked ? 2 : 1);
      coins += gain;
      progress.score = coins;
      audio.play('squish', 0.72, 0.92 + Math.random() * 0.28);
      if ((progress.squishes || 0) % 2 === 0) {
        audio.play('giggle', 0.56, 0.98 + Math.random() * 0.18);
      }
      juice.ring(pt.x, pt.y, 58, '#FFF3BF');
      const words = ['好Q弹!', '捏出好运!', '软乎乎~', `财气+${gain}!`];
      juice.floatText(pt.x, pt.y - 20, words[Math.floor(Math.random() * words.length)], '#FFF3BF', 22);
    }
  }

  let fireworkWaveTimer = 0;

  return {
    playable() { return true; },
    layout(w, h) {
      updateLayout(w, h);
    },
    restart() {
      coins = 0;
      crackedEggs = 0;
      wrapCount = 0;
      dupStreak = 0;
      unlockedSet.clear();
      grandFinaleUnlocked = false;
      finaleBannerTimer = 0;
      finaleFireworkWave = 0;
      activeFortune = null;
      stage.wrapNewEgg(0, 'gold');
      juice.clear();
    },
    update(dt) {
      t += dt;
      stage.update(dt, false);
      juice.update(dt);
      if (fortunePop > 0) fortunePop = Math.max(0, fortunePop - dt * 3.5);
      if (fishSwing > 0) fishSwing = Math.max(0, fishSwing - dt * 3.2);
      if (finaleBannerTimer > 0) finaleBannerTimer = Math.max(0, finaleBannerTimer - dt);

      // Follow-up celebratory firework waves during 6/6 Grand Finale!
      if (finaleFireworkWave > 0) {
        fireworkWaveTimer -= dt;
        if (fireworkWaveTimer <= 0) {
          fireworkWaveTimer = 0.55;
          finaleFireworkWave--;
          const fx = width * (0.22 + Math.random() * 0.56);
          const fy = height * (0.24 + Math.random() * 0.16);
          audio.play('firework', 0.65, 0.95 + Math.random() * 0.25);
          stage.spawnFirework3D(
            { x: (Math.random() - 0.5) * 2.4, y: 1.3 + Math.random() * 0.8, z: -0.7 },
            28,
            [0xffd43b, 0xf472b6, 0x38bdf8, 0x6ee7b7]
          );
          juice.burst(fx, fy, 24, ['#FFD43B', '#F472B6', '#38BDF8', '#6EE7B7', '#FFF3BF'], 320, 7);
          juice.ring(fx, fy, 110, '#FFD43B');
        }
      }
    },
    render3D(renderer) {
      renderer.render(stage.scene, stage.camera);
    },
    pointer(type, pt) {
      if (type === 'pointerdown') {
        audio.unlock();
        if (soundRect && hitRect(pt, soundRect)) {
          audio.toggleMute();
          audio.play('click', 0.6);
          return;
        }
        if (hitRect(pt, newEggBtn)) {
          activeFortune = null;
          wrapCount++;
          const rarityId = rollShellRarity();
          const nextIdx = pickNextEggyIndex();
          stage.wrapNewEgg(nextIdx, rarityId);
          const rarity = SHELL_RARITIES[rarityId];

          audio.play('boing', 0.78, 1.0 + rarity.pitchBoost * 0.5);
          if (rarityId === 'prismatic') {
            audio.play('combo', 0.78, 1.24);
          } else if (rarityId === 'jade') {
            audio.play('coin', 0.72, 1.18);
          }

          juice.burst(width * 0.5, height * 0.48, 26, rarity.fx2D, 320, 7);
          juice.ring(width * 0.5, height * 0.48, 115, rarity.borderColor);
          const callout = rarityId === 'prismatic'
            ? '🌈 欧皇降临! 七彩隐藏蛋 ×3金币!'
            : (rarityId === 'jade' ? '💚 刷出稀有·翡翠玉福蛋 ×2金币!' : '🪙 赤金招财蛋封装! 猜猜是谁?');
          juice.floatText(width * 0.5, height * 0.36, callout, rarity.textColor, 22);
          return;
        }
        if (hitRect(pt, fishBtn)) {
          fishSwing = 1;
          const gain = 88 * (grandFinaleUnlocked ? 2 : 1);
          coins += gain;
          progress.score = coins;
          stage.slapWithFish();
          audio.play('fish_slap', 0.85);
          audio.play('coin', 0.78, 1.12);
          juice.addShake(13);
          juice.burst(width * 0.5, height * 0.48, 24, ['#FFD43B', '#4CC9F0', '#FFF3BF'], 320, 7);
          juice.ring(width * 0.5, height * 0.48, 125, '#FFD43B');
          juice.floatText(width * 0.5, height * 0.36, `🐟 咸鱼送福! +${gain}🪙`, '#FFD43B', 26);
          return;
        }

        pointerDown = true;
        lastRubTime = t;
        progress.squishes = (progress.squishes || 0) + 1;
        const res = stage.hitInteract(pt.ndcX, pt.ndcY, false);
        if (res.hit) triggerCrackFeedback(pt, res);
      } else if (type === 'pointermove') {
        if (!pointerDown) return;
        // Rubbing across the 3D egg cracks/squishes smoothly!
        if (t - lastRubTime >= 0.14) {
          lastRubTime = t;
          const res = stage.hitInteract(pt.ndcX, pt.ndcY, true);
          if (res.hit) triggerCrackFeedback(pt, res);
        }
      } else if (type === 'pointerup' || type === 'pointercancel') {
        pointerDown = false;
      }
    },
    drawHUD(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const intact = stage.getIntactCount();
      const total = stage.getTotalChunks();
      const pct = Math.round(((total - intact) / total) * 100);
      const pal = stage.getCurrentPalette();
      const rarity = stage.getCurrentRarity();

      ctx.save();
      // Festive thin corner frame lines
      ctx.strokeStyle = grandFinaleUnlocked ? 'rgba(255,212,59,0.65)' : 'rgba(255,212,59,0.35)';
      ctx.lineWidth = grandFinaleUnlocked ? 2.6 : 2;
      const m = 10;
      const L = 22;
      ctx.beginPath();
      ctx.moveTo(m, m + L); ctx.lineTo(m, m); ctx.lineTo(m + L, m);
      ctx.moveTo(w - m - L, m); ctx.lineTo(w - m, m); ctx.lineTo(w - m, m + L);
      ctx.moveTo(m, h - m - L); ctx.lineTo(m, h - m); ctx.lineTo(m + L, h - m);
      ctx.moveTo(w - m - L, h - m); ctx.lineTo(w - m, h - m); ctx.lineTo(w - m, h - m - L);
      ctx.stroke();

      // Top HUD: Coin counter + 6/6 Collection progress / Grand Finale Crown + sound button
      drawBadge(ctx, safe.left + 72, safe.top + 22, `🪙 ${coins.toLocaleString()}`, {
        bg: 'rgba(66,5,13,0.78)',
        color: '#FFD43B',
        border: '#FFD43B',
        fontSize: 18,
        h: 36,
      });

      const collectionText = grandFinaleUnlocked
        ? '👑 6/6 大满贯 ×2'
        : `🧧 图鉴 ${unlockedSet.size}/${EGGY_3D_PALETTE.length}`;
      drawBadge(ctx, safe.left + 206, safe.top + 22, collectionText, {
        bg: grandFinaleUnlocked ? 'rgba(217, 119, 6, 0.92)' : 'rgba(66,5,13,0.68)',
        color: grandFinaleUnlocked ? '#FFFBEB' : '#FFF3BF',
        border: grandFinaleUnlocked ? '#FFF3BF' : 'rgba(255,212,59,0.55)',
        fontSize: 13.5,
        h: 32,
      });
      soundRect = drawSoundButton(ctx, safe.right - 22, safe.top + 22, audio.muted);

      // Permanent Golden Grand Finale Crown Ribbon below Top HUD once 6/6 is achieved!
      let topCursorY = safe.top + 56;
      if (grandFinaleUnlocked) {
        const pulse = finaleBannerTimer > 0 ? 1 + Math.sin(t * 9) * 0.04 : 1;
        ctx.save();
        ctx.translate(w / 2, topCursorY);
        ctx.scale(pulse, pulse);
        drawBadge(ctx, 0, 0, '👑 6/6 财神全家福大满贯 · 全场永久×2财神加成!', {
          bg: 'rgba(180, 83, 9, 0.92)',
          color: '#FEF08A',
          border: '#FFFBEB',
          fontSize: 12.5,
          padX: 12,
          h: 26,
        });
        ctx.restore();
        topCursorY += 31;
      } else {
        // Mini 6-Eggy colored collection indicator pips
        const pipGap = 16;
        const startPX = w / 2 - ((EGGY_3D_PALETTE.length - 1) * pipGap) / 2;
        for (let i = 0; i < EGGY_3D_PALETTE.length; i++) {
          const ep = EGGY_3D_PALETTE[i];
          const got = unlockedSet.has(ep.id);
          const px = startPX + i * pipGap;
          ctx.beginPath();
          ctx.arc(px, topCursorY - 4, got ? 5.5 : 4, 0, Math.PI * 2);
          ctx.fillStyle = got ? ep.body : 'rgba(255,255,255,0.18)';
          ctx.fill();
          ctx.strokeStyle = got ? '#FFFBEB' : 'rgba(255,212,59,0.38)';
          ctx.lineWidth = got ? 1.8 : 1;
          ctx.stroke();
        }
        topCursorY += 16;
      }

      // Prominent Shell Rarity Badge + Shell Integrity Bar (while shell intact) OR Fortune Slip Banner (once cracked!)
      if (intact > 0) {
        // Prominent Rarity Badge right above the integrity bar!
        drawBadge(ctx, w / 2, topCursorY + 8, rarity.badge, {
          bg: rarity.bgColor,
          color: rarity.textColor,
          border: rarity.borderColor,
          fontSize: 14.5,
          padX: 14,
          h: 30,
        });

        const barW = Math.min(264, safe.width - 40);
        const barH = 15;
        const bx = (w - barW) / 2;
        const by = topCursorY + 30;

        ctx.fillStyle = 'rgba(43,4,9,0.75)';
        roundRectPath(ctx, bx, by, barW, barH, 8);
        ctx.fill();
        ctx.strokeStyle = rarity.borderColor;
        ctx.lineWidth = 1.8;
        ctx.stroke();

        if (pct > 0) {
          const fillG = ctx.createLinearGradient(bx, by, bx + barW, by);
          fillG.addColorStop(0, rarity.barStart);
          fillG.addColorStop(1, rarity.barEnd);
          ctx.fillStyle = fillG;
          roundRectPath(ctx, bx + 2, by + 2, Math.max(10, (barW - 4) * (pct / 100)), barH - 4, 6);
          ctx.fill();
        }

        ctx.fillStyle = '#FFF3BF';
        ctx.font = '900 14px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const shellLabel = rarity.id === 'jade' ? '翡翠玉壳' : (rarity.id === 'prismatic' ? '七彩宝壳' : '脆皮金壳');
        ctx.fillText(`狂敲 / 狂搓碎${shellLabel} ${pct}% · 爆出财神蛋!`, w / 2, by + barH + 16);
      } else if (activeFortune) {
        const isPrismaticSlip = activeFortune === PRISMATIC_FORTUNE_SLIP;
        const cardW = Math.min(safe.width - 18, 340);
        const cardH = 100;
        const cx = (w - cardW) / 2;
        const cy = topCursorY - 2;
        const popScale = 1 + Math.sin(fortunePop * Math.PI) * 0.14;

        ctx.save();
        ctx.translate(w / 2, cy + cardH / 2);
        ctx.scale(popScale, popScale);
        ctx.translate(-w / 2, -(cy + cardH / 2));

        const cg = ctx.createLinearGradient(cx, cy, cx, cy + cardH);
        if (isPrismaticSlip) {
          cg.addColorStop(0, 'rgba(134, 25, 143, 0.95)');
          cg.addColorStop(0.5, 'rgba(190, 24, 93, 0.95)');
          cg.addColorStop(1, 'rgba(30, 58, 138, 0.95)');
        } else {
          cg.addColorStop(0, 'rgba(185, 28, 28, 0.94)');
          cg.addColorStop(1, 'rgba(105, 8, 20, 0.94)');
        }
        ctx.fillStyle = cg;
        roundRectPath(ctx, cx, cy, cardW, cardH, 18);
        ctx.fill();
        ctx.strokeStyle = isPrismaticSlip ? '#FDE047' : '#FFD43B';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.strokeStyle = isPrismaticSlip ? 'rgba(56, 189, 248, 0.65)' : 'rgba(255,212,59,0.45)';
        ctx.lineWidth = 1.4;
        roundRectPath(ctx, cx + 6, cy + 6, cardW - 12, cardH - 12, 13);
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isPrismaticSlip ? '#FDE047' : '#FFD43B';
        ctx.font = `900 ${isPrismaticSlip ? 21 : 22}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
        ctx.fillText(`【${activeFortune.rank}】${activeFortune.pun}`, w / 2, cy + 35);

        ctx.fillStyle = '#FFF3BF';
        ctx.font = '700 13.5px "PingFang SC", system-ui, sans-serif';
        ctx.fillText(`${pal.name} 送福 · ${activeFortune.sub}`, w / 2, cy + 70);
        ctx.restore();

        ctx.fillStyle = 'rgba(255,243,191,0.9)';
        ctx.font = '700 13.5px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        const hintText = unlockedSet.size < EGGY_3D_PALETTE.length
          ? `✨ 已集齐 ${unlockedSet.size}/6 只财神蛋 · 再敲一只冲大满贯!`
          : '👑 6/6 大满贯达成! 继续狂捏或刷七彩欧皇蛋!';
        ctx.fillText(hintText, w / 2, newEggBtn.y - 16);
      }

      // Animated swinging official salted fish overlay when 咸鱼送福 is tapped
      if (fishSwing > 0) {
        const fishImg = assets.getProp('prop_fish');
        const p = 1 - fishSwing;
        const fx = w * 0.78 - Math.sin(p * Math.PI) * (w * 0.34);
        const fy = h * 0.44 + Math.cos(p * Math.PI) * 30;
        const rot = -0.8 + p * 2.2;
        drawSprite(ctx, fishImg, fx, fy, 150, 150, { rot, alpha: Math.min(1, fishSwing * 2.2) });
      }

      // Bottom Festive Action Buttons
      drawPillButton(ctx, newEggBtn, '再敲一只金蛋', {
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#5A0812',
        border: '#FFF3BF',
        fontSize: 18,
        icon: '🧧',
        radius: 26,
      });

      drawPillButton(ctx, fishBtn, '咸鱼送福', {
        bg: '#EF233C',
        bgBottom: '#9B0A1A',
        text: '#FFF3BF',
        border: '#FFD43B',
        fontSize: 17,
        icon: '🐟',
        radius: 26,
      });

      ctx.restore();
      juice.draw(ctx);
    },
    cancel() {
      pointerDown = false;
    },
  };
}
