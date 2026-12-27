/**
 * Pure-Canvas crisp vector icons & vibrant reaction avatars for the 4 One-Tap experiences.
 * Guarantees razor-sharp iOS-grade graphics across iOS, Android, and Linux WebViews
 * with zero broken or monochrome system emoji rendering.
 */

export function drawRefreshIcon(ctx, cx, cy, r = 13, color = '#FFFFFF', lineWidth = 3.2) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Open circular arc (~290 deg)
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI * 0.72, Math.PI * 0.88, false);
  ctx.stroke();

  // Crisp arrowhead at end of arc (-0.72 * PI -> top-left pointing clockwise)
  const ang = -Math.PI * 0.72;
  const ax = Math.cos(ang) * r;
  const ay = Math.sin(ang) * r;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(ang - Math.PI * 0.55);
  ctx.beginPath();
  ctx.moveTo(0, -5.2);
  ctx.lineTo(6.2, 1.4);
  ctx.lineTo(-4.4, 3.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

export function drawPhoneIcon(ctx, cx, cy, s = 15, color = '#FFFFFF') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.18);
  ctx.fillStyle = color;

  // Classic curved iOS/WeChat handset silhouette
  ctx.beginPath();
  ctx.moveTo(-s * 0.78, -s * 0.22);
  ctx.bezierCurveTo(-s * 0.86, -s * 0.62, -s * 0.42, -s * 0.90, -s * 0.16, -s * 0.82);
  ctx.lineTo(s * 0.04, -s * 0.46);
  ctx.quadraticCurveTo(s * 0.08, -s * 0.32, -s * 0.10, -s * 0.18);
  ctx.quadraticCurveTo(-s * 0.08, s * 0.06, s * 0.18, s * 0.12);
  ctx.quadraticCurveTo(s * 0.34, -s * 0.06, s * 0.48, -s * 0.02);
  ctx.lineTo(s * 0.84, s * 0.18);
  ctx.bezierCurveTo(s * 0.92, s * 0.44, s * 0.64, s * 0.88, s * 0.24, s * 0.80);
  ctx.bezierCurveTo(-s * 0.32, s * 0.68, -s * 0.68, s * 0.32, -s * 0.78, -s * 0.22);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawHeart(ctx, x, y, sz, col) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(0, sz * 0.42);
  ctx.bezierCurveTo(-sz * 0.9, -sz * 0.15, -sz * 0.52, -sz * 0.85, 0, -sz * 0.30);
  ctx.bezierCurveTo(sz * 0.52, -sz * 0.85, sz * 0.9, -sz * 0.15, 0, sz * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawStar4(ctx, x, y, r, col) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = col;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r * 0.38;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawReactionAvatar(ctx, cx, cy, r = 20, mood = 'love', t = 0) {
  const bob = Math.sin(t * 4.5) * 1.6;
  ctx.save();
  ctx.translate(cx, cy + bob);

  // Soft warm ambient glow behind face
  const glow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.45);
  glow.addColorStop(0, 'rgba(253, 224, 71, 0.38)');
  glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2); ctx.fill();

  // Expressive glossy golden face sphere
  const fg = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.12, 0, 0, r);
  fg.addColorStop(0, '#FEF08A');
  fg.addColorStop(0.55, '#FACC15');
  fg.addColorStop(1, '#EA580C');
  ctx.fillStyle = fg;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();

  // Rosy cheeks
  ctx.fillStyle = 'rgba(244, 63, 94, 0.42)';
  ctx.beginPath(); ctx.ellipse(-r * 0.56, r * 0.16, r * 0.22, r * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(r * 0.56, r * 0.16, r * 0.22, r * 0.13, 0, 0, Math.PI * 2); ctx.fill();

  if (mood === 'love') {
    const pulse = 1 + Math.sin(t * 7) * 0.08;
    drawHeart(ctx, -r * 0.36, -r * 0.14, r * 0.36 * pulse, '#E11D48');
    drawHeart(ctx, r * 0.36, -r * 0.14, r * 0.36 * pulse, '#E11D48');
    // Happy curved grin
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, r * 0.16, r * 0.32, 0.18 * Math.PI, 0.82 * Math.PI); ctx.stroke();
  } else if (mood === 'money') {
    // Bold emerald $ eyes + tongue
    ctx.fillStyle = '#047857';
    ctx.font = `900 ${Math.round(r * 0.62)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', -r * 0.36, -r * 0.14);
    ctx.fillText('$', r * 0.36, -r * 0.14);
    ctx.fillStyle = '#7C2D12';
    ctx.beginPath(); ctx.arc(0, r * 0.22, r * 0.30, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#10B981';
    ctx.beginPath(); ctx.ellipse(0, r * 0.44, r * 0.18, r * 0.22, 0, 0, Math.PI * 2); ctx.fill();
  } else if (mood === 'star') {
    drawStar4(ctx, -r * 0.36, -r * 0.15, r * 0.34, '#FFFFFF');
    drawStar4(ctx, r * 0.36, -r * 0.15, r * 0.34, '#FFFFFF');
    ctx.fillStyle = '#7C2D12';
    ctx.beginPath(); ctx.arc(0, r * 0.20, r * 0.34, 0.05 * Math.PI, 0.95 * Math.PI); ctx.fill();
  } else if (mood === 'shock') {
    // Giant wide stunned white eyes + tiny pupils + blue sweat drop + O mouth
    for (const ex of [-r * 0.34, r * 0.34]) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(ex, -r * 0.14, r * 0.28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath(); ctx.arc(ex, -r * 0.14, r * 0.09, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#7C2D12';
    ctx.beginPath(); ctx.ellipse(0, r * 0.36, r * 0.16, r * 0.22, 0, 0, Math.PI * 2); ctx.fill();
    // Sweat drop
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.moveTo(r * 0.72, -r * 0.65);
    ctx.quadraticCurveTo(r * 0.92, -r * 0.30, r * 0.72, -r * 0.22);
    ctx.quadraticCurveTo(r * 0.52, -r * 0.30, r * 0.72, -r * 0.65);
    ctx.fill();
  } else {
    // 'laugh' — joyful squinting arcs + tears of joy
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-r * 0.36, -r * 0.08, r * 0.20, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.beginPath(); ctx.arc(r * 0.36, -r * 0.08, r * 0.20, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.fillStyle = '#7C2D12';
    ctx.beginPath(); ctx.arc(0, r * 0.18, r * 0.34, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath(); ctx.ellipse(-r * 0.64, r * 0.08, r * 0.14, r * 0.09, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.64, r * 0.08, r * 0.14, r * 0.09, 0.4, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}
