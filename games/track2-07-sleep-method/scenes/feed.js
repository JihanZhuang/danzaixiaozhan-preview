import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  drawCachedBg,
  roundRectPath,
  hitRect,
  drawSprite,
  drawPillButton,
  drawBadge,
  drawFeedFingerCue,
  drawFeedTrialBar,
  createJuice,
} from '../../../shared/canvas-ui.js';

const FEED_ASSASSINS = [
  { kind: 'phone', tag: '📱 再刷5分钟!', slapMsg: '🐟 拍飞熬夜手机! 呼噜泡暴涨!' },
  { kind: 'coffee', tag: '🧋 深夜冰美式!', slapMsg: '🐟 打翻冰美式! 困意+999!' },
  { kind: 'bbq', tag: '🍢 灵魂夜宵串!', slapMsg: '👑 秒睡大法大成! 一秒入梦!' },
];

const FEED_STARS = [
  { rx: 0.16, ry: 0.22, r: 2.2, ph: 0.4 },
  { rx: 0.28, ry: 0.18, r: 1.8, ph: 1.7 },
  { rx: 0.76, ry: 0.21, r: 2.4, ph: 2.6 },
  { rx: 0.66, ry: 0.27, r: 1.7, ph: 3.8 },
  { rx: 0.22, ry: 0.34, r: 1.9, ph: 5.1 },
];

