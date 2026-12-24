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

function drawNianHorns(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s, 1);
    const g = ctx.createLinearGradient(12, 6, 38, -28);
    g.addColorStop(0, '#D97706');
    g.addColorStop(0.5, '#FFD43B');
    g.addColorStop(1, '#FFFBEB');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(12, 4);
    ctx.quadraticCurveTo(36, -6, 38, -30);
    ctx.quadraticCurveTo(22, -18, 22, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  }
  // Center fiery Nian forehead jewel
  ctx.fillStyle = '#EF233C';
  ctx.beginPath();
  ctx.arc(0, 4, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();
}

function drawDragonCart(ctx, cx, cy, eggyImg, recoil = 0, t = 0) {
  ctx.save();
  ctx.translate(cx, cy);

  // Twin Golden Gatling Firecracker Barrels behind/above cart front
  const recY = recoil * 8;
  for (const s of [-13, 0, 13]) {
    ctx.fillStyle = s === 0 ? '#FFD43B' : '#F59E0B';
    roundRectPath(ctx, s - 5, -52 + recY, 10, 26, 4);
    ctx.fill();
    ctx.strokeStyle = '#FFF9DB';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Muzzle flash glow
  const flashR = 14 + Math.sin(t * 26) * 5 + recoil * 10;
  const fg = ctx.createRadialGradient(0, -56 + recY, 2, 0, -56 + recY, flashR);
  fg.addColorStop(0, '#FFFFFF');
  fg.addColorStop(0.45, 'rgba(255, 212, 59, 0.85)');
  fg.addColorStop(1, 'rgba(255, 89, 94, 0)');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.arc(0, -56 + recY, flashR, 0, Math.PI * 2);
  ctx.fill();

  // Hero Eggy riding the cart!
  if (eggyImg) {
    drawSprite(ctx, eggyImg, 0, -18 + recY * 0.4, 72, 72);
  }

  // Ornate Crimson-Gold Dragon Chariot Body
  const cg = ctx.createLinearGradient(-42, -6, 42, 22);
  cg.addColorStop(0, '#EF233C');
  cg.addColorStop(0.5, '#B91C1C');
  cg.addColorStop(1, '#7F0A17');
  ctx.fillStyle = cg;
  roundRectPath(ctx, -40, -4, 80, 24, 10);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  ctx.fillStyle = '#FFD43B';
  ctx.font = '900 11.5px "PingFang SC", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🧨加特林', 0, 8);

  // Rolling golden wheels
  for (const wx of [-32, 32]) {
    ctx.fillStyle = '#FFD43B';
    ctx.beginPath();
    ctx.arc(wx, 18, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7F0A17';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  ctx.restore();
}

export function createFeed(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());
  assets.preload([
    ['eggies', 'red_cheer'],
    ['eggies', 'pink_pose'],
    ['eggies', 'blue_pose'],
    ['hunters', 'elephant'],
    ['props', 'prop_fish'],
  ]);

  const juice = createJuice();
  let t = 0;
  let bossHit = 0;
  let ctaRect = { x: 0, y: 0, w: 244, h: 64 };
  const demoShots = [];
  const demoCoins = [];
  let autoFireTimer = 0;

  return {
    playable() { return true; },
    layout(w, h) {
      const safeW = bridge.getSymSafeWidth(h * 0.76, 22);
      const bw = Math.min(266, Math.max(174, safeW - 16));
      ctaRect = { x: w / 2 - bw / 2, y: h * 0.75, w: bw, h: 64 };
    },
    update(dt) {
      t += dt;
      bossHit = Math.max(0, bossHit - dt * 3.8);
      juice.update(dt);

      // Gentle ambient visual firecracker stream in Feed showcase
      autoFireTimer -= dt;
      if (autoFireTimer <= 0) {
        autoFireTimer = 0.16;
        for (const s of [-14, 0, 14]) {
          demoShots.push({
            x: 195 + s,
            y: 440,
            vx: s * 1.4,
            vy: -520,
            life: 0.45,
          });
        }
      }

      for (let i = demoShots.length - 1; i >= 0; i--) {
        const b = demoShots[i];
        b.life -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.life <= 0) demoShots.splice(i, 1);
      }

      for (let i = demoCoins.length - 1; i >= 0; i--) {
        const c = demoCoins[i];
        c.life -= dt;
        if (c.life <= 0) {
          demoCoins.splice(i, 1);
          continue;
        }
        c.vy += 580 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.spin += 11 * dt;
      }
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (hitRect(pt, ctaRect)) {
        audio.play('firework', 0.76);
        bridge.enterDetail();
        return;
      }

      // Single-tap preview: blast coins out of the Nian-Boss!
      bossHit = 1;
      audio.play('firework', 0.74, 1.08);
      audio.play('coin', 0.78, 1.12);
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 140 + Math.random() * 190;
        demoCoins.push({
          x: pt.x,
          y: pt.y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 80,
          r: 8 + (i % 3) * 1.5,
          spin: Math.random() * 6,
          life: 0.85,
        });
      }
      juice.burst(pt.x, pt.y, 16, ['#FFD43B', '#FF595E', '#FFF3BF'], 270, 6.5);
      juice.ring(pt.x, pt.y, 84, '#FFD43B');
      juice.floatText(pt.x, pt.y - 24, '💥 爆福星 +888!', '#FFD43B', 25);
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#2B040D');
      bg.addColorStop(0.55, '#68091A');
      bg.addColorStop(1, '#3D0510');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 31px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(38,4,10,0.92)';
      ctx.strokeText('新春打年兽：爆竹加特林', w / 2, safe.top + 34, w - 24);
      ctx.fillStyle = '#FFD43B';
      ctx.fillText('新春打年兽：爆竹加特林', w / 2, safe.top + 34, w - 24);

      drawBadge(ctx, w / 2, safe.top + 74, '🧨 单指滑屏自动狂射 · 五阶火力轰爆年兽!', {
        bg: 'rgba(38,4,10,0.74)',
        color: '#FFF3BF',
        border: '#FFD43B',
        fontSize: 13.5,
        h: 30,
      });

      // Horned Nian-Boss target at upper center
      const bossX = w * 0.5 + Math.sin(t * 2.2) * 26;
      const bossY = safe.top + 186 + (bossHit > 0 ? -Math.sin(bossHit * Math.PI) * 10 : 0);
      const sq = bossHit > 0 ? Math.sin(bossHit * Math.PI) * 0.18 : 0;

      const aura = ctx.createRadialGradient(bossX, bossY, 14, bossX, bossY, 88);
      aura.addColorStop(0, 'rgba(255, 89, 94, 0.58)');
      aura.addColorStop(0.6, 'rgba(255, 212, 59, 0.28)');
      aura.addColorStop(1, 'rgba(255, 89, 94, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(bossX, bossY, 88, 0, Math.PI * 2);
      ctx.fill();

      drawSprite(ctx, assets.getHunter('elephant'), bossX, bossY, 128, 128, {
        scaleX: 1 + sq,
        scaleY: 1 - sq * 0.85,
        shadow: true,
      });
      drawNianHorns(ctx, bossX, bossY - 46, 0.92);

      // Two numbered festive Red-Packet Orbs flanking the boss
      for (const orb of [{ x: w * 0.19, y: bossY + 52, hp: '12' }, { x: w * 0.81, y: bossY + 46, hp: '24' }]) {
        ctx.fillStyle = '#E03131';
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 18px "PingFang SC", system-ui, sans-serif';
        ctx.fillText(orb.hp, orb.x, orb.y + 1);
      }

      // Rising glowing firecrackers
      const cartY = ctaRect.y - 68;
      for (let i = 0; i < demoShots.length; i++) {
        const b = demoShots[i];
        const bx = w * 0.5 + (b.x - 195);
        const by = cartY - 56 - (0.45 - b.life) * 390;
        if (by < bossY + 20) continue;
        ctx.fillStyle = '#FFD43B';
        roundRectPath(ctx, bx - 4, by - 10, 8, 20, 4);
        ctx.fill();
        ctx.fillStyle = '#EF233C';
        roundRectPath(ctx, bx - 3, by - 6, 6, 12, 3);
        ctx.fill();
      }

      // Pink & Blue Wingmen + Hero Eggy's Golden Dragon Firecracker Cart!
      drawSprite(ctx, assets.getEggy('pink', 'pose'), w * 0.5 - 66, cartY - 12 + Math.sin(t * 5) * 5, 48, 48);
      drawSprite(ctx, assets.getEggy('blue', 'pose'), w * 0.5 + 66, cartY - 12 + Math.cos(t * 5) * 5, 48, 48);
      drawDragonCart(ctx, w * 0.5, cartY, assets.getEggy('red', 'pose'), bossHit * 0.8 + (Math.sin(t * 24) * 0.5 + 0.5) * 0.35, t);

      // Burst coins
      for (let i = 0; i < demoCoins.length; i++) {
        const c = demoCoins[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, c.life * 1.6));
        ctx.translate(c.x, c.y);
        ctx.scale(Math.max(0.22, Math.abs(Math.cos(c.spin))), 1);
        ctx.fillStyle = '#FFD43B';
        ctx.beginPath();
        ctx.arc(0, 0, c.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFF9DB';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = '#FFF3BF';
      ctx.font = '700 13.5px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('点年兽试轰爆福星 · 点下方开启满屏加特林!', w / 2, ctaRect.y - 16);

      const pulse = 1 + Math.sin(t * 5.2) * 0.032;
      ctx.translate(w / 2, ctaRect.y + ctaRect.h / 2);
      ctx.scale(pulse, pulse);
      ctx.translate(-w / 2, -(ctaRect.y + ctaRect.h / 2));
      drawPillButton(ctx, ctaRect, '开火狂轰年兽!', {
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#5A0812',
        border: '#FFF3BF',
        fontSize: 22,
        icon: '🧨',
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
