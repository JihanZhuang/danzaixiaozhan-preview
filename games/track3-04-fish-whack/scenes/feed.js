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

const DEMO_QA = [
  { q: '考几分?', a: '蛋事别管!' },
  { q: '有对象?', a: '明年一定!' },
  { q: '妈帮存!', a: '压岁归蛋!' },
  { q: '工资呢?', a: '赚亿点点!' },
];

export function createFeed(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());
  assets.preload([
    ['eggies', 'yellow_pose'],
    ['props', 'prop_fish'],
  ]);

  const juice = createJuice();
  let t = 0;
  let slapAnim = 0;
  let qaIdx = 0;
  let ctaRect = { x: 0, y: 0, w: 230, h: 64 };

  return {
    playable() { return true; },
    layout(w, h) {
      const safeW = bridge.getSymSafeWidth(h * 0.75, 22);
      const bw = Math.min(264, Math.max(170, safeW - 16));
      ctaRect = { x: w / 2 - bw / 2, y: h * 0.72, w: bw, h: 64 };
    },
    update(dt) {
      t += dt;
      slapAnim = Math.max(0, slapAnim - dt * 3.2);
      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (hitRect(pt, ctaRect)) {
        audio.play('fish_slap', 0.8);
        bridge.enterDetail();
        return;
      }
      const cur = DEMO_QA[qaIdx % DEMO_QA.length];
      qaIdx++;
      slapAnim = 1;
      audio.play('fish_slap', 0.85);
      audio.play('coin', 0.7);
      juice.addShake(11);
      juice.burst(pt.x, pt.y, 18, ['#FFD43B', '#FF595E', '#FFF3BF'], 280, 7);
      juice.ring(pt.x, pt.y, 85, '#FFD43B');
      juice.floatText(pt.x, pt.y - 26, `啪! ${cur.a}`, '#FFD43B', 28);
    },
    draw(ctx, w, h) {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#4E060F');
      grad.addColorStop(0.55, '#8F0E1D');
      grad.addColorStop(1, '#5A0812');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      juice.applyShake(ctx);

      // Festive banquet round table motif
      const cy = h * 0.49;
      ctx.fillStyle = '#B91C1C';
      ctx.beginPath();
      ctx.arc(w / 2, cy, 132, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 5;
      ctx.stroke();

      // Pop-up hole
      ctx.fillStyle = '#3B040B';
      ctx.beginPath();
      ctx.ellipse(w / 2, cy + 54, 72, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Cheeky Red Relative Question Sign
      const bob = Math.sin(t * 4.5) * 6;
      const hitSquash = slapAnim > 0 ? Math.sin(slapAnim * Math.PI) * 0.3 : 0;
      const cur = DEMO_QA[qaIdx % DEMO_QA.length];
      ctx.save();
      ctx.translate(w / 2, cy - 6 + bob);
      ctx.scale(1 + hitSquash, 1 - hitSquash);
      ctx.rotate(slapAnim * 0.45);

      const sg = ctx.createLinearGradient(0, -48, 0, 48);
      sg.addColorStop(0, '#FF4D6D');
      sg.addColorStop(1, '#C9184A');
      ctx.fillStyle = sg;
      roundRectPath(ctx, -68, -46, 136, 86, 22);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 28px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cur.q, 0, -4);

      ctx.fillStyle = '#FFD43B';
      ctx.font = '800 13px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('亲戚拷问炮!', 0, 25);
      ctx.restore();

      // Smiling Hero Eggy standing proudly beside the banquet table!
      const eggyBounce = slapAnim > 0 ? Math.sin(slapAnim * Math.PI) * 14 : Math.sin(t * 3.8) * 4;
      drawSprite(ctx, assets.getEggy('yellow', 'pose'), w / 2 - 96, cy + 48 - eggyBounce, 118, 118, {
        rot: slapAnim > 0 ? 0.16 : Math.sin(t * 2.5) * 0.05,
        shadow: true,
      });

      // Official Salted Fish ready to whack!
      const fishAngle = slapAnim > 0 ? -1.1 + slapAnim * 1.6 : -0.35 + Math.sin(t * 3.6) * 0.14;
      const fishX = w / 2 + 86 - slapAnim * 56;
      const fishY = cy - 40 + slapAnim * 36;
      drawSprite(ctx, assets.getProp('prop_fish'), fishX, fishY, 130, 130, { rot: fishAngle });

      if (slapAnim > 0.35) {
        ctx.fillStyle = '#FFD43B';
        ctx.font = '900 44px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#5A0812';
        ctx.lineWidth = 7;
        ctx.strokeText('啪!', w / 2, cy - 26);
        ctx.fillText('啪!', w / 2, cy - 26);
      }
      ctx.restore();

      const safe = bridge.getSafeRect();
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 32px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(58,5,11,0.9)';
      ctx.strokeText('咸鱼拍飞亲戚炮', w / 2, safe.top + 36);
      ctx.fillStyle = '#FFD43B';
      ctx.fillText('咸鱼拍飞亲戚炮', w / 2, safe.top + 36);

      drawBadge(ctx, w / 2, safe.top + 78, '🐟 打地鼠防催婚拷问 · 护住压岁钱!', {
        bg: 'rgba(58,5,11,0.62)',
        color: '#FFF3BF',
        border: '#FFD43B',
        fontSize: 15,
        h: 32,
      });

      ctx.fillStyle = '#FFF3BF';
      ctx.font = '700 15px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('点一下试拍一记咸鱼 · 点下方开战!', w / 2, ctaRect.y - 20);

      const pulse = 1 + Math.sin(t * 5.2) * 0.032;
      ctx.translate(w / 2, ctaRect.y + ctaRect.h / 2);
      ctx.scale(pulse, pulse);
      ctx.translate(-w / 2, -(ctaRect.y + ctaRect.h / 2));
      drawPillButton(ctx, ctaRect, '拎咸鱼开拍!', {
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#5A0812',
        border: '#FFF3BF',
        fontSize: 22,
        icon: '🐟',
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
