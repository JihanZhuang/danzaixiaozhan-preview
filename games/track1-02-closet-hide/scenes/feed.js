import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  roundRectPath,
  hitRect,
  drawSprite,
  drawPillButton,
  drawBadge,
  drawFeedFingerCue,
  drawFeedTrialBar,
  createJuice,
} from '../../../shared/canvas-ui.js';

const EGGY_CYCLE = ['yellow', 'red', 'pink', 'blue', 'black'];

export function createFeed(progress, bridge) {
  const audio = progress._audio || (progress._audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'red_angry'],
    ['eggies', 'pink_pose'],
    ['eggies', 'blue_pose'],
    ['eggies', 'black_pose'],
    ['hunters', 'clown'],
    ['hunters', 'catgirl'],
  ]);

  let t = 0;
  let bounce = 0;
  let blast = 0;
  let shotProg = -1;
  let shotEggy = 'yellow';
  let taps = 0;
  let ctaRect = { x: 75, y: 520, w: 240, h: 60 };
  let bgCacheKey = '';
  let bgGrad = null;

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
      bounce = Math.max(0, bounce - dt * 3.8);
      blast = Math.max(0, blast - dt * 2.8);
      if (shotProg >= 0) {
        shotProg += dt * 3.6;
        if (shotProg >= 1) {
          shotProg = -1;
          blast = 1;
          audio.play('slam', 0.78, 1.05);
          audio.play('firework', 0.65, 1.12);
          juice.punch(10, 0, -1, 0.024);
          juice.flash('#FEF08A', 0.18, 0.08);
        }
      }
      juice.update(dt);
    },
    pointer(type, pt) {
      // Strictly independent single-tap only in Douyin Feed
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (hitRect(pt, ctaRect)) {
        audio.play('win', 0.68);
        bridge.enterDetail();
        return;
      }
      shotEggy = EGGY_CYCLE[taps % EGGY_CYCLE.length];
      taps++;
      progress.feedTaps = taps;
      bounce = 1;
      shotProg = 0;
      audio.play('boing', 0.80, 1.06);
      juice.burst(pt.x, pt.y, 15, ['#FFD43B', '#FF595E', '#38BDF8', '#FFFFFF']);
      juice.ring(pt.x, pt.y, 74, '#FFD43B');
      const callouts = ['🎯 高抛越盾!', '💣 引爆炸药桶 +288!', '🔥 王城摇摇欲坠!'];
      juice.floatText(pt.x, pt.y - 24, callouts[(taps - 1) % callouts.length], '#FFD43B', 23);
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const key = `${w}|${h}`;
      if (key !== bgCacheKey) {
        bgCacheKey = key;
        bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#0f172a');
        bgGrad.addColorStop(0.55, '#1e1b4b');
        bgGrad.addColorStop(1, '#111827');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const towerY = safe.top + 188;
      const slingY = ctaRect.y - 84;
      const rightSafe = bridge.getRightSafeX(towerY + 20, 22);
      const stageCx = Math.min(cx, (22 + rightSafe) * 0.5);
      const halfW = Math.min(104, rightSafe - stageCx - 6);

      ctx.save();
      juice.applyShake(ctx, w, h);

      // --- Mini Castle Hunter Tower with Front Black-Iron Stone Shield (玄铁石盾) ---
      const towerJolt = blast > 0 ? Math.sin(blast * Math.PI * 5) * 7 * blast : 0;
      const tx0 = stageCx + towerJolt;

      ctx.fillStyle = '#334155';
      roundRectPath(ctx, tx0 - halfW, towerY + 26, halfW * 2, 14, 7);
      ctx.fill();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Wood & Ice fortress pillars
      ctx.fillStyle = '#B45309';
      roundRectPath(ctx, tx0 - halfW + 18, towerY - 30, 20, 56, 5);
      ctx.fill();
      roundRectPath(ctx, tx0 + halfW - 38, towerY - 30, 20, 56, 5);
      ctx.fill();

      ctx.fillStyle = 'rgba(56, 189, 248, 0.74)';
      roundRectPath(ctx, tx0 - halfW + 12, towerY - 46, (halfW - 12) * 2, 16, 5);
      ctx.fill();

      // Front Dark-Iron Shield Wall (玄铁石盾挡路!) on left-front of TNT
      ctx.fillStyle = '#1E293B';
      roundRectPath(ctx, tx0 - 56, towerY - 26, 26, 52, 6);
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '800 10px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('石盾', tx0 - 43, towerY);

      // Center TNT Barrel glowing behind the iron shield!
      const tntScale = 1 + (blast > 0 ? Math.sin(blast * Math.PI) * 0.28 : Math.sin(t * 6) * 0.04);
      ctx.save();
      ctx.translate(tx0 + 8, towerY + 4);
      ctx.scale(tntScale, tntScale);
      ctx.fillStyle = blast > 0.4 ? '#FACC15' : '#DC2626';
      roundRectPath(ctx, -20, -22, 40, 44, 8);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.font = '700 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💣', 0, 1);
      ctx.restore();

      if (blast > 0) {
        ctx.fillStyle = `rgba(251, 146, 60, ${blast * 0.45})`;
        ctx.beginPath();
        ctx.arc(tx0 + 8, towerY, (1 - blast) * 86 + 18, 0, Math.PI * 2);
        ctx.fill();
      }

      // Perched Hunters trembling on top!
      const wobble = Math.sin(t * 7) * 0.07 + (blast > 0 ? Math.sin(blast * 18) * 0.28 : 0);
      const lift = blast > 0 ? Math.sin(blast * Math.PI) * 24 : 0;
      drawSprite(ctx, assets.getHunter('clown'), tx0 - 46, towerY - 78 - lift, 68, 76, {
        rot: wobble,
        shadow: true,
      });
      drawSprite(ctx, assets.getHunter('catgirl'), tx0 + 46, towerY - 76 - lift * 0.85, 66, 74, {
        rot: -wobble,
        flipX: true,
        shadow: true,
      });

      // --- High-Arc Golden Dotted Trajectory curving OVER the Iron Shield onto TNT! ---
      const pullOffX = -18 + Math.sin(t * 2.4) * 10;
      const pullOffY = 24 + Math.cos(t * 4.4) * 5;
      const pouchX = stageCx + pullOffX;
      const pouchY = slingY + pullOffY;
      const targetX = tx0 + 8;
      const targetY = towerY - 6;

      for (let i = 1; i <= 11; i++) {
        const p = i / 12;
        const px = pouchX + (targetX - pouchX) * p;
        const py = pouchY + (targetY - pouchY) * p - Math.sin(p * Math.PI) * 62;
        const dotR = 5.2 - p * 2.1;
        ctx.fillStyle = i % 2 === 0 ? '#FEF08A' : '#FFD43B';
        ctx.beginPath();
        ctx.arc(px, py, dotR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Live flying high-arc Eggy shell when tapped!
      if (shotProg >= 0) {
        const fx = pouchX + (targetX - pouchX) * shotProg;
        const fy = pouchY + (targetY - pouchY) * shotProg - Math.sin(shotProg * Math.PI) * 66;
        drawSprite(ctx, assets.getEggy(shotEggy, shotEggy === 'red' ? 'angry' : 'pose'), fx, fy, 58, 58, {
          rot: shotProg * Math.PI * 2.5,
        });
      }

      // --- Big Golden Slingshot ---
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(stageCx - 34, slingY - 18);
      ctx.lineTo(pouchX, pouchY);
      ctx.stroke();

      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(stageCx, slingY + 50);
      ctx.lineTo(stageCx, slingY + 8);
      ctx.moveTo(stageCx - 34, slingY - 22);
      ctx.quadraticCurveTo(stageCx - 30, slingY + 10, stageCx, slingY + 10);
      ctx.quadraticCurveTo(stageCx + 30, slingY + 10, stageCx + 34, slingY - 22);
      ctx.stroke();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 6;
      ctx.stroke();

      const eggyId = EGGY_CYCLE[taps % EGGY_CYCLE.length];
      const pose = eggyId === 'red' ? 'angry' : 'pose';
      const squash = bounce > 0 ? Math.sin(bounce * Math.PI) * 0.22 : 0;
      drawSprite(ctx, assets.getEggy(eggyId, pose), pouchX, pouchY - 4, 74, 74, {
        scaleX: 1 + squash,
        scaleY: 1 - squash * 0.8,
        shadow: true,
      });

      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(stageCx + 34, slingY - 18);
      ctx.lineTo(pouchX, pouchY + 4);
      ctx.stroke();

      ctx.fillStyle = '#78350F';
      roundRectPath(ctx, pouchX - 16, pouchY + 2, 32, 11, 5);
      ctx.fill();

      if (taps === 0) {
        drawFeedFingerCue(ctx, targetX, towerY + 6, t, '点我高抛轰炸药');
      }
      ctx.restore();

      // --- Title, Viral Hook Badge, 3-Tap Awakening Bar & Shimmer CTA ---
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 28px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeText('愤怒的蛋仔：一炮轰飞追捕者', cx, safe.top + 32, w - 24);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('愤怒的蛋仔：一炮轰飞追捕者', cx, safe.top + 32, w - 24);

      drawBadge(ctx, cx, safe.top + 72, '🎯 玄铁石盾挡路! 能一发高抛引爆王城炸药桶吗?', {
        bg: 'rgba(15, 23, 42, 0.86)',
        color: '#FFD43B',
        border: 'rgba(255, 212, 59, 0.55)',
        fontSize: 13.5,
        h: 31,
        maxWidth: bridge.getSymSafeWidth(safe.top + 72, 14),
      });

      drawFeedTrialBar(ctx, cx, ctaRect.y - 20, taps, 3, {
        idleText: '👆 点炸药桶试射高抛炮弹',
        progressPrefix: '💥 高抛爆破',
        doneText: '🔥 弹道已锁定! 点下方轰塌整座王城',
        maxWidth: Math.min(268, bridge.getSymSafeWidth(ctaRect.y - 20, 16)),
      });

      const pulse = 1 + Math.sin(t * 5.2) * 0.028;
      ctx.translate(cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '拉弓轰塌王城 ▶', {
        icon: '💥',
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#111827',
        fontSize: 21,
        shimmer: t,
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
