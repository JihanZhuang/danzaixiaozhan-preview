import { createAssetBank } from '../../../shared/assets.js';
import { createAudio } from '../../../shared/audio.js';
import {
  createJuice,
  drawBadge,
  drawPillButton,
  drawSprite,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';

function drawCaishenCrown(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Side winged flaps (财神帽翅)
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

  // Crimson velvet Caishen cap
  const g = ctx.createLinearGradient(0, -22, 0, 8);
  g.addColorStop(0, '#FF595E');
  g.addColorStop(1, '#9B0A1A');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 2, 22, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Front mini gold ingot emblem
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

  // Warm radial aura
  const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.45);
  glow.addColorStop(0, 'rgba(255, 224, 102, 0.45)');
  glow.addColorStop(1, 'rgba(255, 180, 0, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // Center golden dome bump
  const dg = ctx.createRadialGradient(-r * 0.15, -r * 0.38, 2, 0, -r * 0.22, r * 0.55);
  dg.addColorStop(0, '#FFFDF0');
  dg.addColorStop(0.5, '#FFD43B');
  dg.addColorStop(1, '#B45309');
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.24, r * 0.48, r * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();

  // Classic boat body (元宝船身)
  const bg = ctx.createLinearGradient(0, -r * 0.35, 0, r * 0.56);
  bg.addColorStop(0, '#FFF3BF');
  bg.addColorStop(0.45, '#FFD43B');
  bg.addColorStop(1, '#B45309');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(-r * 1.05, -r * 0.26);
  ctx.quadraticCurveTo(-r * 0.55, -r * 0.02, 0, -r * 0.04);
  ctx.quadraticCurveTo(r * 0.55, -r * 0.02, r * 1.05, -r * 0.26);
  ctx.quadraticCurveTo(r * 0.86, r * 0.56, 0, r * 0.56);
  ctx.quadraticCurveTo(-r * 0.86, r * 0.56, -r * 1.05, -r * 0.26);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FFF9DB';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Auspicious stamp
  ctx.fillStyle = '#92400E';
  ctx.font = `900 ${Math.max(11, Math.round(r * 0.46))}px "PingFang SC", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('發', 0, r * 0.24);

  // Twinkle star
  const tw = 0.55 + 0.45 * Math.sin(shimmer * 4);
  ctx.fillStyle = `rgba(255,255,255,${tw})`;
  ctx.beginPath();
  ctx.arc(-r * 0.48, -r * 0.14, 3.2, 0, Math.PI * 2);
  ctx.fill();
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
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.88, r * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Festive gold ribbon belt
  ctx.fillStyle = '#FFD43B';
  ctx.fillRect(-r * 0.84, -4, r * 1.68, 8);
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9B0A1A';
  ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('福', 0, 0.5);
  ctx.restore();
}

function drawGoldenClaw(ctx, x, y, angle, openAmt = 0.35) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-angle);

  // Mechanical gold collar hub
  ctx.fillStyle = '#F59E0B';
  ctx.strokeStyle = '#FFF9DB';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Left & Right gleaming golden pincers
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
    ['props', 'prop_fish'],
  ]);

  const juice = createJuice();
  let t = 0;
  let bounce = 0;
  let taps = 0;
  let ctaRect = { x: 0, y: 0, w: 244, h: 64 };
  const flyingCoins = [];

  function spawnCoinBurst(cx, cy) {
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI * (0.15 + Math.random() * 0.70);
      const sp = 175 + Math.random() * 210;
      flyingCoins.push({
        x: cx + (Math.random() - 0.5) * 36,
        y: cy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 50,
        r: 8 + (i % 3) * 1.8,
        spin: Math.random() * Math.PI * 2,
        vspin: 9 + Math.random() * 6,
        life: 0.9,
      });
    }
  }

  return {
    playable() { return true; },
    layout(w, h) {
      const safeW = bridge.getSymSafeWidth(h * 0.75, 22);
      const bw = Math.min(268, Math.max(176, safeW - 14));
      ctaRect = { x: w / 2 - bw / 2, y: h * 0.74, w: bw, h: 64 };
    },
    update(dt) {
      t += dt;
      bounce = Math.max(0, bounce - dt * 3.4);
      for (let i = flyingCoins.length - 1; i >= 0; i--) {
        const c = flyingCoins[i];
        c.life -= dt;
        if (c.life <= 0) {
          flyingCoins.splice(i, 1);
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
      // Strictly independent single-tap preview bounce in Feed
      taps++;
      progress.feedTaps = taps;
      bounce = 1;
      audio.play('coin', 0.78, 1.04);
      audio.play('pop', 0.66, 1.0);
      spawnCoinBurst(pt.x, pt.y - 10);
      juice.burst(pt.x, pt.y, 16, ['#FFD43B', '#FFF3BF', '#FF595E', '#34D399'], 260, 6.5);
      juice.ring(pt.x, pt.y, 80, '#FFD43B');
      juice.floatText(pt.x, pt.y - 24, '🪝 鸿运大元宝!', '#FFD43B', 25);
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();

      // Upper festive palace sky + lower golden mine cavern
      const deckY = safe.top + 178;
      const skyG = ctx.createLinearGradient(0, 0, 0, deckY);
      skyG.addColorStop(0, '#4A0610');
      skyG.addColorStop(1, '#8F0E1E');
      ctx.fillStyle = skyG;
      ctx.fillRect(0, 0, w, deckY);

      const mineG = ctx.createLinearGradient(0, deckY, 0, h);
      mineG.addColorStop(0, '#451A03');
      mineG.addColorStop(0.45, '#290E02');
      mineG.addColorStop(1, '#1A0703');
      ctx.fillStyle = mineG;
      ctx.fillRect(0, deckY, w, h - deckY);

      // Golden cavern light cone from winch
      const cone = ctx.createRadialGradient(w * 0.5, deckY + 20, 14, w * 0.5, h * 0.54, w * 0.62);
      cone.addColorStop(0, 'rgba(255, 212, 59, 0.30)');
      cone.addColorStop(1, 'rgba(255, 212, 59, 0)');
      ctx.fillStyle = cone;
      ctx.fillRect(0, deckY, w, h - deckY);

      // Title & Tagline
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 31px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(43,9,8,0.92)';
      ctx.strokeText('蛋仔抓财神：黄金大抓钩', w / 2, safe.top + 34, w - 28);
      ctx.fillStyle = '#FFD43B';
      ctx.fillText('蛋仔抓财神：黄金大抓钩', w / 2, safe.top + 34, w - 28);

      drawBadge(ctx, w / 2, safe.top + 74, '🪝 瞄准放钩抓大元宝 · 救六小只狂加拉速!', {
        bg: 'rgba(43,9,8,0.74)',
        color: '#FFF3BF',
        border: '#FFD43B',
        fontSize: 13.5,
        h: 30,
      });

      // Ornate Golden Treasure Boat Deck
      ctx.fillStyle = '#7F0A17';
      roundRectPath(ctx, 18, deckY - 10, w - 36, 20, 10);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Cheering side Eggy helpers + Hero Caishen Eggy at winch
      const hop = Math.abs(Math.sin(t * 3.8)) * 7 + (bounce > 0 ? Math.sin(bounce * Math.PI) * 16 : 0);
      drawSprite(ctx, assets.getEggy('pink', 'pose'), w * 0.22, deckY - 34 - hop * 0.6, 72, 72, { shadow: true });
      drawSprite(ctx, assets.getEggy('blue', 'pose'), w * 0.78, deckY - 34 - hop * 0.6, 72, 72, { shadow: true });

      const heroX = w * 0.5 - 32;
      const heroY = deckY - 44 - hop;
      drawSprite(ctx, assets.getEggy('yellow', 'pose'), heroX, heroY, 96, 96, { shadow: true });
      drawCaishenCrown(ctx, heroX, heroY - 40, 0.78);

      // Golden Winch Pulley
      const pivotX = w * 0.5 + 16;
      const pivotY = deckY + 2;
      ctx.fillStyle = '#B45309';
      roundRectPath(ctx, pivotX - 18, pivotY - 18, 36, 24, 8);
      ctx.fill();
      ctx.strokeStyle = '#FFF3BF';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Swinging Golden Claw + Dotted Sightline
      const angle = Math.sin(t * 2.2) * 0.78;
      const ropeLen = 84 + (bounce > 0 ? Math.sin(bounce * Math.PI) * 34 : 0);
      const clawX = pivotX + Math.sin(angle) * ropeLen;
      const clawY = pivotY + Math.cos(angle) * ropeLen;

      // Dotted aim sightline
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 243, 191, 0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(clawX, clawY);
      ctx.lineTo(pivotX + Math.sin(angle) * (ropeLen + 135), pivotY + Math.cos(angle) * (ropeLen + 135));
      ctx.stroke();
      ctx.restore();

      // Braided golden rope
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(clawX, clawY);
      ctx.stroke();

      drawGoldenClaw(ctx, clawX, clawY, angle, 0.32);

      // Sparkling underground vault treasures showcase
      const vaultMidY = deckY + (ctaRect.y - deckY) * 0.56;
      drawGoldIngot(ctx, w * 0.5, vaultMidY + 18, 38, t);
      drawGoldIngot(ctx, w * 0.22, vaultMidY - 16, 25, t + 1.2);
      drawBlindBoxEgg(ctx, w * 0.78, vaultMidY - 8, 25, t);

      // Red packet treasure on left-lower
      ctx.save();
      ctx.translate(w * 0.25, vaultMidY + 42);
      ctx.rotate(-0.18);
      ctx.fillStyle = '#DC2626';
      roundRectPath(ctx, -18, -22, 36, 44, 6);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#FFD43B';
      ctx.beginPath();
      ctx.arc(0, -2, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Emerald Jade Ruyi / Gem on right-lower
      ctx.save();
      ctx.translate(w * 0.75, vaultMidY + 44);
      ctx.rotate(0.2);
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#A7F3D0';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();

      // Flying coins
      for (const c of flyingCoins) {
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

      ctx.fillStyle = '#FFF3BF';
      ctx.font = '700 14px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('点一下矿洞爆金币 · 点按钮进完整版开抓!', w / 2, ctaRect.y - 18);

      const pulse = 1 + Math.sin(t * 5.2) * 0.032;
      ctx.translate(w / 2, ctaRect.y + ctaRect.h / 2);
      ctx.scale(pulse, pulse);
      ctx.translate(-w / 2, -(ctaRect.y + ctaRect.h / 2));
      drawPillButton(ctx, ctaRect, '放钩狂抓大元宝!', {
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#5A0812',
        border: '#FFF3BF',
        fontSize: 22,
        icon: '🪝',
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