function drawBuzzingAssassin(ctx, x, y, kind, t, rot = 0, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  // Pulsing coral warning aura
  const pulse = 0.5 + 0.5 * Math.sin(t * 9.5);
  ctx.fillStyle = `rgba(251, 113, 133, ${0.18 + pulse * 0.14})`;
  ctx.beginPath();
  ctx.arc(0, 0, 32 + pulse * 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(253, 164, 175, 0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (kind === 'phone') {
    const vibX = Math.sin(t * 46) * 2.4;
    const vibRot = Math.sin(t * 38) * 0.11;
    ctx.translate(vibX, 0);
    ctx.rotate(vibRot);

    // Vibration lines
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-22, -4, 9, 2.5, 3.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(22, -4, 9, -0.6, 0.7);
    ctx.stroke();

    // Phone body
    ctx.fillStyle = '#0F172A';
    roundRectPath(ctx, -16, -25, 32, 50, 7);
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Bright addictive video screen
    ctx.fillStyle = '#38BDF8';
    roundRectPath(ctx, -13, -20, 26, 38, 4);
    ctx.fill();
    ctx.fillStyle = '#F472B6';
    roundRectPath(ctx, -10, -14, 20, 12, 3);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    roundRectPath(ctx, -10, 2, 14, 8, 2.5);
    ctx.fill();

    // Red 99+ notification dot
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(14, -22, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('99+', 14, -21.5);
  } else if (kind === 'coffee') {
    // Iced Americano cup
    ctx.strokeStyle = '#22C55E';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(3, -16);
    ctx.lineTo(10, -30);
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    roundRectPath(ctx, -16, -16, 32, 36, 6);
    ctx.fill();
    ctx.fillStyle = '#451A03';
    roundRectPath(ctx, -13.5, -8, 27, 25, 5);
    ctx.fill();
    // Ice cubes
    ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
    roundRectPath(ctx, -9, -4, 8, 8, 2);
    ctx.fill();
    roundRectPath(ctx, 2, -2, 8, 8, 2);
    ctx.fill();
    // Dome lid
    ctx.fillStyle = '#E2E8F0';
    roundRectPath(ctx, -18, -20, 36, 6, 3);
    ctx.fill();
  } else {
    // Sizzling BBQ skewers
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, 18);
    ctx.lineTo(16, -18);
    ctx.stroke();
    const chunks = [
      { dx: -7, dy: 8, c: '#B45309' },
      { dx: 0, dy: 0, c: '#EF4444' },
      { dx: 7, dy: -8, c: '#F59E0B' },
    ];
    for (let i = 0; i < chunks.length; i++) {
      ctx.fillStyle = chunks[i].c;
      ctx.beginPath();
      ctx.arc(chunks[i].dx, chunks[i].dy, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawSnotBubble(ctx, bx, by, radius, t) {
  const wobX = 1 + Math.sin(t * 6.4) * 0.07;
  const wobY = 1 - Math.sin(t * 6.4) * 0.07;
  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(wobX, wobY);

  // Outer translucent dreamy cyan-white bubble
  ctx.fillStyle = 'rgba(186, 230, 253, 0.34)';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // Inner soft rim
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.92)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Pinkish/cyan iridescent sheen arc
  ctx.strokeStyle = 'rgba(244, 114, 182, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(4, radius - 3.5), 0.35, 1.85);
  ctx.stroke();

  // Glossy specular highlight oval
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.beginPath();
  ctx.ellipse(-radius * 0.34, -radius * 0.34, Math.max(2.5, radius * 0.24), Math.max(1.8, radius * 0.14), -0.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(-radius * 0.12, -radius * 0.54, Math.max(1.5, radius * 0.08), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const juice = createJuice();

  assets.preload([
    ['eggies', 'green_sleep'],
    ['eggies', 'yellow_pose'],
    ['props', 'prop_fish'],
  ]);

  let viewW = 390;
  let viewH = 760;
  let t = 0;
  let taps = 0;
  let entering = false;
  let quiltBounce = 0;
  let bubbleBoost = 0;
  let ctaRect = { x: 65, y: 540, w: 260, h: 62 };

  // Flying smacked assassin & Salted-Fish Pillow swing animation
  let slapAnim = 0;
  let flyingOut = null; // { x, y, vx, vy, rot, vrot, kind, life }
  let respawnTimer = 0;
  let assassinIdx = 0;
  const zzzNotes = [
    { phase: 0.0 },
    { phase: 0.34 },
    { phase: 0.68 },
  ];

  function getStageLayout(w, h) {
    const safe = bridge.getSafeRect();
    const cx = w * 0.5;
    const ctaH = 62;
    const ctaY = Math.round(Math.min(safe.bottom - ctaH - 8, h * 0.755));
    const safeCtaW = bridge.getSymSafeWidth(ctaY + ctaH * 0.5, 18);
    const bw = Math.min(268, Math.max(180, safeCtaW - 10));
    ctaRect = { x: Math.round(cx - bw * 0.5), y: ctaY, w: bw, h: ctaH };

    const titleY = safe.top + 28;
    const subY = safe.top + 66;
    const trialY = ctaRect.y - 24;

    const arenaTop = subY + 26;
    const arenaBot = trialY - 22;
    const arenaMidY = (arenaTop + arenaBot) * 0.5;
    const arenaSymW = bridge.getSymSafeWidth(arenaMidY, 18);
    const bedCy = Math.round(arenaTop + (arenaBot - arenaTop) * 0.66);
    const bedW = Math.min(238, Math.max(182, arenaSymW - 18));

    // Buzzing phone hovers above-left/right within symmetric safe width
    const buzzX = cx + Math.min(64, bedW * 0.30);
    const buzzY = Math.round(arenaTop + (arenaBot - arenaTop) * 0.25);

    return {
      safe,
      cx,
      titleY,
      subY,
      trialY,
      arenaTop,
      arenaBot,
      bedCx: cx,
      bedCy,
      bedW,
      buzzX,
      buzzY,
    };
  }

  return {
    playable() { return true; },
    layout(w, h) {
      viewW = w;
      viewH = h;
      getStageLayout(w, h);
    },
    update(dt) {
      t += dt;
      quiltBounce = Math.max(0, quiltBounce - dt * 3.6);
      slapAnim = Math.max(0, slapAnim - dt * 4.2);
      if (respawnTimer > 0) {
        respawnTimer = Math.max(0, respawnTimer - dt);
      }
      if (flyingOut) {
        flyingOut.life -= dt;
        flyingOut.x += flyingOut.vx * dt;
        flyingOut.y += flyingOut.vy * dt;
        flyingOut.vy += 420 * dt;
        flyingOut.rot += flyingOut.vrot * dt;
        if (flyingOut.life <= 0) flyingOut = null;
      }
      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      const m = getStageLayout(viewW, viewH);

      if (hitRect(pt, ctaRect)) {
        if (entering) return;
        entering = true;
        audio.play('win', 0.70);
        bridge.enterDetail();
        setTimeout(() => { entering = false; }, 600);
        return;
      }

      const spec = FEED_ASSASSINS[assassinIdx % FEED_ASSASSINS.length];
      taps++;
      progress.feedTaps = taps;
      quiltBounce = 1.0;
      bubbleBoost = Math.min(22, taps * 6.5);
      slapAnim = 1.0;

      const hitX = respawnTimer <= 0 ? m.buzzX : m.bedCx;
      const hitY = respawnTimer <= 0 ? m.buzzY : m.bedCy - 26;

      if (respawnTimer <= 0) {
        flyingOut = {
          x: m.buzzX,
          y: m.buzzY,
          vx: 270,
          vy: -420,
          rot: 0,
          vrot: 15,
          kind: spec.kind,
          life: 0.7,
        };
        respawnTimer = 0.78;
        assassinIdx++;
        audio.play('fish_slap', 0.82, 1.02);
        audio.playCombo('combo', Math.min(8, taps), 0.72);
      } else {
        audio.playCombo('pop', Math.min(8, taps), 0.76);
        audio.play('boing', 0.52, 1.12);
      }

      juice.punch(8, 0.5, -0.8, 0.018);
      juice.slash(hitX, hitY, -0.45, 86, '#FEF08A', 7, true);
      juice.ring(hitX, hitY, 78, '#FFD43B');
      juice.burst(hitX, hitY, 16, ['#FFD43B', '#38BDF8', '#F472B6', '#FFFFFF'], 240, 6.5);
      juice.floatText(m.cx, hitY - 18, spec.slapMsg, '#FEF08A', 21);
    },
    draw(ctx, w, h) {
      viewW = w;
      viewH = h;
      const m = getStageLayout(w, h);
      const isSunrise = taps >= 3;
      drawCachedBg(
        ctx,
        w,
        h,
        isSunrise ? '#17133A' : '#070C22',
        isSunrise ? '#4C1D95' : '#1E1B4B',
        isSunrise ? '#2A1B5E' : '#111A42'
      );

      // Twinkling midnight stars
      for (let i = 0; i < FEED_STARS.length; i++) {
        const st = FEED_STARS[i];
        const sx = w * st.rx;
        const sy = h * st.ry;
        const tw = 0.45 + 0.55 * Math.sin(t * 3.4 + st.ph);
        ctx.fillStyle = `rgba(254, 240, 138, ${tw * 0.85})`;
        ctx.beginPath();
        ctx.arc(sx, sy, st.r * (0.8 + tw * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      juice.applyShake(ctx, w, h);

      // 1. Cozy Starry Bedroom Window (upper-left of bed within safe width)
      const winW = 86;
      const winH = 82;
      const winX = Math.round(m.bedCx - m.bedW * 0.46);
      const winY = Math.round(m.arenaTop + 6);

      ctx.fillStyle = '#0B1330';
      roundRectPath(ctx, winX, winY, winW, winH, 14);
      ctx.fill();
      ctx.strokeStyle = '#6366F1';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Crescent moon inside window
      const moonX = winX + 34;
      const moonY = winY + 34;
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(moonX, moonY, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0B1330';
      ctx.beginPath();
      ctx.arc(moonX + 6, moonY - 4, 13, 0, Math.PI * 2);
      ctx.fill();

      // Window cross muntins + sill
      ctx.strokeStyle = 'rgba(165, 180, 252, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(winX + winW * 0.5, winY + 3);
      ctx.lineTo(winX + winW * 0.5, winY + winH - 3);
      ctx.moveTo(winX + 3, winY + winH * 0.54);
      ctx.lineTo(winX + winW - 3, winY + winH * 0.54);
      ctx.stroke();

      // Bedside Digital Neon Clock right below/beside window!
      const clockLabels = ['03:00', '04:30', '06:00', '07:00'];
      const clockSub = ['凌晨硬熬', '微醺入梦', '呼呼大睡', '秒睡成仙!'];
      const cIdx = Math.min(3, taps);
      const clkX = winX + 4;
      const clkY = winY + winH + 10;
      ctx.fillStyle = '#0F172A';
      roundRectPath(ctx, clkX, clkY, 78, 36, 9);
      ctx.fill();
      ctx.strokeStyle = cIdx >= 3 ? '#FDE047' : '#38BDF8';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = cIdx >= 3 ? '#FDE047' : '#67E8F9';
      ctx.font = '900 15px "Arial Black", system-ui, sans-serif';
      ctx.fillText(clockLabels[cIdx], clkX + 39, clkY + 13);
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '700 10px "PingFang SC", system-ui, sans-serif';
      ctx.fillText(clockSub[cIdx], clkX + 39, clkY + 27);

      // 2. Plush Cloud Bed + Sleeping Green Eggy + Giant Wobbling Snot Bubble!
      const bx = m.bedCx;
      const by = m.bedCy;
      const bw = m.bedW;
      const breath = Math.sin(t * 2.8);
      const squish = Math.sin(quiltBounce * Math.PI);

      // Soft floor shadow
      ctx.fillStyle = 'rgba(4, 7, 22, 0.45)';
      ctx.beginPath();
      ctx.ellipse(bx, by + 56, bw * 0.50, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pastel wooden/cloud headboard
      ctx.fillStyle = '#4338CA';
      roundRectPath(ctx, bx - bw * 0.48, by - 72, bw * 0.96, 62, 24);
      ctx.fill();
      ctx.strokeStyle = '#A5B4FC';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Fluffy white cloud pillow
      ctx.fillStyle = '#F8FAFC';
      roundRectPath(ctx, bx - bw * 0.34, by - 58, bw * 0.68, 42, 18);
      ctx.fill();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Cozy quilted blanket base
      const qScaleX = 1 + squish * 0.06;
      const qScaleY = 1 - squish * 0.07 + breath * 0.025;
      ctx.save();
      ctx.translate(bx, by + 18);
      ctx.scale(qScaleX, qScaleY);
      ctx.fillStyle = '#6366F1';
      roundRectPath(ctx, -bw * 0.5, -30, bw, 76, 26);
      ctx.fill();
      ctx.fillStyle = '#818CF8';
      roundRectPath(ctx, -bw * 0.48, -28, bw * 0.96, 36, 20);
      ctx.fill();
      // Decorative yellow stars on quilt
      ctx.fillStyle = 'rgba(254, 240, 138, 0.72)';
      ctx.beginPath();
      ctx.arc(-bw * 0.26, 12, 5, 0, Math.PI * 2);
      ctx.arc(0, 18, 6, 0, Math.PI * 2);
      ctx.arc(bw * 0.26, 12, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#E0E7FF';
      ctx.lineWidth = 2.6;
      roundRectPath(ctx, -bw * 0.5, -30, bw, 76, 26);
      ctx.stroke();
      ctx.restore();

      // Sleeping Green Eggy (`green_sleep`) tucked onto pillow & quilt!
      const eggyY = by - 25 - squish * 7 + breath * 2.5;
      drawSprite(ctx, assets.getEggy('green', 'sleep'), bx, eggyY, 146, 126, {
        scaleX: 1 + squish * 0.07,
        scaleY: 1 - squish * 0.06,
        shadow: true,
      });

      // Glossy Inflating Snot Bubble (`呼噜鼻涕泡`) anchored near Eggy's sleeping nose!
      const snotR = 16 + bubbleBoost + breath * 3.2 + squish * 5;
      drawSnotBubble(ctx, bx + 20 + snotR * 0.55, eggyY + 12 - snotR * 0.22, snotR, t);

      // Floating dreamy Zzz notes
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < zzzNotes.length; i++) {
        const zp = (t * 0.45 + zzzNotes[i].phase) % 1;
        const zx = bx - 28 - zp * 22 + Math.sin(zp * 6 + i) * 8;
        const zy = eggyY - 38 - zp * 54;
        const za = zp < 0.2 ? zp / 0.2 : (1 - zp) / 0.8;
        ctx.globalAlpha = Math.max(0, Math.min(1, za * 0.9));
        ctx.font = `900 ${Math.round(14 + zp * 10)}px "Arial Black", system-ui, sans-serif`;
        ctx.fillStyle = '#FEF08A';
        ctx.fillText('Z', zx, zy);
      }
      ctx.restore();

      // 3. Buzzing Midnight Phone / Coffee Assassin + Swinging Salted-Fish Pillow!
      if (respawnTimer <= 0) {
        const spec = FEED_ASSASSINS[assassinIdx % FEED_ASSASSINS.length];
        const hoverY = m.buzzY + Math.sin(t * 4.6) * 5;
        drawBuzzingAssassin(ctx, m.buzzX, hoverY, spec.kind, t);
        drawBadge(ctx, m.buzzX, hoverY - 44, spec.tag, {
          bg: 'rgba(127, 29, 29, 0.92)',
          color: '#FEF08A',
          border: '#FB7185',
          fontSize: 12.5,
          padX: 10,
          h: 24,
          maxWidth: 138,
        });
      }

      if (flyingOut) {
        drawBuzzingAssassin(ctx, flyingOut.x, flyingOut.y, flyingOut.kind, t, flyingOut.rot, 0.9);
      }

      if (slapAnim > 0.01) {
        const p = 1 - slapAnim;
        const swingAng = -1.1 + p * 1.9;
        const fx = m.buzzX - 24 + p * 26;
        const fy = m.buzzY + 12 - Math.sin(p * Math.PI) * 18;
        drawSprite(ctx, assets.getProp('prop_fish'), fx, fy, 118, 118, {
          rot: swingAng,
          alpha: Math.min(1, slapAnim * 1.6),
        });
      }

      if (taps === 0) {
        drawFeedFingerCue(ctx, m.buzzX, m.buzzY + 8, t, '点我拍飞手机!');
      }

      ctx.restore();

      // 4. Top Hook Headline, Sub-badge, Trial Bar & Custom CTA Button
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const headMaxW = bridge.getSymSafeWidth(m.titleY, 14);
      ctx.font = '900 26px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(7, 12, 34, 0.94)';
      ctx.strokeText('凌晨3点？蛋仔一秒睡觉大法!', m.cx, m.titleY, headMaxW);
      ctx.fillStyle = '#FEF08A';
      ctx.fillText('凌晨3点？蛋仔一秒睡觉大法!', m.cx, m.titleY, headMaxW);

      drawBadge(ctx, m.cx, m.subY, '拍被子吹大鼻涕泡 · 一巴掌拍飞熬夜手机!', {
        bg: 'rgba(15, 23, 42, 0.88)',
        color: '#67E8F9',
        border: 'rgba(56, 189, 248, 0.65)',
        fontSize: 13,
        h: 30,
        maxWidth: bridge.getSymSafeWidth(m.subY, 14),
      });

      drawFeedTrialBar(ctx, m.cx, m.trialY, taps, 3, {
        idleText: '👆 点一下拍飞熬夜刺客 · 哄睡蛋仔',
        progressPrefix: '🫧 秒睡爽感',
        doneText: '👑 睡神觉醒! 点下方开启无尽梦境',
        maxWidth: Math.min(276, bridge.getSymSafeWidth(m.trialY, 16)),
      });

      const ctaPulse = 1 + Math.sin(t * 5.2) * 0.028;
      ctx.translate(m.cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(ctaPulse, ctaPulse);
      ctx.translate(-m.cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '开启完整睡觉大法', {
        icon: '🌙',
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#111827',
        fontSize: 20,
        shimmer: t,
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
