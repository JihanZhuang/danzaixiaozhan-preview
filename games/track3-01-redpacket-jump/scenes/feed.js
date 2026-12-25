import { createAssetBank } from '../../../shared/assets.js';
import { createAudio } from '../../../shared/audio.js';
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

function drawCaishenCrown(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  for (const s of [-1, 1]) {
    ctx.fillStyle = '#FFD43B';
    roundRectPath(ctx, s > 0 ? 16 : -40, -4, 24, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.ellipse(s * 38, -1, 12, 7, s * -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  const g = ctx.createLinearGradient(0, -22, 0, 8);
  g.addColorStop(0, '#FF595E');
  g.addColorStop(1, '#9B0A1A');
  ctx.beginPath();
  ctx.arc(0, 2, 22, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = '#9B0A1A';
  ctx.fill();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#FFD43B';
  ctx.beginPath();
  ctx.ellipse(0, -3, 11, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFF9DB';
  ctx.beginPath();
  ctx.arc(0, -6, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGoldIngot(ctx, x, y, r, shimmer = 0) {
  ctx.save();
  ctx.translate(x, y);

  // Opaque-hex + globalAlpha golden aura (zero translucent CanvasGradient -> C2D-06 immune!)
  ctx.save();
  ctx.fillStyle = '#FFE066';
  ctx.globalAlpha = 0.14;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.26;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const dg = ctx.createRadialGradient(-r * 0.15, -r * 0.38, 2, 0, -r * 0.22, r * 0.55);
  dg.addColorStop(0, '#FFFDF0');
  dg.addColorStop(0.5, '#FFD43B');
  dg.addColorStop(1, '#B45309');
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.24, r * 0.48, r * 0.34, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#D97706';
  ctx.fill();
  ctx.fillStyle = dg;
  ctx.fill();

  const bg = ctx.createLinearGradient(0, -r * 0.35, 0, r * 0.56);
  bg.addColorStop(0, '#FFF3BF');
  bg.addColorStop(0.45, '#FFD43B');
  bg.addColorStop(1, '#B45309');
  ctx.beginPath();
  ctx.moveTo(-r * 1.05, -r * 0.26);
  ctx.quadraticCurveTo(-r * 0.55, -r * 0.02, 0, -r * 0.04);
  ctx.quadraticCurveTo(r * 0.55, -r * 0.02, r * 1.05, -r * 0.26);
  ctx.quadraticCurveTo(r * 0.86, r * 0.56, 0, r * 0.56);
  ctx.quadraticCurveTo(-r * 0.86, r * 0.56, -r * 1.05, -r * 0.26);
  ctx.closePath();
  ctx.fillStyle = '#B45309';
  ctx.fill();
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = '#FFF9DB';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.fillStyle = '#92400E';
  ctx.font = `900 ${Math.max(11, Math.round(r * 0.46))}px "PingFang SC", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('福', 0, r * 0.24);

  const tw = 0.55 + 0.45 * Math.sin(shimmer * 4);
  ctx.save();
  ctx.globalAlpha = tw;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-r * 0.48, -r * 0.14, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawTreasurePot(ctx, x, y, r, t) {
  ctx.save();
  ctx.translate(x, y);
  // Overflowing mini ingots at rim
  drawGoldIngot(ctx, -r * 0.42, -r * 0.34, r * 0.36, t);
  drawGoldIngot(ctx, r * 0.42, -r * 0.34, r * 0.36, t + 1);
  drawGoldIngot(ctx, 0, -r * 0.48, r * 0.44, t + 2);

  // Ornate Crimson-Gold Treasure Basin (聚宝盆)
  const pg = ctx.createLinearGradient(0, -r * 0.2, 0, r * 0.65);
  pg.addColorStop(0, '#F59E0B');
  pg.addColorStop(0.45, '#DC2626');
  pg.addColorStop(1, '#7F1D1D');
  ctx.beginPath();
  ctx.moveTo(-r * 0.95, -r * 0.18);
  ctx.lineTo(r * 0.95, -r * 0.18);
  ctx.quadraticCurveTo(r * 0.85, r * 0.62, 0, r * 0.62);
  ctx.quadraticCurveTo(-r * 0.85, r * 0.62, -r * 0.95, -r * 0.18);
  ctx.closePath();
  ctx.fillStyle = '#991B1B';
  ctx.fill();
  ctx.fillStyle = pg;
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#FEF08A';
  ctx.font = '900 13px "PingFang SC", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('聚宝盆', 0, r * 0.24);
  ctx.restore();
}

function drawBlindBoxEgg(ctx, x, y, r, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * 3.4) * 0.08);

  const g = ctx.createRadialGradient(-r * 0.25, -r * 0.3, 3, 0, 0, r * 1.1);
  g.addColorStop(0, '#FFF9DB');
  g.addColorStop(0.45, '#FF7EB6');
  g.addColorStop(1, '#BE185D');
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.88, r * 1.05, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#DB2777';
  ctx.fill();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.fillStyle = '#FFD43B';
  ctx.fillRect(-r * 0.84, -4, r * 1.68, 8);
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9B0A1A';
  ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('吉', 0, 0.5);
  ctx.restore();
}

function drawGoldenClaw(ctx, x, y, angle, openAmt = 0.35) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-angle);

  ctx.fillStyle = '#F59E0B';
  ctx.strokeStyle = '#FFF9DB';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  for (const s of [-1, 1]) {
    ctx.save();
    ctx.rotate(s * (0.22 + openAmt));
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(s * 5, 4);
    ctx.lineTo(s * 18, 17);
    ctx.lineTo(s * 8, 31);
    ctx.stroke();

    ctx.strokeStyle = '#FFF9DB';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function createFeed(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());
  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'pink_pose'],
    ['eggies', 'blue_pose'],
  ]);

  const juice = createJuice();
  let t = 0;
  let bounce = 0;
  let taps = 0;
  let ctaRect = { x: 75, y: 520, w: 240, h: 60 };
  const flyingIngots = [];

  // Single reusable 256x512 offscreen background canvas (<=1024x1024 per C2D-15, allocated once per C2D-17!)
  const stageBgCanvas = typeof document !== 'undefined' && typeof document.createElement === 'function'
    ? document.createElement('canvas')
    : null;
  if (stageBgCanvas) {
    stageBgCanvas.width = 256;
    stageBgCanvas.height = 512;
  }
  let stageBgKey = '';
  let stageBgReady = false;

  function ensureStageBg(w, h, deckY, stageCx) {
    if (!stageBgCanvas || !(w > 0 && h > 0)) return;
    const key = `${Math.round(w)}|${Math.round(h)}|${Math.round(deckY)}|${Math.round(stageCx)}`;
    if (stageBgKey === key && stageBgReady) return;
    const octx = stageBgCanvas.getContext('2d');
    if (!octx) return;
    stageBgKey = key;
    const ow = stageBgCanvas.width;
    const oh = stageBgCanvas.height;
    const oyDeck = Math.max(16, Math.min(oh - 32, (deckY / h) * oh));
    const oxStage = (stageCx / w) * ow;

    // Prime opaque fill alpha to 1.0 before any gradient fill (C2D-06 safe!)
    octx.fillStyle = '#1A0703';
    octx.fillRect(0, 0, ow, oh);

    const skyG = octx.createLinearGradient(0, 0, 0, oyDeck);
    skyG.addColorStop(0, '#4A0610');
    skyG.addColorStop(1, '#8F0E1E');
    octx.fillStyle = '#4A0610';
    octx.fillRect(0, 0, ow, oyDeck);
    octx.fillStyle = skyG;
    octx.fillRect(0, 0, ow, oyDeck);

    const mineG = octx.createLinearGradient(0, oyDeck, 0, oh);
    mineG.addColorStop(0, '#451A03');
    mineG.addColorStop(0.45, '#290E02');
    mineG.addColorStop(1, '#1A0703');
    octx.fillStyle = '#290E02';
    octx.fillRect(0, oyDeck, ow, oh - oyDeck);
    octx.fillStyle = mineG;
    octx.fillRect(0, oyDeck, ow, oh - oyDeck);

    // Warm golden ore spotlight cone using opaque hex + globalAlpha (zero translucent CanvasGradient!)
    octx.save();
    octx.fillStyle = '#FFD43B';
    octx.globalAlpha = 0.08;
    octx.beginPath();
    octx.ellipse(oxStage, oh * 0.50, ow * 0.56, (oh - oyDeck) * 0.48, 0, 0, Math.PI * 2);
    octx.fill();
    octx.globalAlpha = 0.14;
    octx.beginPath();
    octx.ellipse(oxStage, oyDeck + (oh - oyDeck) * 0.28, ow * 0.34, (oh - oyDeck) * 0.30, 0, 0, Math.PI * 2);
    octx.fill();
    octx.restore();

    stageBgReady = true;
  }

  function spawnIngotBurst(cx, cy) {
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI * (0.15 + Math.random() * 0.70);
      const sp = 175 + Math.random() * 210;
      flyingIngots.push({
        x: cx + (Math.random() - 0.5) * 36,
        y: cy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 50,
        r: 7.5 + (i % 3) * 1.6,
        spin: Math.random() * Math.PI * 2,
        vspin: 9 + Math.random() * 6,
        life: 0.9,
      });
    }
  }

  return {
    playable() { return true; },
    layout(w, h) {
      const safe = bridge.getSafeRect();
      const ctaY = Math.min(safe.bottom - 68, h * 0.74);
      const safeW = bridge.getSymSafeWidth(ctaY + 31, 20);
      const bw = Math.min(264, Math.max(180, safeW - 12));
      ctaRect = { x: w * 0.5 - bw * 0.5, y: ctaY, w: bw, h: 60 };
    },
    update(dt) {
      t += dt;
      bounce = Math.max(0, bounce - dt * 2.8);
      for (let i = flyingIngots.length - 1; i >= 0; i--) {
        const c = flyingIngots[i];
        c.life -= dt;
        if (c.life <= 0) {
          flyingIngots.splice(i, 1);
          continue;
        }
        c.vy += 640 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.spin += c.vspin * dt;
      }
      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (hitRect(pt, ctaRect)) {
        audio.play('win', 0.74);
        bridge.enterDetail();
        return;
      }
      taps++;
      progress.feedTaps = taps;
      bounce = 1;
      audio.play('coin', 0.80, 1.05);
      audio.playCombo('combo', taps, 0.74);
      juice.punch(7, 0, 1, 0.018);
      spawnIngotBurst(pt.x, pt.y - 10);
      juice.burst(pt.x, pt.y, 16, ['#FFD43B', '#FFF3BF', '#FF595E', '#34D399'], 260, 6.5);
      juice.ring(pt.x, pt.y, 84, '#FFD43B');
      const labels = ['🪝 抓中聚宝盆 +688!', '✨ 双倍福星大元宝!', '👑 六小只神力拉满!'];
      juice.floatText(pt.x, pt.y - 24, labels[(taps - 1) % labels.length], '#FFD43B', 24);
    },
    draw(ctx, w, h) {
      // Offscreen-baked full-bleed background clear (-28..w+28, -28..h+28) -> 100% immune to C2D-06 & shake seams!
      drawCachedBg(ctx, w, h, '#4A0610', '#1A0703', '#290E02');

      const safe = bridge.getSafeRect();
      const cx = w * 0.5;
      const deckY = safe.top + 174;
      const vaultMidY = deckY + (ctaRect.y - 36 - deckY) * 0.55;
      const rightSafe = bridge.getRightSafeX(vaultMidY, 20);
      const stageCx = Math.min(cx, (20 + rightSafe) * 0.5);

      ensureStageBg(w, h, deckY, stageCx);
      if (stageBgReady && stageBgCanvas) {
        ctx.drawImage(stageBgCanvas, -28, 0, w + 56, h);
      }

      ctx.save();
      juice.applyShake(ctx, w, h);

      // Ornate Golden Treasure Boat Deck (clamped away from right column)
      const deckRight = Math.min(w - 18, rightSafe + 6);
      ctx.fillStyle = '#7F0A17';
      roundRectPath(ctx, 18, deckY - 10, deckRight - 18, 20, 10);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 3;
      ctx.stroke();

      const hop = Math.abs(Math.sin(t * 3.8)) * 6 + (bounce > 0 ? Math.sin(bounce * Math.PI) * 14 : 0);
      drawSprite(ctx, assets.getEggy('pink', 'pose'), Math.max(52, stageCx - 98), deckY - 34 - hop * 0.6, 68, 68, { shadow: true });
      drawSprite(ctx, assets.getEggy('blue', 'pose'), Math.min(rightSafe - 24, stageCx + 96), deckY - 34 - hop * 0.6, 68, 68, { shadow: true });

      const heroX = stageCx - 26;
      const heroY = deckY - 42 - hop;
      drawSprite(ctx, assets.getEggy('yellow', 'pose'), heroX, heroY, 92, 92, { shadow: true });
      drawCaishenCrown(ctx, heroX, heroY - 38, 0.76);

      // Golden Winch Pulley
      const pivotX = stageCx + 14;
      const pivotY = deckY + 2;
      ctx.fillStyle = '#B45309';
      roundRectPath(ctx, pivotX - 18, pivotY - 18, 36, 24, 8);
      ctx.fill();
      ctx.strokeStyle = '#FFF3BF';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Underground Vault Treasures + Center Golden Treasure Pot (聚宝盆)!
      const potX = stageCx;
      const potY = vaultMidY + 22;
      drawTreasurePot(ctx, potX, potY, 44, t);
      drawGoldIngot(ctx, Math.max(48, stageCx - 92), vaultMidY - 14, 24, t + 1.2);
      drawBlindBoxEgg(ctx, Math.min(rightSafe - 26, stageCx + 88), vaultMidY - 8, 23, t);

      // Jade Ruyi Orbs on sides
      for (const [jx, jy, col, rim] of [
        [Math.max(52, stageCx - 86), vaultMidY + 42, '#F59E0B', '#FEF08A'],
        [Math.min(rightSafe - 24, stageCx + 82), vaultMidY + 42, '#10B981', '#A7F3D0'],
      ]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(jx, jy, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = rim;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }

      // Swinging Golden Claw aimed toward Treasure Pot + Live Hook Extension on Tap!
      const angle = bounce > 0 ? Math.atan2(potX - pivotX, potY - pivotY) : Math.sin(t * 2.1) * 0.56;
      const maxReach = Math.max(76, Math.hypot(potX - pivotX, potY - 14 - pivotY));
      const ropeLen = 68 + (bounce > 0 ? Math.sin(bounce * Math.PI) * (maxReach - 68) : 0);
      const clawX = pivotX + Math.sin(angle) * ropeLen;
      const clawY = pivotY + Math.cos(angle) * ropeLen;

      ctx.strokeStyle = 'rgba(255, 243, 191, 0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(clawX, clawY);
      ctx.lineTo(pivotX + Math.sin(angle) * (ropeLen + 115), pivotY + Math.cos(angle) * (ropeLen + 115));
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(clawX, clawY);
      ctx.stroke();
      drawGoldenClaw(ctx, clawX, clawY, angle, bounce > 0.35 ? 0.08 : 0.34);

      if (bounce > 0.45) {
        drawGoldIngot(ctx, clawX + Math.sin(angle) * 20, clawY + Math.cos(angle) * 20, 20, t);
      }

      for (const c of flyingIngots) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, c.life * 1.6));
        ctx.translate(c.x, c.y);
        ctx.scale(Math.max(0.22, Math.abs(Math.cos(c.spin))), 1);
        ctx.fillStyle = '#FFD43B';
        ctx.beginPath();
        ctx.arc(0, 0, c.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFF3BF';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      if (taps === 0) {
        drawFeedFingerCue(ctx, potX + 4, potY - 6, t, '点我立刻出钩');
      }
      ctx.restore();

      // Title, Viral Hook Badge, 3-Tap Trial Bar & Shimmer CTA
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 30px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(43, 9, 8, 0.92)';
      ctx.strokeText('蛋仔抓财神：黄金大抓钩', cx, safe.top + 32, w - 28);
      ctx.fillStyle = '#FFD43B';
      ctx.fillText('蛋仔抓财神：黄金大抓钩', cx, safe.top + 32, w - 28);

      drawBadge(ctx, cx, safe.top + 72, '🪝 黄金大钩正对准聚宝盆! 点一下立刻出钩开抓', {
        bg: 'rgba(43, 9, 8, 0.84)',
        color: '#FFF3BF',
        border: '#FFD43B',
        fontSize: 13.5,
        h: 31,
        maxWidth: bridge.getSymSafeWidth(safe.top + 72, 14),
      });

      drawFeedTrialBar(ctx, cx, ctaRect.y - 20, taps, 3, {
        idleText: '👆 点聚宝盆立刻放钩试抓',
        progressPrefix: '🪝 黄金抓宝',
        doneText: '🔥 手感火热! 点下方进矿洞狂抓珍宝',
        maxWidth: Math.min(268, bridge.getSymSafeWidth(ctaRect.y - 20, 16)),
      });

      const pulse = 1 + Math.sin(t * 5.2) * 0.028;
      ctx.translate(cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '立即出钩抓宝 ▶', {
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#5A0812',
        border: '#FFF3BF',
        fontSize: 21,
        icon: '🪝',
        shimmer: t,
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
