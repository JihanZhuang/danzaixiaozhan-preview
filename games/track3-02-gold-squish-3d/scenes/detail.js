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
  let unlockedSet = new Set();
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

  function triggerCrackFeedback(pt, res) {
    const total = res.totalChunks || 12;
    const broken = total - (res.intactCount ?? 0);
    if (res.shatteredAll) {
      crackedEggs++;
      coins += 288;
      const pal = stage.getCurrentPalette();
      unlockedSet.add(pal.id);
      activeFortune = FORTUNE_SLIPS[(crackedEggs - 1) % FORTUNE_SLIPS.length];
      fortunePop = 1;
      audio.play('win', 0.85);
      audio.play('firework', 0.8);
      audio.play('giggle', 0.72, 1.05);
      juice.addShake(14);
      juice.burst(width * 0.5, height * 0.45, 34, ['#FFD43B', '#FF595E', '#FFF3BF', '#FF922B', '#4CC9F0'], 360, 8);
      juice.ring(width * 0.5, height * 0.48, 150, '#FFD43B');
      juice.floatText(width * 0.5, height * 0.34, `🎊 ${pal.name} 驾到! +288🪙`, '#FFD43B', 26);
    } else if (res.cracked > 0) {
      const gain = 28 * res.cracked;
      coins += gain;
      const pitch = 0.88 + (broken / total) * 0.45;
      audio.play('crack', 0.82, pitch);
      audio.play('coin', 0.65, 0.96 + (broken / total) * 0.3);
      juice.addShake(7);
      juice.burst(pt.x, pt.y, 16, ['#FFD43B', '#FFF3BF', '#F59E0B'], 260, 6);
      juice.ring(pt.x, pt.y, 74, '#FFD43B');
      juice.floatText(pt.x, pt.y - 24, `咔嚓! +${gain}🪙`, '#FFD43B', 24);
    } else if (res.freeSquish) {
      coins += 8;
      audio.play('squish', 0.72, 0.92 + Math.random() * 0.28);
      if ((progress.squishes || 0) % 2 === 0) {
        audio.play('giggle', 0.56, 0.98 + Math.random() * 0.18);
      }
      juice.ring(pt.x, pt.y, 58, '#FFF3BF');
      const words = ['好Q弹!', '捏出好运!', '软乎乎~', '财气+8!'];
      juice.floatText(pt.x, pt.y - 20, words[Math.floor(Math.random() * words.length)], '#FFF3BF', 22);
    }
  }

  return {
    playable() { return true; },
    layout(w, h) {
      updateLayout(w, h);
    },
    restart() {
      coins = 0;
      crackedEggs = 0;
      unlockedSet.clear();
      activeFortune = null;
      stage.wrapNewEgg(0);
      juice.clear();
    },
    update(dt) {
      t += dt;
      stage.update(dt, false);
      juice.update(dt);
      if (fortunePop > 0) fortunePop = Math.max(0, fortunePop - dt * 3.5);
      if (fishSwing > 0) fishSwing = Math.max(0, fishSwing - dt * 3.2);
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
          const pal = stage.wrapNewEgg();
          audio.play('boing', 0.78);
          juice.burst(width * 0.5, height * 0.48, 22, ['#FFD43B', '#FFF3BF', '#FF922B'], 300, 7);
          juice.floatText(width * 0.5, height * 0.36, `🧧 新金蛋封装! 猜猜是谁?`, '#FFD43B', 22);
          return;
        }
        if (hitRect(pt, fishBtn)) {
          fishSwing = 1;
          coins += 88;
          stage.slapWithFish();
          audio.play('fish_slap', 0.85);
          audio.play('coin', 0.78, 1.12);
          juice.addShake(13);
          juice.burst(width * 0.5, height * 0.48, 24, ['#FFD43B', '#4CC9F0', '#FFF3BF'], 320, 7);
          juice.ring(width * 0.5, height * 0.48, 125, '#FFD43B');
          juice.floatText(width * 0.5, height * 0.36, '🐟 咸鱼送福! +88🪙', '#FFD43B', 26);
          return;
        }

        pointerDown = true;
        lastRubTime = t;
        progress.squishes = (progress.squishes || 0) + 1;
        const res = stage.hitInteract(pt.ndcX, pt.ndcY, false);
        if (res.hit) triggerCrackFeedback(pt, res);
      } else if (type === 'pointermove') {
        if (!pointerDown) return;
        // Rubbing across the golden egg cracks/squishes smoothly!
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

      ctx.save();
      // Festive thin corner frame lines
      ctx.strokeStyle = 'rgba(255,212,59,0.35)';
      ctx.lineWidth = 2;
      const m = 10;
      const L = 22;
      ctx.beginPath();
      ctx.moveTo(m, m + L); ctx.lineTo(m, m); ctx.lineTo(m + L, m);
      ctx.moveTo(w - m - L, m); ctx.lineTo(w - m, m); ctx.lineTo(w - m, m + L);
      ctx.moveTo(m, h - m - L); ctx.lineTo(m, h - m); ctx.lineTo(m + L, h - m);
      ctx.moveTo(w - m - L, h - m); ctx.lineTo(w - m, h - m); ctx.lineTo(w - m, h - m - L);
      ctx.stroke();

      // Top HUD: Coin counter + unlocked progress + sound button
      drawBadge(ctx, safe.left + 72, safe.top + 22, `🪙 ${coins.toLocaleString()}`, {
        bg: 'rgba(66,5,13,0.72)',
        color: '#FFD43B',
        border: '#FFD43B',
        fontSize: 18,
        h: 36,
      });
      drawBadge(ctx, safe.left + 198, safe.top + 22, `🧧 图鉴 ${unlockedSet.size}/${EGGY_3D_PALETTE.length}`, {
        bg: 'rgba(66,5,13,0.65)',
        color: '#FFF3BF',
        border: 'rgba(255,212,59,0.55)',
        fontSize: 14,
        h: 32,
      });
      soundRect = drawSoundButton(ctx, safe.right - 22, safe.top + 22, audio.muted);

      // Shell Integrity Bar (while golden shell is still intact) OR Fortune Slip Banner (once cracked!)
      if (intact > 0) {
        const barW = Math.min(264, safe.width - 40);
        const barH = 16;
        const bx = (w - barW) / 2;
        const by = safe.top + 66;

        ctx.fillStyle = 'rgba(43,4,9,0.72)';
        roundRectPath(ctx, bx, by, barW, barH, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,212,59,0.65)';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        if (pct > 0) {
          const fillG = ctx.createLinearGradient(bx, by, bx + barW, by);
          fillG.addColorStop(0, '#FF922B');
          fillG.addColorStop(1, '#FFD43B');
          ctx.fillStyle = fillG;
          roundRectPath(ctx, bx + 2, by + 2, Math.max(10, (barW - 4) * (pct / 100)), barH - 4, 6);
          ctx.fill();
        }

        ctx.fillStyle = '#FFF3BF';
        ctx.font = '900 15px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`狂敲 / 狂搓碎金壳 ${pct}% · 爆出财神蛋!`, w / 2, by + barH + 18);
      } else if (activeFortune) {
        // Festive New Year Fortune Slip banner at top-upper area (leaves center 3D Eggy fully visible & squishable!)
        const cardW = Math.min(safe.width - 18, 336);
        const cardH = 104;
        const cx = (w - cardW) / 2;
        const cy = safe.top + 54;
        const popScale = 1 + Math.sin(fortunePop * Math.PI) * 0.14;

        ctx.save();
        ctx.translate(w / 2, cy + cardH / 2);
        ctx.scale(popScale, popScale);
        ctx.translate(-w / 2, -(cy + cardH / 2));

        const cg = ctx.createLinearGradient(cx, cy, cx, cy + cardH);
        cg.addColorStop(0, 'rgba(185, 28, 28, 0.94)');
        cg.addColorStop(1, 'rgba(105, 8, 20, 0.94)');
        ctx.fillStyle = cg;
        roundRectPath(ctx, cx, cy, cardW, cardH, 18);
        ctx.fill();
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Inner gold border
        ctx.strokeStyle = 'rgba(255,212,59,0.45)';
        ctx.lineWidth = 1.2;
        roundRectPath(ctx, cx + 6, cy + 6, cardW - 12, cardH - 12, 13);
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFD43B';
        ctx.font = '900 23px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
        ctx.fillText(`【${activeFortune.rank}】${activeFortune.pun}`, w / 2, cy + 36);

        ctx.fillStyle = '#FFF3BF';
        ctx.font = '700 14px "PingFang SC", system-ui, sans-serif';
        ctx.fillText(`${pal.name} 送福 · ${activeFortune.sub}`, w / 2, cy + 72);
        ctx.restore();

        // Hint above buttons showing free squish is live!
        ctx.fillStyle = 'rgba(255,243,191,0.88)';
        ctx.font = '700 14px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('✨ 可以继续狂捏软萌3D蛋仔，或再敲一只新金蛋!', w / 2, newEggBtn.y - 16);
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
