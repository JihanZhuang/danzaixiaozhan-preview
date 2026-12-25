import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  createJuice,
  drawBadge,
  drawCachedBg,
  drawFeedFingerCue,
  drawFeedTrialBar,
  drawPillButton,
  drawSprite,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  assets.preload([
    ['eggies', 'green_sleep'],
    ['eggies', 'red_std'],
    ['eggies', 'yellow_pose'],
    ['eggies', 'pink_pose'],
    ['props', 'prop_fish'],
  ]);

  const juice = createJuice();
  let viewW = 390;
  let viewH = 844;
  let t = 0;
  let taps = 0;
  let entering = false;
  let dreamBurstTimer = 0; // >0 = 1.4s demo of Eggy closing eyes, blowing snot bubble & floating into starry dream!
  let smashedAlarm = null;
  let ctaRect = { x: 70, y: 610, w: 250, h: 62 };

  function getLayout(w, h) {
    const safe = bridge.getSafeRect();
    const cx = w * 0.5;
    const ctaH = 62;
    const idealCtaY = Math.round(h * 0.78 - ctaH * 0.5);
    const ctaY = Math.round(Math.min(safe.bottom - ctaH - 8, idealCtaY));
    const safeCtaW = bridge.getSymSafeWidth(ctaY + ctaH * 0.5, 16);
    const bw = Math.min(268, Math.max(184, safeCtaW - 8));
    ctaRect = { x: Math.round(cx - bw * 0.5), y: ctaY, w: bw, h: ctaH };

    const titleY = safe.top + 24;
    const subY = safe.top + 59;
    const trialY = ctaRect.y - 22;
    const arenaTop = subY + 24;
    const arenaBot = trialY - 18;
    const arenaSymW = bridge.getSymSafeWidth((arenaTop + arenaBot) * 0.5, 16);
    const cardW = Math.min(286, Math.max(206, arenaSymW - 6));
    const cardH = Math.max(180, arenaBot - arenaTop);

    return {
      safe,
      cx,
      titleY,
      subY,
      trialY,
      box: { x: Math.round(cx - cardW * 0.5), y: arenaTop, w: cardW, h: cardH },
    };
  }

  return {
    playable() { return true; },
    layout(w, h) {
      viewW = w;
      viewH = h;
      getLayout(w, h);
    },
    update(dt) {
      t += dt;
      if (dreamBurstTimer > 0) {
        dreamBurstTimer = Math.max(0, dreamBurstTimer - dt);
      }
      if (smashedAlarm) {
        smashedAlarm.life -= dt;
        smashedAlarm.x += smashedAlarm.vx * dt;
        smashedAlarm.y += smashedAlarm.vy * dt;
        smashedAlarm.vy += 450 * dt;
        smashedAlarm.rot += 11 * dt;
        if (smashedAlarm.life <= 0) smashedAlarm = null;
      }
      juice.update(dt);
    },
    pointer(type, pt) {
      // Strictly independent single-tap in Feed per Douyin container spec!
      if (type !== 'pointerdown') return;
      audio.unlock();
      const m = getLayout(viewW, viewH);

      if (hitRect(pt, ctaRect)) {
        if (entering) return;
        entering = true;
        audio.play('win', 0.72);
        bridge.enterDetail();
        setTimeout(() => { entering = false; }, 600);
        return;
      }

      // Single-tap Feed preview: trigger a dreamy 1.4s Deep-Sleep Float + Sheep Catch + Alarm Smash!
      taps++;
      progress.feedTaps = taps;
      dreamBurstTimer = 1.45;
      audio.play('boing', 0.68, 1.05);
      audio.playCombo('pop', taps, 0.72);

      const box = m.box;
      const alarmX = box.x + box.w * 0.74;
      const alarmY = box.y + box.h * 0.42;
      smashedAlarm = { x: alarmX, y: alarmY, vx: 260, vy: -320, rot: 0, life: 0.75 };

      juice.punch(7, 0, -1, 0.018);
      juice.ring(box.x + box.w * 0.34, box.y + box.h * 0.42, 74, '#67E8F9');
      juice.burst(alarmX, alarmY, 15, ['#FDE047', '#67E8F9', '#F472B6', '#FFFFFF'], 240, 6);
      const msgs = ['🫧 闭眼吹泡入深梦! ×3', '🐑 梦游吃绵羊蛋 +280!', '🐟 死睡霸体撞碎闹钟!'];
      juice.floatText(m.cx, box.y + box.h * 0.28, msgs[(taps - 1) % msgs.length], '#FEF08A', 21);
    },
    draw(ctx, w, h) {
      const m = getLayout(w, h);
      const { box, cx } = m;
      const sleepingDemo = dreamBurstTimer > 0 || (Math.sin(t * 1.9) > -0.15 && taps === 0);

      drawCachedBg(ctx, w, h, '#060A1F', '#1A1347', '#0F1A42');

      ctx.save();
      juice.applyShake(ctx, w, h);

      // Dream Window Frame
      ctx.fillStyle = sleepingDemo ? 'rgba(9, 14, 40, 0.90)' : 'rgba(20, 27, 64, 0.88)';
      roundRectPath(ctx, box.x, box.y, box.w, box.h, 24);
      ctx.fill();
      ctx.strokeStyle = sleepingDemo ? '#38BDF8' : '#818CF8';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Upper Deep-Dream Zone Band inside preview card
      ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
      roundRectPath(ctx, box.x + 6, box.y + 6, box.w - 12, Math.round(box.h * 0.44), 18);
      ctx.fill();
      ctx.fillStyle = '#A5F3FC';
      ctx.font = '800 11px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('🌌 高空深睡区 ×5倍美梦', box.x + 14, box.y + 22);

      // Crescent Moon, Twinkling Stars & Sweet-Dream Aurora Ribbon inside box
      for (let i = 0; i < 10; i++) {
        const sx = box.x + 20 + ((i * 47) % Math.max(120, box.w - 40));
        const sy = box.y + 34 + ((i * 31) % Math.max(90, Math.round(box.h * 0.58)));
        const sa = 0.35 + 0.55 * Math.abs(Math.sin(t * 2.6 + i));
        ctx.fillStyle = `rgba(254, 249, 195, ${sa.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.4 + (i % 2) * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 22;
      ctx.beginPath();
      for (let sx = box.x + 14; sx <= box.x + box.w - 14; sx += 18) {
        const sy = box.y + box.h * 0.34 + Math.sin(sx * 0.022 + t * 2.2) * 18;
        if (sx === box.x + 14) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.42)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(box.x + box.w - 30, box.y + 28, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0B1334';
      ctx.beginPath();
      ctx.arc(box.x + box.w - 24, box.y + 24, 11, 0, Math.PI * 2);
      ctx.fill();

      // Bottom Cloud Mattress inside preview card
      const mattressY = box.y + box.h - 36;
      ctx.fillStyle = '#6366F1';
      roundRectPath(ctx, box.x + 10, mattressY, box.w - 20, 26, 13);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      roundRectPath(ctx, box.x + 22, mattressY - 6, 72, 16, 8);
      ctx.fill();

      // Floating Sheep-Eggy & Golden Stars arc
      const sheepX = box.x + box.w * 0.62;
      const sheepY = box.y + box.h * 0.28 + Math.sin(t * 3.8) * 6;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      for (let a = 0; a < 6; a++) {
        const ang = (a / 6) * Math.PI * 2 + t * 1.6;
        ctx.beginPath();
        ctx.arc(sheepX + Math.cos(ang) * 12, sheepY + Math.sin(ang) * 10, 8.5, 0, Math.PI * 2);
        ctx.fill();
      }
      drawSprite(ctx, assets.getEggy('yellow', 'pose'), sheepX, sheepY + 1, 32, 32);

      // Buzzing 06:30 Alarm Clock obstacle
      if (!smashedAlarm) {
        const ax = box.x + box.w * 0.77 + Math.sin(t * 24) * 2.2;
        const ay = box.y + box.h * 0.56;
        ctx.fillStyle = '#FF4D6D';
        ctx.beginPath();
        ctx.arc(ax, ay, 21, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FECDD3';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.font = '700 20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⏰', ax, ay + 1);
        drawBadge(ctx, ax, ay - 28, '夺命闹钟', {
          bg: 'rgba(15,23,42,0.88)',
          color: '#FECDD3',
          border: '#FF4D6D',
          fontSize: 10,
          padX: 6,
          h: 18,
        });
      } else {
        ctx.save();
        ctx.translate(smashedAlarm.x, smashedAlarm.y);
        ctx.rotate(smashedAlarm.rot);
        ctx.font = '700 22px system-ui, sans-serif';
        ctx.fillText('⏰', 0, 0);
        ctx.restore();
      }

      // Hero Eggy rising into Deep Dream with inflating Snot Bubble!
      const floatFrac = dreamBurstTimer > 0
        ? 0.85
        : (0.45 + 0.38 * Math.sin(t * 2.1));
      const eggX = box.x + box.w * 0.31;
      const eggY = mattressY - 16 - floatFrac * (box.h * 0.48);

      if (dreamBurstTimer > 0) {
        drawSprite(ctx, assets.getProp('prop_fish'), eggX + 2, eggY + 16, 74, 44, { rot: 0.08 });
      }
      drawSprite(
        ctx,
        sleepingDemo ? assets.getEggy('green', 'sleep') : assets.getEggy('red', 'std'),
        eggX,
        eggY,
        68,
        68,
        { shadow: true },
      );

      if (sleepingDemo) {
        const br = 14 + floatFrac * 12 + Math.sin(t * 6) * 2;
        const bx = eggX + 24;
        const by = eggY - 12;
        ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(bx - br * 0.32, by - br * 0.32, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      if (taps === 0) {
        drawFeedFingerCue(ctx, eggX + 18, eggY + 4, t, '点我试吹泡升入深梦!');
      }

      // Headline, Sub-badge, Trial Bar & Custom CTA Button
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const headMaxW = bridge.getSymSafeWidth(m.titleY, 14);
      ctx.font = '900 25px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(6, 10, 31, 0.94)';
      ctx.strokeText('蛋仔睡觉大法：你能睡穿几层梦？', cx, m.titleY, headMaxW);
      ctx.fillStyle = '#FEF08A';
      ctx.fillText('蛋仔睡觉大法：你能睡穿几层梦？', cx, m.titleY, headMaxW);

      drawBadge(ctx, cx, m.subY, '闭眼吹泡升入高倍深梦 · 翻身躲开夺命闹钟!', {
        bg: 'rgba(15, 23, 42, 0.88)',
        color: '#67E8F9',
        border: 'rgba(56, 189, 248, 0.65)',
        fontSize: 12.5,
        h: 29,
        maxWidth: bridge.getSymSafeWidth(m.subY, 14),
      });

      drawFeedTrialBar(ctx, cx, m.trialY, taps, 3, {
        idleText: '👆 点画面试玩深睡升空吃绵羊蛋',
        progressPrefix: '🫧 深睡爽感',
        doneText: '👑 睡神觉醒! 进详情体验长按控梦',
        maxWidth: Math.min(276, bridge.getSymSafeWidth(m.trialY, 16)),
      });

      const ctaPulse = 1 + Math.sin(t * 5.2) * 0.026;
      ctx.save();
      ctx.translate(cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(ctaPulse, ctaPulse);
      ctx.translate(-cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '潜入无尽梦境开睡', {
        icon: '🌙',
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#111827',
        fontSize: 20,
        shimmer: t,
      });
      ctx.restore();

      juice.draw(ctx);
      ctx.restore();
    },
    cancel() {},
  };
}
