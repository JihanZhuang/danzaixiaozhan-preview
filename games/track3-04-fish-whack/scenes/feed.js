import { createAssetBank } from '../../../shared/assets.js';
import { createAudio } from '../../../shared/audio.js';
import {
  createJuice,
  drawBadge,
  drawFeedFingerCue,
  drawFeedTrialBar,
  drawPillButton,
  drawSprite,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';

const LANTERN_CHARS = ['福', '春', '吉', '旺'];

function drawGoldIngot(ctx, cx, cy, scale = 1, rot = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  // Subtle warm golden halo
  ctx.fillStyle = 'rgba(253, 224, 71, 0.26)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Raised central golden dome (元宝肚)
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.ellipse(0, -5, 10.5, 7.5, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 3D boat-shaped golden hull (元宝船身)
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.moveTo(-20, -4);
  ctx.quadraticCurveTo(-13, 11, 0, 11);
  ctx.quadraticCurveTo(13, 11, 20, -4);
  ctx.quadraticCurveTo(11, 2, 0, 2);
  ctx.quadraticCurveTo(-11, 2, -20, -4);
  ctx.closePath();
  ctx.fill();

  // Lower shadow rim for crisp 3D depth
  ctx.fillStyle = '#B45309';
  ctx.beginPath();
  ctx.moveTo(-16, 2);
  ctx.quadraticCurveTo(-10, 11, 0, 11);
  ctx.quadraticCurveTo(10, 11, 16, 2);
  ctx.quadraticCurveTo(8, 7, 0, 7);
  ctx.quadraticCurveTo(-8, 7, -16, 2);
  ctx.closePath();
  ctx.fill();

  // Top gleaming gold rim & upturned wings
  ctx.fillStyle = '#FFD43B';
  ctx.beginPath();
  ctx.moveTo(-21, -5);
  ctx.quadraticCurveTo(-12, -10, -7, -4);
  ctx.quadraticCurveTo(0, 0, 7, -4);
  ctx.quadraticCurveTo(12, -10, 21, -5);
  ctx.quadraticCurveTo(12, 3, 0, 3);
  ctx.quadraticCurveTo(-12, 3, -21, -5);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Specular glint on center dome
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(-3, -7, 3.6, 1.8, -0.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawHangingPalaceLantern(ctx, x, topY, ropeLen, r, charText, swayAngle) {
  ctx.save();
  ctx.translate(x, topY);
  ctx.rotate(swayAngle);

  // Golden hanging cord
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, ropeLen);
  ctx.stroke();

  const cy = ropeLen + r * 0.92;

  // Soft lantern glow
  ctx.fillStyle = 'rgba(251, 191, 36, 0.20)';
  ctx.beginPath();
  ctx.arc(0, cy, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // Lantern crimson body
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.ellipse(0, cy, r * 1.08, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Curved ribs
  ctx.strokeStyle = 'rgba(127, 10, 23, 0.55)';
  ctx.lineWidth = 1.1;
  for (const rx of [-0.52, 0.52]) {
    ctx.beginPath();
    ctx.ellipse(rx * r * 0.35, cy, r * 0.55, r * 0.9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Top & bottom golden caps
  ctx.fillStyle = '#F59E0B';
  roundRectPath(ctx, -r * 0.48, cy - r * 1.02, r * 0.96, 4.2, 2);
  ctx.fill();
  roundRectPath(ctx, -r * 0.44, cy + r * 0.82, r * 0.88, 4.2, 2);
  ctx.fill();

  // Golden calligraphy character
  ctx.fillStyle = '#FEF08A';
  ctx.font = `900 ${Math.max(10, Math.round(r * 0.82))}px "PingFang SC", "Microsoft YaHei", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(charText, 0, cy + 0.5);

  // Swaying golden silk tassel
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 1.6;
  const tasselTop = cy + r * 0.98;
  for (const tx of [-2.4, 0, 2.4]) {
    ctx.beginPath();
    ctx.moveTo(tx * 0.5, tasselTop);
    ctx.lineTo(tx + swayAngle * 10, tasselTop + r * 0.72);
    ctx.stroke();
  }

  ctx.restore();
}

function drawPalaceEaves(ctx, w, eavesY, leftX, rightX, t) {
  ctx.save();

  // Side Vermilion Temple Pillars
  ctx.fillStyle = '#5C0712';
  ctx.fillRect(0, 0, 7, eavesY + 220);
  ctx.fillRect(w - 7, 0, 7, eavesY + 220);
  ctx.fillStyle = '#D97706';
  ctx.fillRect(7, 0, 1.5, eavesY + 180);
  ctx.fillRect(w - 8.5, 0, 1.5, eavesY + 180);

  // Upper dark timber roof shadow
  ctx.fillStyle = '#2B040B';
  ctx.fillRect(0, 0, w, eavesY);

  // Carved Vermilion-Gold DouGong beam (朱红斗拱额枋)
  ctx.fillStyle = '#7F0A17';
  ctx.fillRect(0, eavesY - 12, w, 12);
  ctx.fillStyle = '#B91C1C';
  ctx.fillRect(0, eavesY - 9, w, 6);

  // DouGong golden bracket blocks
  const step = 28;
  ctx.fillStyle = '#F59E0B';
  for (let x = 10; x < w; x += step) {
    ctx.fillRect(x, eavesY - 8, 10, 4);
  }

  // Glazed golden roof-tile scallops (琉璃金瓦当)
  const tileW = 22;
  for (let x = 0; x < w + tileW; x += tileW) {
    ctx.fillStyle = '#D97706';
    ctx.beginPath();
    ctx.arc(x + tileW * 0.5, eavesY, tileW * 0.5, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(x + tileW * 0.5, eavesY, tileW * 0.28, 0, Math.PI);
    ctx.fill();
  }

  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, eavesY);
  ctx.lineTo(w, eavesY);
  ctx.stroke();

  // Warm golden festival string-light garland draped under eaves
  const spans = 3;
  const spanW = w / spans;
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
  ctx.lineWidth = 1.3;
  for (let s = 0; s < spans; s++) {
    const sx0 = s * spanW;
    const sx1 = sx0 + spanW;
    ctx.beginPath();
    ctx.moveTo(sx0, eavesY + 3);
    ctx.quadraticCurveTo((sx0 + sx1) * 0.5, eavesY + 19, sx1, eavesY + 3);
    ctx.stroke();

    for (let b = 1; b <= 3; b++) {
      const u = b / 4;
      const bx = sx0 + spanW * u;
      const by = eavesY + 3 + 4 * u * (1 - u) * 14;
      const pulse = 0.65 + 0.35 * Math.sin(t * 4.5 + s * 1.7 + b);
      ctx.fillStyle = `rgba(254, 240, 138, ${pulse})`;
      ctx.beginPath();
      ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4 Gently Swaying Red Palace Lanterns (福 / 春 / 吉 / 旺) framed inside safe bounds
  const lOuter = Math.max(22, leftX + 10);
  const rOuter = Math.min(w - 22, rightX - 10);
  const positions = [
    { x: lOuter, rope: 12, r: 14, ch: LANTERN_CHARS[0], ph: 0 },
    { x: lOuter + 34, rope: 7, r: 11.5, ch: LANTERN_CHARS[1], ph: 1.1 },
    { x: rOuter - 34, rope: 7, r: 11.5, ch: LANTERN_CHARS[2], ph: 2.2 },
    { x: rOuter, rope: 12, r: 14, ch: LANTERN_CHARS[3], ph: 3.3 },
  ];
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i];
    const sway = Math.sin(t * 2.3 + p.ph) * 0.085;
    drawHangingPalaceLantern(ctx, p.x, eavesY + 2, p.rope, p.r, p.ch, sway);
  }

  ctx.restore();
}

function drawTempleStageFloor(ctx, w, h, floorY) {
  ctx.save();

  // Royal Crimson Auspicious-Cloud Stage Carpet
  ctx.fillStyle = '#450610';
  ctx.fillRect(0, floorY, w, h - floorY);
  ctx.fillStyle = '#6B0A19';
  ctx.fillRect(0, floorY, w, 26);

  // Carved Vermilion Balustrade Rail behind track
  const railTop = floorY - 10;
  ctx.fillStyle = '#7F0A17';
  ctx.fillRect(0, railTop, w, 10);
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, railTop);
  ctx.lineTo(w, railTop);
  ctx.moveTo(0, floorY);
  ctx.lineTo(w, floorY);
  ctx.stroke();

  // Balustrade posts with golden lotus finials
  for (let x = 22; x < w; x += 62) {
    ctx.fillStyle = '#991B1B';
    ctx.fillRect(x - 3.5, railTop - 7, 7, 17);
    ctx.fillStyle = '#FFD43B';
    ctx.beginPath();
    ctx.arc(x, railTop - 8, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Golden cloud-scroll trim motifs along stage deck
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.34)';
  ctx.lineWidth = 1.5;
  for (let x = 36; x < w - 20; x += 72) {
    ctx.beginPath();
    ctx.arc(x, floorY + 13, 6, Math.PI * 0.8, Math.PI * 2.2);
    ctx.arc(x + 10, floorY + 13, 5, Math.PI * 0.9, Math.PI * 2.1);
    ctx.stroke();
  }

  ctx.restore();
}

function drawImperialNianKing(ctx, cx, cy, elephantImg, squash, flash, stunTimer, t) {
  const sq = squash > 0 ? Math.sin(squash * Math.PI) * 0.17 : 0;
  ctx.save();
  ctx.translate(cx, cy);

  // Warm Imperial Nian Aura
  ctx.fillStyle = stunTimer > 0 ? 'rgba(253, 224, 71, 0.24)' : 'rgba(239, 35, 60, 0.22)';
  ctx.beginPath();
  ctx.arc(0, 2, 74, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(1 + sq, 1 - sq * 0.82);

  // Ruffled Crimson-Gold Lion Mane Collar behind Boss
  const petals = 10;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    const px = Math.cos(a) * 48;
    const py = Math.sin(a) * 40 + 4;
    ctx.fillStyle = i % 2 === 0 ? '#DC2626' : '#B91C1C';
    ctx.beginPath();
    ctx.arc(px, py, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  // Official Elephant Hunter Boss Sprite
  drawSprite(ctx, elephantImg, 0, 4, 128, 128, { shadow: true });

  // Royal Imperial Gold Nian Crown + Twin Golden Horns + Jade Tassels
  const crownY = -48;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s, 1);

    // Sweeping 3D Golden Nian Horn
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(12, crownY + 6);
    ctx.quadraticCurveTo(40, crownY - 6, 44, crownY - 30);
    ctx.quadraticCurveTo(25, crownY - 20, 23, crownY + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.moveTo(15, crownY + 3);
    ctx.quadraticCurveTo(34, crownY - 7, 41, crownY - 26);
    ctx.quadraticCurveTo(27, crownY - 15, 22, crownY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Swinging Emerald-Jade Tassel (翠玉流苏)
    const swing = Math.sin(t * 3.6 + s) * 3.5;
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(27, crownY + 8);
    ctx.lineTo(29 + swing, crownY + 30);
    ctx.stroke();
    ctx.fillStyle = '#10B981';
    ctx.beginPath();
    ctx.arc(28 + swing * 0.6, crownY + 20, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6EE7B7';
    ctx.beginPath();
    ctx.arc(29 + swing, crownY + 30, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Central Imperial Gold Crown Crest
  ctx.fillStyle = '#FFD43B';
  roundRectPath(ctx, -22, crownY - 6, 44, 15, 6);
  ctx.fill();
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = '#EF233C';
  ctx.beginPath();
  ctx.arc(0, crownY + 1, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  if (flash > 0) {
    ctx.fillStyle = `rgba(255, 251, 235, ${Math.min(0.62, flash * 0.62)})`;
    ctx.beginPath();
    ctx.arc(0, 2, 56, 0, Math.PI * 2);
    ctx.fill();
  }

  // Orbiting dizzy golden stars when stunned by 3rd Gong hit!
  if (stunTimer > 0) {
    for (let i = 0; i < 3; i++) {
      const a = t * 5.2 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 38;
      const sy = crownY - 16 + Math.sin(a) * 8;
      ctx.fillStyle = '#FDE047';
      ctx.font = '900 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', sx, sy);
    }
  }

  ctx.restore();

  if (stunTimer > 0) {
    drawBadge(ctx, cx, cy - 78, '😵 铜锣震晕年兽王 · 狂爆金元宝!', {
      bg: 'rgba(180, 83, 9, 0.94)',
      color: '#FFFBEB',
      border: '#FDE047',
      fontSize: 12,
      padX: 10,
      h: 23,
    });
  }
}

function drawTempleGong(ctx, cx, cy, hitsDone, vib, t) {
  const shakeX = vib > 0 ? Math.sin(t * 55) * vib * 4 : 0;
  ctx.save();
  ctx.translate(cx + shakeX, cy);

  // Vermilion wooden gong stand (朱漆锣架)
  ctx.fillStyle = '#7F0A17';
  ctx.fillRect(-23, -27, 5, 52);
  ctx.fillRect(18, -27, 5, 52);
  roundRectPath(ctx, -28, -31, 56, 7, 3.5);
  ctx.fill();
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Hanging cords
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-10, -24);
  ctx.lineTo(-7, -14);
  ctx.moveTo(10, -24);
  ctx.lineTo(7, -14);
  ctx.stroke();

  // Gleaming 3D Bronze-Gold Gong Disc
  ctx.fillStyle = '#B45309';
  ctx.beginPath();
  ctx.arc(0, 2, 19.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(0, 2, 16.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 2, 13, -Math.PI * 0.78, -Math.PI * 0.22);
  ctx.stroke();

  // Raised Crimson-Gold Center Boss (锣心)
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.arc(0, 2, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = '#FFFBEB';
  ctx.font = '900 9.5px "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('锣', 0, 2.5);

  // 3 Hit-pip jewels on top crossbar
  const rem = Math.max(0, 3 - (hitsDone % 3 === 0 && hitsDone > 0 ? 3 : hitsDone % 3));
  for (let i = 0; i < 3; i++) {
    const lit = i < rem;
    ctx.fillStyle = lit ? '#FDE047' : 'rgba(30, 10, 14, 0.75)';
    ctx.beginPath();
    ctx.arc((i - 1) * 10, -27.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.restore();
}

function drawFirecrackerBarrel(ctx, cx, cy, t) {
  ctx.save();
  ctx.translate(cx, cy + Math.sin(t * 3.4) * 3.5);

  // Sizzling top fuse
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.quadraticCurveTo(5, -28, 2, -32);
  ctx.stroke();

  const sparkR = 3.5 + Math.sin(t * 24) * 1.4;
  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  ctx.arc(2, -32, sparkR, 0, Math.PI * 2);
  ctx.fill();

  // Bundled crimson firecracker drum
  ctx.fillStyle = '#DC2626';
  roundRectPath(ctx, -16, -20, 32, 40, 7);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Twin embossed golden hoops
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-16, -12, 32, 4.5);
  ctx.fillRect(-16, 8, 32, 4.5);

  // Center golden diamond '爆' crest
  ctx.save();
  ctx.rotate(Math.PI * 0.25);
  ctx.fillStyle = '#FFD43B';
  ctx.fillRect(-7.5, -7.5, 15, 15);
  ctx.restore();

  ctx.fillStyle = '#7F0A17';
  ctx.font = '900 10px "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('爆', 0, 0.5);

  ctx.restore();
}

function drawLionChariot(ctx, cx, cy, redEggy, pinkEggy, blueEggy, recoil, t) {
  const recY = recoil * 7;

  // Flanking Wingmen on Mini Auspicious-Cloud Pedestals
  for (const side of [-1, 1]) {
    const wx = cx + side * 62;
    const wy = cy - 12 + Math.sin(t * 4.6 + side) * 4;
    ctx.save();
    ctx.translate(wx, wy);
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.ellipse(0, 17, 17, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFD43B';
    ctx.beginPath();
    ctx.ellipse(0, 15.5, 15, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    drawSprite(ctx, side < 0 ? pinkEggy : blueEggy, 0, 0, 44, 44);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(cx, cy);

  // Hero Red Eggy riding center
  if (redEggy) {
    drawSprite(ctx, redEggy, 0, -20 + recY * 0.4, 66, 66);
  }

  // Handcrafted Lion-Dance Cannon Prow (醒狮金头炮首)
  ctx.save();
  ctx.translate(0, -44 + recY);

  // Golden cannon muzzle tube
  ctx.fillStyle = '#F59E0B';
  roundRectPath(ctx, -8, -14, 16, 16, 4);
  ctx.fill();
  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Lion head crest
  ctx.fillStyle = '#EF233C';
  roundRectPath(ctx, -15, -4, 30, 16, 7);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Fluffy white lion brow arches & golden eyes
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(s * 7, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7F0A17';
    ctx.beginPath();
    ctx.arc(s * 7, 1, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (recoil > 0.15) {
    const sp = 10 + recoil * 12;
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.moveTo(0, -16 - sp);
    ctx.lineTo(3.5, -16 - 3);
    ctx.lineTo(sp * 0.8, -16);
    ctx.lineTo(3.5, -16 + 3);
    ctx.lineTo(0, -16 + sp * 0.5);
    ctx.lineTo(-3.5, -16 + 3);
    ctx.lineTo(-sp * 0.8, -16);
    ctx.lineTo(-3.5, -16 - 3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Crimson Silk War-Drum Chariot Body (朱红描金战鼓车身)
  ctx.fillStyle = '#991B1B';
  roundRectPath(ctx, -38, -5, 76, 23, 9);
  ctx.fill();
  ctx.fillStyle = '#DC2626';
  roundRectPath(ctx, -36, -3, 72, 16, 7);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2.4;
  roundRectPath(ctx, -38, -5, 76, 23, 9);
  ctx.stroke();

  // Golden drum rivets
  ctx.fillStyle = '#FEF08A';
  for (let rx = -24; rx <= 24; rx += 12) {
    ctx.beginPath();
    ctx.arc(rx, 0.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#FEF08A';
  ctx.font = '900 10.5px "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🦁 醒狮重炮', 0, 9.5);

  // Spoked Golden Wooden Wheels
  for (const wx of [-30, 30]) {
    ctx.save();
    ctx.translate(wx, 17);
    ctx.rotate(t * 2.2);
    ctx.fillStyle = '#FFD43B';
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7F0A17';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = '#7F0A17';
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawChrysanthemumBloom(ctx, fx) {
  const p = 1 - fx.life / fx.maxLife;
  const alpha = Math.max(0, 1 - p * p);
  const innerR = 8 + p * 24;
  const outerR = 20 + p * fx.maxR;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(fx.x, fx.y);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + fx.rot;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? '#FFD43B' : '#FF595E';
    ctx.beginPath();
    ctx.moveTo(innerR, 0);
    ctx.quadraticCurveTo((innerR + outerR) * 0.5, -4.5 * (1 - p * 0.5), outerR, 0);
    ctx.quadraticCurveTo((innerR + outerR) * 0.5, 4.5 * (1 - p * 0.5), innerR, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function createFeed(progress, bridge) {
  const assets = progress.assets || progress._assets || (progress.assets = progress._assets = createAssetBank());
  const audio = progress.audio || progress._audio || (progress.audio = progress._audio = createAudio());

  assets.preload([
    ['eggies', 'red_cheer'],
    ['eggies', 'pink_pose'],
    ['eggies', 'blue_pose'],
    ['hunters', 'elephant'],
    ['props', 'prop_fish'],
  ]);

  const juice = createJuice();
  let width = 390;
  let height = 844;
  let t = 0;
  let taps = 0;
  let bossSquash = 0;
  let bossFlash = 0;
  let bossStun = 0;
  let gongVib = 0;
  let cartRecoil = 0;
  let ctaRect = { x: 0, y: 0, w: 248, h: 62 };

  const bgCache = { ctx: null, key: '', sky: null };
  const flyingIngots = [];
  const blessingTokens = [];
  const blooms = [];
  let ambientRocketTimer = 0.35;
  let ambientRocket = null;

  function computeStageCoords(w, h) {
    const safe = bridge.getSafeRect();
    const eavesY = safe.top + 88;
    const cartY = ctaRect.y - 68;
    const floorY = cartY + 22;
    const bossX = w * 0.5 + (bossStun > 0 ? 0 : Math.sin(t * 2.0) * 18);
    const bossY = eavesY + Math.max(106, Math.min(156, (cartY - eavesY) * 0.39));
    const leftSafeX = Math.max(48, safe.left + 36);
    const rightLimit = bridge.getRightSafeX(bossY + 34, 24);
    const rightSafeX = Math.min(w - 52, rightLimit - 24);
    return {
      safe,
      eavesY,
      cartY,
      floorY,
      bossX,
      bossY,
      gongX: leftSafeX,
      gongY: bossY + 32,
      barrelX: Math.max(w * 0.5 + 78, rightSafeX),
      barrelY: bossY + 30,
    };
  }

  function triggerIngotImpact(targetX, targetY, gongX, gongY, isStunClimax) {
    bossSquash = 1;
    bossFlash = 1;
    gongVib = 1;

    if (isStunClimax) {
      bossStun = 2.4;
      audio.play('slam', 0.85, 0.98);
      audio.play('win', 0.78, 1.08);
      juice.punch(10, 0, -1, 0.022);
      juice.ring(gongX, gongY, 110, '#FDE047');
      blooms.push({ x: targetX, y: targetY, maxR: 82, life: 0.40, maxLife: 0.40, rot: 0.2 });
      juice.floatText(width * 0.5, targetY - 26, '🥁 3击铜锣震晕年兽王! +1888福分', '#FEF08A', 21);
    } else {
      juice.punch(6, 0, -1, 0.014);
      juice.ring(gongX, gongY, 64, '#FFD43B');
      blooms.push({ x: targetX, y: targetY, maxR: 56, life: 0.30, maxLife: 0.30, rot: t });
      juice.floatText(
        width * 0.5,
        targetY - 22,
        taps % 3 === 1 ? '🪙 金元宝重击 · 铜锣 1/3!' : '🪙 再敲1下震晕年兽王! (2/3)',
        '#FFD43B',
        21
      );
    }

    const dropCount = isStunClimax ? 12 : 7;
    for (let i = 0; i < dropCount && blessingTokens.length < 28; i++) {
      const a = -Math.PI * (0.15 + Math.random() * 0.7);
      const sp = 135 + Math.random() * 175;
      blessingTokens.push({
        x: targetX + (Math.random() - 0.5) * 24,
        y: targetY + (Math.random() - 0.5) * 16,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        spin: Math.random() * 6.28,
        isIngot: isStunClimax && i % 2 === 0,
        life: 0.92,
      });
    }
  }

  return {
    playable() { return true; },
    layout(w, h) {
      width = w;
      height = h;
      const safe = bridge.getSafeRect();
      const ctaY = Math.min(safe.bottom - 68, h * 0.76);
      const safeW = bridge.getSymSafeWidth(ctaY + 31, 20);
      const bw = Math.min(266, Math.max(176, safeW - 14));
      ctaRect = { x: w * 0.5 - bw * 0.5, y: ctaY, w: bw, h: 62 };
    },
    update(dt) {
      t += dt;
      bossSquash = Math.max(0, bossSquash - dt * 4.2);
      bossFlash = Math.max(0, bossFlash - dt * 5.5);
      bossStun = Math.max(0, bossStun - dt);
      gongVib = Math.max(0, gongVib - dt * 3.8);
      cartRecoil = Math.max(0, cartRecoil - dt * 8.5);
      juice.update(dt);

      const st = computeStageCoords(width, height);

      // Slow-cadence, single clean festive rocket showcase when idle (ZERO bullet-hell spam!)
      ambientRocketTimer -= dt;
      if (ambientRocketTimer <= 0 && flyingIngots.length === 0 && !ambientRocket) {
        ambientRocketTimer = 1.15;
        cartRecoil = Math.max(cartRecoil, 0.45);
        ambientRocket = {
          x: width * 0.5,
          y: st.cartY - 52,
          targetY: st.bossY + 26,
          vy: -540,
        };
      }

      if (ambientRocket) {
        ambientRocket.y += ambientRocket.vy * dt;
        if (ambientRocket.y <= ambientRocket.targetY) {
          blooms.push({
            x: ambientRocket.x,
            y: ambientRocket.y,
            maxR: 42,
            life: 0.28,
            maxLife: 0.28,
            rot: t,
          });
          bossSquash = Math.max(bossSquash, 0.45);
          ambientRocket = null;
        }
      }

      // Fast giant Golden Ingot shells launched by user single-taps
      for (let i = flyingIngots.length - 1; i >= 0; i--) {
        const sh = flyingIngots[i];
        sh.age += dt;
        const prog = Math.min(1, sh.age / sh.dur);
        sh.x = sh.sx + (sh.tx - sh.sx) * prog;
        sh.y = sh.sy + (sh.ty - sh.sy) * prog;
        if (prog >= 1) {
          triggerIngotImpact(st.bossX, st.bossY, st.gongX, st.gongY, sh.climax);
          flyingIngots.splice(i, 1);
        }
      }

      for (let i = blooms.length - 1; i >= 0; i--) {
        blooms[i].life -= dt;
        if (blooms[i].life <= 0) blooms.splice(i, 1);
      }

      for (let i = blessingTokens.length - 1; i >= 0; i--) {
        const c = blessingTokens[i];
        c.life -= dt;
        if (c.life <= 0) {
          blessingTokens.splice(i, 1);
          continue;
        }
        c.vy += 540 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.spin += 10 * dt;
      }
    },
    pointer(type, pt) {
      // Strictly independent single-tap ONLY in Douyin Feed
      if (type !== 'pointerdown') return;
      audio.unlock();

      const ctaHitBox = {
        x: ctaRect.x - 6,
        y: ctaRect.y - 6,
        w: ctaRect.w + 12,
        h: Math.max(88, ctaRect.h + 18),
      };
      if (hitRect(pt, ctaHitBox)) {
        audio.play('win', 0.78, 1.04);
        audio.play('firework', 0.76, 1.0);
        bridge.enterDetail();
        return;
      }

      taps++;
      progress.feedTaps = taps;
      cartRecoil = 1;
      ambientRocket = null;
      ambientRocketTimer = 1.4;

      const isStunClimax = taps % 3 === 0;
      audio.play('firework', 0.80, isStunClimax ? 1.14 : 1.04);
      audio.play('coin', 0.76, 1.12);

      const st = computeStageCoords(width, height);
      flyingIngots.push({
        sx: width * 0.5,
        sy: st.cartY - 54,
        tx: st.bossX,
        ty: st.bossY + 10,
        x: width * 0.5,
        y: st.cartY - 54,
        age: 0,
        dur: 0.11,
        climax: isStunClimax,
      });
    },
    draw(ctx, w, h) {
      const st = computeStageCoords(w, h);
      const { safe, eavesY, cartY, floorY, bossX, bossY, gongX, gongY, barrelX, barrelY } = st;

      // 1. Opaque Night-Festival Base + Cached Sky Gradient (C2D-06 Safe!)
      ctx.fillStyle = '#1A0510';
      ctx.fillRect(0, 0, w, h);

      const bgKey = `${w}|${h}`;
      if (bgCache.ctx !== ctx || bgCache.key !== bgKey) {
        bgCache.ctx = ctx;
        bgCache.key = bgKey;
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#1A0510');
        g.addColorStop(0.52, '#4A0A18');
        g.addColorStop(1, '#2A0610');
        bgCache.sky = g;
      }
      ctx.fillStyle = bgCache.sky;
      ctx.fillRect(0, 0, w, h);

      // Subtle warm bokeh festival lights & distant temple roof silhouettes
      for (let i = 0; i < 8; i++) {
        const bx = ((i * 61 + 28) % (w - 30)) + 15;
        const by = eavesY + 40 + ((i * 53) % Math.max(120, floorY - eavesY - 90));
        ctx.fillStyle = 'rgba(253, 224, 71, 0.08)';
        ctx.beginPath();
        ctx.arc(bx, by + Math.sin(t * 1.4 + i) * 6, 12 + (i % 3) * 6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Distant Pagoda Roof Silhouette behind stage
      const pagY = floorY - 76;
      ctx.fillStyle = '#290510';
      ctx.beginPath();
      ctx.moveTo(w * 0.5 - 128, floorY);
      ctx.lineTo(w * 0.5 - 106, pagY + 24);
      ctx.quadraticCurveTo(w * 0.5, pagY - 12, w * 0.5 + 106, pagY + 24);
      ctx.lineTo(w * 0.5 + 128, floorY);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      juice.applyShake(ctx, w, h);

      // 2. Ornate Palace Eaves + Swaying Lanterns + Bottom Temple Stage Rail
      const rightEaveSafe = bridge.getRightSafeX(eavesY + 30, 14);
      drawPalaceEaves(ctx, w, eavesY, safe.left, rightEaveSafe, t);
      drawTempleStageFloor(ctx, w, h, floorY);

      // 3. Interactive Festive Stage Elements Flanking Nian King
      drawTempleGong(ctx, gongX, gongY, taps, gongVib, t);
      drawFirecrackerBarrel(ctx, barrelX, barrelY, t);

      // 4. Expressive Imperial Nian King Boss Center-Stage
      drawImperialNianKing(
        ctx,
        bossX,
        bossY,
        assets.getHunter('elephant'),
        bossSquash,
        bossFlash,
        bossStun,
        t
      );

      // 5. Slow-Cadence Ambient Firework Rocket & Giant Golden Ingot Shells
      if (ambientRocket) {
        ctx.save();
        ctx.translate(ambientRocket.x, ambientRocket.y);
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(0, 18, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#DC2626';
        roundRectPath(ctx, -5.5, -10, 11, 24, 4);
        ctx.fill();
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#FFD43B';
        ctx.beginPath();
        ctx.moveTo(0, -21);
        ctx.lineTo(7.5, -9);
        ctx.lineTo(-7.5, -9);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      for (let i = 0; i < flyingIngots.length; i++) {
        const sh = flyingIngots[i];
        drawGoldIngot(ctx, sh.x, sh.y, 1.18, Math.sin(sh.age * 28) * 0.15);
      }

      for (let i = 0; i < blooms.length; i++) {
        drawChrysanthemumBloom(ctx, blooms[i]);
      }

      // 6. Lion-Dance Eggy Chariot + Wingmen on Stage Rail
      drawLionChariot(
        ctx,
        w * 0.5,
        cartY,
        assets.getEggy('red', 'pose'),
        assets.getEggy('pink', 'pose'),
        assets.getEggy('blue', 'pose'),
        cartRecoil,
        t
      );

      // 7. Showering Golden '福' Coins & Mini Gold Ingots
      for (let i = 0; i < blessingTokens.length; i++) {
        const c = blessingTokens[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, c.life * 1.6));
        if (c.isIngot) {
          drawGoldIngot(ctx, c.x, c.y, 0.52, Math.sin(c.spin) * 0.25);
        } else {
          ctx.translate(c.x, c.y);
          ctx.scale(Math.max(0.26, Math.abs(Math.cos(c.spin))), 1);
          ctx.fillStyle = '#FFD43B';
          ctx.beginPath();
          ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFFBEB';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = '#991B1B';
          ctx.font = '900 9px "PingFang SC", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('福', 0, 0.5);
        }
        ctx.restore();
      }

      // 8. 1-Tap Playable Finger Cue pointing at Nian Boss / Temple Gong
      if (taps < 3) {
        const cueX = taps === 0 ? bossX : Math.max(safe.left + 76, gongX + 18);
        const cueY = taps === 0 ? bossY + 18 : gongY + 10;
        drawFeedFingerCue(ctx, cueX, cueY, t, '点一下发金元宝轰年兽!');
      }

      juice.draw(ctx);
      ctx.restore();

      // 9. Crisp Double-Stroked Festive Header + Viral Challenge Hook Badge
      const titleY = safe.top + 22;
      const titleMaxW = bridge.getSymSafeWidth(titleY, 16);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 26px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#240309';
      ctx.strokeText('新春打年兽：醒狮重炮闹庙会', w * 0.5, titleY, titleMaxW);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#B45309';
      ctx.strokeText('新春打年兽：醒狮重炮闹庙会', w * 0.5, titleY, titleMaxW);
      ctx.fillStyle = '#FFF3BF';
      ctx.fillText('新春打年兽：醒狮重炮闹庙会', w * 0.5, titleY, titleMaxW);
      ctx.restore();

      const hookY = safe.top + 56;
      const hookMaxW = bridge.getSymSafeWidth(hookY, 16);
      drawBadge(ctx, w * 0.5, hookY, '🧨 敲3下震天铜锣 → 直接震晕年兽王爆金元宝!', {
        bg: 'rgba(69, 6, 16, 0.90)',
        color: '#FEF08A',
        border: '#FFD43B',
        fontSize: 13,
        padX: 12,
        h: 28,
        maxWidth: hookMaxW,
      });

      // 10. Feed Trial Progress Bar + Glossy Shimmer CTA Main Button
      const trialY = ctaRect.y - 22;
      const trialMaxW = bridge.getSymSafeWidth(trialY, 18);
      drawFeedTrialBar(ctx, w * 0.5, trialY, taps, 3, {
        idleText: '👆 点年兽试轰一炮',
        progressPrefix: '🥁 震天铜锣蓄力',
        doneText: '🔥 金元宝重炮已就绪! 点下方开轰',
        maxWidth: Math.min(296, trialMaxW),
      });

      const pulse = 1 + Math.sin(t * 5.0) * 0.025;
      ctx.save();
      ctx.translate(w * 0.5, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-w * 0.5, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '进庙会轰年兽 ▶', {
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#5A0812',
        border: '#FFFBEB',
        fontSize: 22,
        icon: '🧨',
        shimmer: t,
      });
      ctx.restore();
    },
    cancel() {},
  };
}
