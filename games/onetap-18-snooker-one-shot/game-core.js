import {
  drawPillButton,
  drawBadge,
  fillFittedText,
  roundRectPath,
  hitRect,
  createJuice,
  setCtxLogicalSize,
} from '../../shared/canvas-ui.js';

/**
 * 一杆清台：神之斯诺克 (One-Tap Miracle Snooker)
 * - Strictly 1 frame, 1 single tap: coupled harmonic oscillator sweeps BOTH angle & cue power.
 * - Real 240Hz 2D rigid-body billiard physics with mathematically solved 6/6 miracle rack.
 * - World Snooker Crucible visual craft + procedural WebAudio acoustics + broadcast settlement card.
 */

const TABLE_W = 360;
const TABLE_H = 660;
const FELT = { l: 30, r: 330, t: 30, b: 630, w: 300, h: 600 };
const BALL_R = 10.5;
const POCKET_R = 20.5;
const PHYS_STEP = 1 / 240;

const SWEET_DEG = -5.5;
const SWEET_POWER = 0.85;
const AIM_OMEGA = 2.25;
const AIM_START_U = -1.35;

const STORAGE_KEY = 'snooker_oneshot_best_v1';

const POCKETS = [
  { id: 'TL', x: 34, y: 34, r: POCKET_R, label: '左顶袋' },
  { id: 'TR', x: 326, y: 34, r: POCKET_R, label: '右顶袋' },
  { id: 'ML', x: 28, y: 330, r: POCKET_R - 1.5, label: '左中袋' },
  { id: 'MR', x: 332, y: 330, r: POCKET_R - 1.5, label: '右中袋' },
  { id: 'BL', x: 34, y: 626, r: POCKET_R, label: '左底袋' },
  { id: 'BR', x: 326, y: 626, r: POCKET_R, label: '右底袋' },
];

const BALL_STYLES = {
  white: {
    name: '白球', short: '白', pts: 0,
    light: '#FFFFFF', mid: '#F1EFEA', dark: '#A8A29E', rim: '#78716C',
    glow: '#FFFBEB', badgeBg: '#E7E5E4', badgeText: '#1C1917',
  },
  red: {
    name: '红球', short: '红', pts: 1,
    light: '#FF6B6B', mid: '#DC2626', dark: '#7F1D1D', rim: '#450A0A',
    glow: '#FCA5A5', badgeBg: '#B91C1C', badgeText: '#FEF2F2',
  },
  blue: {
    name: '蓝球', short: '蓝', pts: 5,
    light: '#60A5FA', mid: '#2563EB', dark: '#1E3A8A', rim: '#172554',
    glow: '#93C5FD', badgeBg: '#1D4ED8', badgeText: '#EFF6FF',
  },
  pink: {
    name: '粉球', short: '粉', pts: 6,
    light: '#FBCFE8', mid: '#EC4899', dark: '#9D174D', rim: '#500724',
    glow: '#F9A8D4', badgeBg: '#BE185D', badgeText: '#FDF2F8',
  },
  black: {
    name: '黑球', short: '黑', pts: 7,
    light: '#64748B', mid: '#1E293B', dark: '#020617', rim: '#000000',
    glow: '#CBD5E1', badgeBg: '#0F172A', badgeText: '#F8FAFC',
  },
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function buildMiracleRack() {
  const d = BALL_R * 2.04;
  const cx = 168;
  const cy = 282;
  const y0 = 375;
  const aTL = Math.atan2(cx - 34, cy - 34);
  const aTR = Math.atan2(326 - cx, cy - 34);
  const aML = Math.atan2(cx - 28, y0 - 330);
  const aMR = Math.atan2(332 - cx, y0 - 330);

  return [
    { id: 'cue', kind: 'white', pts: 0, order: 0, x: 180, y: 530 },
    { id: 'red0', kind: 'red', pts: 1, order: 1, x: 168, y: 375 },
    { id: 'blue', kind: 'blue', pts: 5, order: 4, x: cx - Math.sin(aML) * d, y: y0 - Math.cos(aML) * d },
    { id: 'red2', kind: 'red', pts: 1, order: 3, x: cx + Math.sin(aMR) * d, y: y0 - Math.cos(aMR) * d },
    { id: 'red1', kind: 'red', pts: 1, order: 2, x: 168, y: 282 },
    { id: 'pink', kind: 'pink', pts: 6, order: 5, x: cx - Math.sin(aTL) * d, y: cy - Math.cos(aTL) * d },
    { id: 'black', kind: 'black', pts: 7, order: 6, x: cx + Math.sin(aTR) * d, y: cy - Math.cos(aTR) * d },
  ].map((b) => ({
    ...b,
    vx: 0,
    vy: 0,
    potted: false,
    potTime: -1,
    potOrder: -1,
    potPocket: null,
    potAnim: 0,
    potStartX: b.x,
    potStartY: b.y,
    rollPhase: Math.random() * Math.PI * 2,
    rollAng: 0,
    trail: [],
  }));
}

function evalOscillator(u) {
  const deg = SWEET_DEG + 21.0 * Math.sin(u);
  const power = clamp(0.56 + 0.29 * Math.cos(0.5 * u) + 0.10 * Math.sin(u), 0.22, 0.95);
  return { deg, power };
}

function loadRecord() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        bestScore: Number(parsed.bestScore) || 0,
        clears: Number(parsed.clears) || 0,
        frames: Number(parsed.frames) || 0,
      };
    }
  } catch (_) {}
  return { bestScore: 0, clears: 0, frames: 0 };
}

function saveRecord(rec) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rec));
  } catch (_) {}
}

// ---------- Offscreen Pre-Baked Assets ----------

let _tableCanvas = null;
let _ballSprites = null;

function createOffscreen(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function getPrebakedBallSprites() {
  if (_ballSprites) return _ballSprites;
  const map = {};
  const sz = 128;
  const cx = sz * 0.5;
  const cy = sz * 0.5;
  const r = sz * 0.42;

  for (const [kind, st] of Object.entries(BALL_STYLES)) {
    const c = createOffscreen(sz, sz);
    if (!c) continue;
    const g = c.getContext('2d');
    if (!g) continue;

    // Soft ambient shadow slightly below-right
    const sh = g.createRadialGradient(cx + 4, cy + 7, r * 0.25, cx + 4, cy + 7, r * 1.15);
    sh.addColorStop(0, 'rgba(0,0,0,0.48)');
    sh.addColorStop(0.72, 'rgba(0,0,0,0.18)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh;
    g.beginPath();
    g.arc(cx + 4, cy + 7, r * 1.15, 0, Math.PI * 2);
    g.fill();

    // Main spherical phenolic body
    const body = g.createRadialGradient(cx - r * 0.34, cy - r * 0.36, r * 0.08, cx, cy, r);
    body.addColorStop(0, st.light);
    body.addColorStop(0.42, st.mid);
    body.addColorStop(0.86, st.dark);
    body.addColorStop(1, st.rim);
    g.fillStyle = body;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();

    // Bottom emerald felt bounce reflection
    g.save();
    g.beginPath();
    g.arc(cx, cy, r - 0.5, 0, Math.PI * 2);
    g.clip();
    const bounce = g.createRadialGradient(cx + r * 0.12, cy + r * 0.85, r * 0.05, cx + r * 0.12, cy + r * 0.85, r * 0.65);
    bounce.addColorStop(0, kind === 'black' ? 'rgba(52, 211, 153, 0.32)' : 'rgba(16, 185, 129, 0.26)');
    bounce.addColorStop(1, 'rgba(16, 185, 129, 0)');
    g.fillStyle = bounce;
    g.fillRect(0, 0, sz, sz);

    // Overhead Crucible light specular highlight
    g.fillStyle = kind === 'white' ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.78)';
    g.beginPath();
    g.ellipse(cx - r * 0.32, cy - r * 0.36, r * 0.28, r * 0.17, -0.55, 0, Math.PI * 2);
    g.fill();

    // Tiny crisp pinpoint glint
    g.fillStyle = 'rgba(255,255,255,0.96)';
    g.beginPath();
    g.arc(cx - r * 0.38, cy - r * 0.42, r * 0.08, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // Subtle crisp edge definition
    g.strokeStyle = kind === 'white' ? 'rgba(120,113,108,0.45)' : 'rgba(0,0,0,0.38)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, r - 0.5, 0, Math.PI * 2);
    g.stroke();

    map[kind] = c;
  }
  _ballSprites = map;
  return _ballSprites;
}

function getPrebakedTableCanvas() {
  if (_tableCanvas) return _tableCanvas;
  const S = 2; // 2x supersampled 720x1320
  const c = createOffscreen(TABLE_W * S, TABLE_H * S);
  if (!c) return null;
  const g = c.getContext('2d');
  if (!g) return null;

  g.save();
  g.scale(S, S);

  // 1. Outer Mahogany / Rosewood Cabinet Frame
  const frameGrad = g.createLinearGradient(0, 0, TABLE_W, TABLE_H);
  frameGrad.addColorStop(0, '#5A2C14');
  frameGrad.addColorStop(0.25, '#3E1C0B');
  frameGrad.addColorStop(0.55, '#4F240F');
  frameGrad.addColorStop(0.85, '#2E1306');
  frameGrad.addColorStop(1, '#4A210D');
  roundRectPath(g, 0, 0, TABLE_W, TABLE_H, 24);
  g.fillStyle = frameGrad;
  g.fill();

  // Subtle wood grain lines inside outer rails
  g.save();
  roundRectPath(g, 2, 2, TABLE_W - 4, TABLE_H - 4, 22);
  g.clip();
  g.strokeStyle = 'rgba(255, 200, 150, 0.045)';
  g.lineWidth = 1.2;
  for (let i = 0; i < 42; i++) {
    const yy = i * 16 + 4;
    g.beginPath();
    g.moveTo(0, yy);
    g.bezierCurveTo(120, yy + ((i % 3) - 1) * 4, 240, yy - ((i % 2) * 3), TABLE_W, yy);
    g.stroke();
  }
  g.restore();

  // Beveled outer highlight & inner shadow border on mahogany rail
  roundRectPath(g, 1.5, 1.5, TABLE_W - 3, TABLE_H - 3, 23);
  g.strokeStyle = 'rgba(254, 215, 170, 0.24)';
  g.lineWidth = 2;
  g.stroke();

  roundRectPath(g, 20, 20, TABLE_W - 40, TABLE_H - 40, 10);
  g.fillStyle = '#1B0B04';
  g.fill();

  // 2. Inner Tournament Cushion Rim (Dark Strachan Emerald Bevel)
  roundRectPath(g, 23, 23, TABLE_W - 46, TABLE_H - 46, 8);
  g.fillStyle = '#074228';
  g.fill();

  // 3. Strachan 6811 Championship Wool Baize
  g.save();
  roundRectPath(g, FELT.l, FELT.t, FELT.w, FELT.h, 3);
  g.clip();

  const baizeGrad = g.createRadialGradient(TABLE_W * 0.5, TABLE_H * 0.45, 20, TABLE_W * 0.5, TABLE_H * 0.48, 380);
  baizeGrad.addColorStop(0, '#138252');
  baizeGrad.addColorStop(0.45, '#0F6B43');
  baizeGrad.addColorStop(0.82, '#0A5132');
  baizeGrad.addColorStop(1, '#073B24');
  g.fillStyle = baizeGrad;
  g.fillRect(FELT.l, FELT.t, FELT.w, FELT.h);

  // Subtle woven wool baize nap texture (seeded deterministic dots)
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 2400; i++) {
    const nx = FELT.l + rand() * FELT.w;
    const ny = FELT.t + rand() * FELT.h;
    g.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.022)' : 'rgba(0,0,0,0.032)';
    g.fillRect(nx, ny, 1.4, 2.2);
  }

  // Subtle directional brushing stripe along baize length
  for (let sx = FELT.l; sx < FELT.r; sx += 24) {
    g.fillStyle = ((sx / 24) | 0) % 2 === 0 ? 'rgba(255,255,255,0.014)' : 'rgba(0,0,0,0.014)';
    g.fillRect(sx, FELT.t, 12, FELT.h);
  }

  // Overhead tungsten light cone softly illuminating center-top zone
  const spot = g.createRadialGradient(180, 290, 12, 180, 320, 240);
  spot.addColorStop(0, 'rgba(254, 249, 195, 0.085)');
  spot.addColorStop(0.6, 'rgba(254, 249, 195, 0.025)');
  spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = spot;
  g.fillRect(FELT.l, FELT.t, FELT.w, FELT.h);

  // Inner cushion shadows cast onto the wool cloth
  const topSh = g.createLinearGradient(0, FELT.t, 0, FELT.t + 16);
  topSh.addColorStop(0, 'rgba(0,0,0,0.44)');
  topSh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = topSh;
  g.fillRect(FELT.l, FELT.t, FELT.w, 16);

  const botSh = g.createLinearGradient(0, FELT.b, 0, FELT.b - 14);
  botSh.addColorStop(0, 'rgba(0,0,0,0.36)');
  botSh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = botSh;
  g.fillRect(FELT.l, FELT.b - 14, FELT.w, 14);

  const leftSh = g.createLinearGradient(FELT.l, 0, FELT.l + 14, 0);
  leftSh.addColorStop(0, 'rgba(0,0,0,0.42)');
  leftSh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = leftSh;
  g.fillRect(FELT.l, FELT.t, 14, FELT.h);

  const rightSh = g.createLinearGradient(FELT.r, 0, FELT.r - 14, 0);
  rightSh.addColorStop(0, 'rgba(0,0,0,0.36)');
  rightSh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rightSh;
  g.fillRect(FELT.r - 14, FELT.t, 14, FELT.h);

  // 4. Regulation Ivory Baulk Line, D-Zone & Spots
  g.strokeStyle = 'rgba(241, 245, 249, 0.34)';
  g.lineWidth = 1.4;
  // Baulk line at y = 530
  g.beginPath();
  g.moveTo(FELT.l, 530);
  g.lineTo(FELT.r, 530);
  g.stroke();

  // Regulation D semicircle opening toward bottom cushion
  g.beginPath();
  g.arc(180, 530, 54, 0, Math.PI, false);
  g.stroke();

  // Subtle regulation spots (Blue center, Pink, Black)
  g.fillStyle = 'rgba(241, 245, 249, 0.38)';
  for (const [sx, sy] of [[180, 330], [180, 185], [180, 92], [180, 530]]) {
    g.beginPath();
    g.arc(sx, sy, 2.2, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();

  // Crisp inner cushion bevel highlight lines
  g.strokeStyle = 'rgba(74, 222, 128, 0.22)';
  g.lineWidth = 1.2;
  // Top cushion nose
  g.beginPath();
  g.moveTo(54, FELT.t);
  g.lineTo(TABLE_W - 54, FELT.t);
  // Bottom cushion nose
  g.moveTo(54, FELT.b);
  g.lineTo(TABLE_W - 54, FELT.b);
  // Left cushion noses
  g.moveTo(FELT.l, 54);
  g.lineTo(FELT.l, 310);
  g.moveTo(FELT.l, 350);
  g.lineTo(FELT.l, TABLE_H - 54);
  // Right cushion noses
  g.moveTo(FELT.r, 54);
  g.lineTo(FELT.r, 310);
  g.moveTo(FELT.r, 350);
  g.lineTo(FELT.r, TABLE_H - 54);
  g.stroke();

  // 5. Cast-Brass Corner & Side Pocket Plates
  function drawBrassCornerPlate(px, py, sx, sy) {
    g.save();
    g.translate(px, py);
    g.scale(sx, sy);
    const bg = g.createLinearGradient(0, 0, 54, 54);
    bg.addColorStop(0, '#FDE68A');
    bg.addColorStop(0.35, '#D4AF37');
    bg.addColorStop(0.7, '#926F1B');
    bg.addColorStop(1, '#F5D061');
    g.fillStyle = bg;
    g.beginPath();
    g.moveTo(0, 22);
    g.quadraticCurveTo(0, 0, 22, 0);
    g.lineTo(54, 0);
    g.lineTo(54, 22);
    g.lineTo(28, 22);
    g.lineTo(22, 28);
    g.lineTo(22, 54);
    g.lineTo(0, 54);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(69, 26, 3, 0.55)';
    g.lineWidth = 1.1;
    g.stroke();
    // Brass rivets
    g.fillStyle = '#78350F';
    for (const [rx, ry] of [[44, 11], [11, 44]]) {
      g.beginPath();
      g.arc(rx, ry, 2, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  drawBrassCornerPlate(0, 0, 1, 1);
  drawBrassCornerPlate(TABLE_W, 0, -1, 1);
  drawBrassCornerPlate(0, TABLE_H, 1, -1);
  drawBrassCornerPlate(TABLE_W, TABLE_H, -1, -1);

  // Side pocket brass plates (ML & MR)
  for (const side of [-1, 1]) {
    g.save();
    const x0 = side < 0 ? 0 : TABLE_W - 22;
    const bg = g.createLinearGradient(x0, 304, x0 + 22, 356);
    bg.addColorStop(0, '#FDE68A');
    bg.addColorStop(0.48, '#C9A02C');
    bg.addColorStop(1, '#8A6615');
    roundRectPath(g, x0, 303, 22, 54, 4);
    g.fillStyle = bg;
    g.fill();
    g.strokeStyle = 'rgba(69, 26, 3, 0.55)';
    g.lineWidth = 1.1;
    g.stroke();
    g.fillStyle = '#78350F';
    for (const ry of [311, 349]) {
      g.beginPath();
      g.arc(x0 + 11, ry, 1.8, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  // Mother-of-pearl / Brass Diamond Sights along the mahogany rails
  function drawSight(x, y) {
    g.save();
    g.translate(x, y);
    g.fillStyle = '#FEF3C7';
    g.beginPath();
    g.moveTo(0, -3.4);
    g.lineTo(3.4, 0);
    g.lineTo(0, 3.4);
    g.lineTo(-3.4, 0);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(180, 83, 9, 0.7)';
    g.lineWidth = 0.8;
    g.stroke();
    g.restore();
  }

  for (const sy of [112, 185, 258, 402, 475, 548]) {
    drawSight(11.5, sy);
    drawSight(TABLE_W - 11.5, sy);
  }
  for (const sx of [105, 180, 255]) {
    drawSight(sx, 11.5);
    drawSight(sx, TABLE_H - 11.5);
  }

  // 6. Deep Leather Pocket Chutes (6 pockets)
  for (const pk of POCKETS) {
    // Outer leather collar
    g.fillStyle = '#1C0E07';
    g.beginPath();
    g.arc(pk.x, pk.y, pk.r + 2.5, 0, Math.PI * 2);
    g.fill();

    // Inner deep pocket well
    const pg = g.createRadialGradient(pk.x, pk.y, 2, pk.x, pk.y, pk.r);
    pg.addColorStop(0, '#010302');
    pg.addColorStop(0.68, '#050B08');
    pg.addColorStop(1, '#1A2420');
    g.fillStyle = pg;
    g.beginPath();
    g.arc(pk.x, pk.y, pk.r, 0, Math.PI * 2);
    g.fill();

    // Brass inner lip sheen
    g.strokeStyle = 'rgba(253, 224, 71, 0.34)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(pk.x, pk.y, pk.r + 1.2, 0, Math.PI * 2);
    g.stroke();
  }

  g.restore();
  _tableCanvas = c;
  return _tableCanvas;
}

// ---------- Procedural WebAudio Snooker Synthesizer ----------

function createSnookerAudio() {
  let ctx = null;
  let muted = false;
  let lastClackMs = 0;
  let lastWallMs = 0;

  function ensure() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        try { ctx = new AC(); } catch (_) { ctx = null; }
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    ensure();
  }

  function playCueStrike(power = 0.85) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const vol = 0.18 + power * 0.24;

    // 1. Crisp leather-tip thwack (short filtered noise)
    const bufLen = Math.floor(c.sampleRate * 0.038);
    const buf = c.createBuffer(1, bufLen, c.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.22));
    }
    const noise = c.createBufferSource();
    noise.buffer = buf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1650 + power * 600, now);
    bp.Q.value = 1.4;
    const ng = c.createGain();
    ng.gain.setValueAtTime(vol * 1.1, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    noise.connect(bp).connect(ng).connect(c.destination);
    noise.start(now);

    // 2. Ash cue woody punch
    const osc = c.createOscillator();
    const og = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240 + power * 70, now);
    osc.frequency.exponentialRampToValueAtTime(82, now + 0.075);
    og.gain.setValueAtTime(vol * 0.85, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(og).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  function playBallClack(relSpeed) {
    const c = ensure();
    if (!c) return;
    const nowMs = performance.now();
    if (nowMs - lastClackMs < 18) return;
    lastClackMs = nowMs;

    const now = c.currentTime;
    const intensity = clamp(relSpeed / 1000, 0.08, 1.0);
    const vol = 0.06 + intensity * 0.22;

    // Phenolic resin twin-peak ring (classic snooker "clack!")
    const freqs = [2280 + intensity * 380, 3840 + intensity * 450];
    freqs.forEach((f, idx) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.84, now + 0.028);
      g.gain.setValueAtTime(vol * (idx === 0 ? 0.85 : 0.45), now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.032);
      osc.connect(g).connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.035);
    });
  }

  function playCushionThud(speed) {
    const c = ensure();
    if (!c) return;
    const nowMs = performance.now();
    if (nowMs - lastWallMs < 32) return;
    lastWallMs = nowMs;

    const now = c.currentTime;
    const intensity = clamp(speed / 900, 0.1, 1.0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125 + intensity * 35, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.065);
    g.gain.setValueAtTime(0.05 + intensity * 0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  function playPocketDrop(comboIdx, isCueScratch = false) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;

    // Pocket leather rattle-clunk
    const thud = c.createOscillator();
    const tg = c.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(175, now);
    thud.frequency.exponentialRampToValueAtTime(62, now + 0.09);
    tg.gain.setValueAtTime(0.2, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    thud.connect(tg).connect(c.destination);
    thud.start(now);
    thud.stop(now + 0.1);

    if (isCueScratch) {
      // Comical foul double-tone
      [220, 146.8].forEach((freq, i) => {
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = 'sawtooth';
        const lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 620;
        const t0 = now + i * 0.14;
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.12, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
        osc.connect(lp).connect(g).connect(c.destination);
        osc.start(t0);
        osc.stop(t0 + 0.24);
      });
      return;
    }

    // Classy ascending Crucible chime for each consecutive ball potted!
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const f = scale[Math.min(scale.length - 1, Math.max(0, comboIdx - 1))];
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now + 0.02);
    g.gain.setValueAtTime(0.16, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(g).connect(c.destination);
    osc.start(now + 0.02);
    osc.stop(now + 0.34);
  }

  function playMiracleFanfare() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5];
    notes.forEach((f, idx) => {
      const t0 = now + idx * 0.065;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = idx >= 4 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.14, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.58);
      osc.connect(g).connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + 0.6);
    });
  }

  function playClick() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.045);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  return {
    unlock,
    playCueStrike,
    playBallClack,
    playCushionThud,
    playPocketDrop,
    playMiracleFanfare,
    playClick,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (!muted) playClick();
      return muted;
    },
  };
}

// ---------- Core Game Factory ----------

export function createSnookerCore({ isFeed = false } = {}) {
  const audio = createSnookerAudio();
  const juice = createJuice();

  let active = false;
  let paused = false;
  let totalTime = 0;

  // Game phase: 'aim' -> 'strike' -> 'rolling' -> 'result'
  let phase = 'aim';
  let aimU = AIM_START_U;
  let curDeg = SWEET_DEG;
  let curPower = SWEET_POWER;

  // Shot telemetry (true raw clicked values vs physics launched values)
  let shotRawDeg = SWEET_DEG;
  let shotRawPower = SWEET_POWER;
  let shotLaunchDeg = SWEET_DEG;
  let shotLaunchPower = SWEET_POWER;
  let shotTier = 'normal'; // 'miracle_assist' | 'near_assist' | 'raw'
  let strikeProgress = 0;
  let physAccum = 0;
  let rollTime = 0;
  let restTimer = 0;
  let slowMoFactor = 1.0;

  // Frame scoring & outcome
  let balls = buildMiracleRack();
  let pottedCount = 0;
  let pottedPts = 0;
  let cueScratched = false;
  let maxBreakReached = false;
  let resultTimer = 0;
  let isNewRecord = false;
  let purePosterMode = false;
  let posterToastTimer = 0;
  let record = loadRecord();

  // Visual effects in table coordinate space
  let chalkPuffs = [];
  let pocketFlashes = [];
  let confetti = [];

  // Feed demo automation
  let feedWaitTimer = 0;
  let feedDemoCycle = 0;

  // Dynamic hit rects computed during draw()
  let lastSoundBtn = null;
  let lastReplayBtn = null;
  let lastShareBtn = null;
  let lastLayout = { scale: 1, tableX: 0, tableY: 0, w: 375, h: 812 };
  let aimFrozenTest = false;

  function resetFrame() {
    balls = buildMiracleRack();
    phase = 'aim';
    aimFrozenTest = false;
    aimU = AIM_START_U;
    const init = evalOscillator(aimU);
    curDeg = init.deg;
    curPower = init.power;
    strikeProgress = 0;
    physAccum = 0;
    rollTime = 0;
    restTimer = 0;
    slowMoFactor = 1.0;
    pottedCount = 0;
    pottedPts = 0;
    cueScratched = false;
    maxBreakReached = false;
    resultTimer = 0;
    isNewRecord = false;
    purePosterMode = false;
    posterToastTimer = 0;
    chalkPuffs = [];
    pocketFlashes = [];
    confetti = [];
    juice.clear();
  }

  function tableToScreen(tx, ty) {
    return {
      x: lastLayout.tableX + tx * lastLayout.scale,
      y: lastLayout.tableY + ty * lastLayout.scale,
    };
  }

  function spawnChalkPuff(tx, ty, rad, power) {
    const count = 14 + Math.round(power * 10);
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 1.15;
      const spd = 25 + Math.random() * (95 + power * 70);
      const a = rad - Math.PI * 0.5 + spread;
      chalkPuffs.push({
        x: tx + (Math.random() - 0.5) * 4,
        y: ty + (Math.random() - 0.5) * 4,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2.0 + Math.random() * 4.2,
        life: 0.34 + Math.random() * 0.28,
        maxLife: 0.62,
        color: i % 3 === 0 ? '#E0F2FE' : '#38BDF8',
      });
    }
  }

  function spawnPocketFlash(pk, ballKind) {
    const st = BALL_STYLES[ballKind] || BALL_STYLES.red;
    pocketFlashes.push({
      x: pk.x,
      y: pk.y,
      color: ballKind === 'white' ? '#FB7185' : (ballKind === 'black' ? '#FDE047' : st.glow),
      life: 0.52,
      maxLife: 0.52,
    });
  }

  function spawnVictoryConfetti() {
    confetti = [];
    const palette = ['#FDE047', '#F59E0B', '#34D399', '#F472B6', '#60A5FA', '#FFFBEB'];
    for (let i = 0; i < 64; i++) {
      confetti.push({
        x: Math.random() * lastLayout.w,
        y: -20 - Math.random() * lastLayout.h * 0.5,
        vx: (Math.random() - 0.5) * 58,
        vy: 55 + Math.random() * 115,
        w: 4 + Math.random() * 5,
        h: 7 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 7,
        color: palette[i % palette.length],
        swayPhase: Math.random() * Math.PI * 2,
      });
    }
  }

  function fireShot(rawDeg, rawPower, { bypassAssist = false } = {}) {
    if (phase !== 'aim') return;
    shotRawDeg = rawDeg;
    shotRawPower = clamp(rawPower, 0.22, 0.95);

    const degErr = Math.abs(shotRawDeg - SWEET_DEG);
    const powErr = Math.abs(shotRawPower - SWEET_POWER);

    if (!bypassAssist && degErr <= 1.35 && powErr <= 0.055) {
      shotLaunchDeg = SWEET_DEG;
      shotLaunchPower = SWEET_POWER;
      shotTier = 'miracle_assist';
    } else if (!bypassAssist && degErr <= 2.6 && powErr <= 0.11) {
      shotLaunchDeg = -5.7;
      shotLaunchPower = 0.85;
      shotTier = 'near_assist';
    } else {
      shotLaunchDeg = shotRawDeg;
      shotLaunchPower = shotRawPower;
      shotTier = 'raw';
    }

    curDeg = shotRawDeg;
    curPower = shotRawPower;
    phase = 'strike';
    strikeProgress = 0;
  }

  function executeCueImpact() {
    const cue = balls[0];
    const rad = (shotLaunchDeg * Math.PI) / 180;
    const speed = 340 + shotLaunchPower * 1260;
    cue.vx = Math.sin(rad) * speed;
    cue.vy = -Math.cos(rad) * speed;

    phase = 'rolling';
    physAccum = 0;
    rollTime = 0;
    restTimer = 0;

    if (!isFeed) {
      audio.playCueStrike(shotLaunchPower);
      const sc = tableToScreen(cue.x, cue.y);
      juice.punch(5 + shotLaunchPower * 6, Math.sin(rad), -Math.cos(rad), 0.012);
      juice.ring(sc.x, sc.y, 44 + shotLaunchPower * 22, shotTier === 'miracle_assist' ? '#FDE047' : '#BAE6FD');
    }
    spawnChalkPuff(cue.x, cue.y, rad, shotLaunchPower);
  }

  function finalizeFrame() {
    phase = 'result';
    resultTimer = 0;
    slowMoFactor = 1.0;

    if (isFeed) {
      feedWaitTimer = 2.0;
      return;
    }

    const netScore = Math.max(0, pottedPts - (cueScratched ? 4 : 0));
    const clearedAll = pottedCount === 6 && !cueScratched;
    record.frames += 1;
    if (clearedAll) record.clears += 1;
    if (netScore > record.bestScore) {
      record.bestScore = netScore;
      isNewRecord = true;
    }
    saveRecord(record);

    if (clearedAll) {
      maxBreakReached = true;
      audio.playMiracleFanfare();
      spawnVictoryConfetti();
      juice.flash('#FEF08A', 0.28, 0.25);
    }
  }

  function stepPhysics240Hz() {
    let anyMoving = false;
    rollTime += PHYS_STEP;

    // 1. Integrate position & check pocket capture BEFORE cushion walls (matches verified 240Hz solver verbatim!)
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b.potted) continue;

      b.x += b.vx * PHYS_STEP;
      b.y += b.vy * PHYS_STEP;

      const spdNow = Math.hypot(b.vx, b.vy);
      if (spdNow > 5) {
        b.rollPhase += spdNow * PHYS_STEP * 0.12;
        b.rollAng = Math.atan2(b.vy, b.vx);
      }

      // Pocket capture
      let dropped = false;
      for (let p = 0; p < POCKETS.length; p++) {
        const pk = POCKETS[p];
        const dx = b.x - pk.x;
        const dy = b.y - pk.y;
        if (dx * dx + dy * dy < pk.r * pk.r) {
          b.potted = true;
          b.vx = 0;
          b.vy = 0;
          b.potTime = rollTime;
          b.potPocket = pk;
          b.potAnim = 1.0;
          b.potStartX = b.x;
          b.potStartY = b.y;
          dropped = true;
          onBallPotted(b, pk);
          break;
        }
      }
      if (dropped) continue;

      // Wall cushion bounce (exact jaw clearances)
      const nearCornerY = b.y < FELT.t + 22 || b.y > FELT.b - 22;
      const nearMidY = Math.abs(b.y - 330) < 18;
      const nearCornerX = b.x < FELT.l + 22 || b.x > FELT.r - 22;
      let hitWallSpd = 0;

      if (!nearCornerY && !nearMidY) {
        if (b.x - BALL_R < FELT.l) {
          b.x = FELT.l + BALL_R;
          hitWallSpd = Math.abs(b.vx);
          b.vx = Math.abs(b.vx) * 0.82;
        } else if (b.x + BALL_R > FELT.r) {
          b.x = FELT.r - BALL_R;
          hitWallSpd = Math.abs(b.vx);
          b.vx = -Math.abs(b.vx) * 0.82;
        }
      }
      if (!nearCornerX) {
        if (b.y - BALL_R < FELT.t) {
          b.y = FELT.t + BALL_R;
          hitWallSpd = Math.max(hitWallSpd, Math.abs(b.vy));
          b.vy = Math.abs(b.vy) * 0.82;
        } else if (b.y + BALL_R > FELT.b) {
          b.y = FELT.b - BALL_R;
          hitWallSpd = Math.max(hitWallSpd, Math.abs(b.vy));
          b.vy = -Math.abs(b.vy) * 0.82;
        }
      }

      // Safety fallback: prevent a grazing jaw ball from ever leaving the felt bounds
      if (b.x < FELT.l - 4 || b.x > FELT.r + 4 || b.y < FELT.t - 4 || b.y > FELT.b + 4) {
        let bestPk = POCKETS[0];
        let bestD2 = Infinity;
        for (let p = 0; p < POCKETS.length; p++) {
          const pk = POCKETS[p];
          const d2 = (b.x - pk.x) ** 2 + (b.y - pk.y) ** 2;
          if (d2 < bestD2) { bestD2 = d2; bestPk = pk; }
        }
        if (bestD2 < (bestPk.r + 16) ** 2) {
          b.potted = true;
          b.vx = 0;
          b.vy = 0;
          b.potTime = rollTime;
          b.potPocket = bestPk;
          b.potAnim = 1.0;
          b.potStartX = b.x;
          b.potStartY = b.y;
          onBallPotted(b, bestPk);
          continue;
        } else {
          b.x = clamp(b.x, FELT.l + BALL_R, FELT.r - BALL_R);
          b.y = clamp(b.y, FELT.t + BALL_R, FELT.b - BALL_R);
          b.vx *= -0.75;
          b.vy *= -0.75;
        }
      }

      if (hitWallSpd > 30 && !isFeed) {
        audio.playCushionThud(hitWallSpd);
      }

      // Cloth friction
      const spd = Math.hypot(b.vx, b.vy);
      if (spd > 0) {
        const nextSpd = Math.max(0, spd - (155 + spd * 0.24) * PHYS_STEP);
        if (nextSpd < 4.5) {
          b.vx = 0;
          b.vy = 0;
        } else {
          const ratio = nextSpd / spd;
          b.vx *= ratio;
          b.vy *= ratio;
          anyMoving = true;
        }
      }
    }

    // 2. Pairwise elastic ball-ball collisions (exact verified constants!)
    const minD = BALL_R * 2;
    const minD2 = minD * minD;
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (a.potted) continue;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (b.potted) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0 && d2 < minD2) {
          const dist = Math.sqrt(d2);
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minD - dist) * 0.502;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            const imp = -(1 + 0.945) * vn * 0.5;
            a.vx -= imp * nx;
            a.vy -= imp * ny;
            b.vx += imp * nx;
            b.vy += imp * ny;

            const impactSpd = -vn;
            if (impactSpd > 35 && !isFeed) {
              audio.playBallClack(impactSpd);
              if (impactSpd > 320) {
                const mid = tableToScreen((a.x + b.x) * 0.5, (a.y + b.y) * 0.5);
                juice.ring(mid.x, mid.y, 26 + Math.min(28, impactSpd * 0.025), '#FFFBEB');
                juice.burst(mid.x, mid.y, 7, ['#FFFBEB', '#FDE047', '#E2E8F0'], 140, 3.2);
                if (impactSpd > 750) {
                  juice.addShake(4.5);
                }
              }
            }
          }
        }
      }
    }

    return anyMoving;
  }

  function onBallPotted(b, pk) {
    spawnPocketFlash(pk, b.kind);
    const sc = tableToScreen(pk.x, pk.y);
    const st = BALL_STYLES[b.kind] || BALL_STYLES.red;

    if (b.id === 'cue') {
      cueScratched = true;
      if (!isFeed) {
        audio.playPocketDrop(0, true);
        juice.addShake(9);
        juice.flash('#FB7185', 0.22, 0.16);
        juice.floatText(sc.x, sc.y, '洗袋犯规 -4', '#FDA4AF', 22);
      }
      return;
    }

    pottedCount += 1;
    pottedPts += b.pts;
    b.potOrder = pottedCount;

    if (!isFeed) {
      audio.playPocketDrop(pottedCount, false);
      juice.addShake(pottedCount >= 5 ? 7 : 3.5);
      juice.ring(sc.x, sc.y, 48 + pottedCount * 6, '#FDE047');
      juice.burst(sc.x, sc.y, 12 + pottedCount * 2, [st.light, '#FDE047', '#FFFBEB'], 190, 4.5);
      const label = pottedCount === 6 ? `清台 +${b.pts}!` : `+${b.pts}`;
      juice.floatText(sc.x, sc.y - 6, label, b.pts >= 5 ? '#FDE047' : '#FFFBEB', b.pts >= 5 ? 25 : 21);
    }
  }

  // Raycast helper for the aiming sightline (accurate first ball or rail hit!)
  function computeAimSightline(deg) {
    const cue = balls[0];
    const rad = (deg * Math.PI) / 180;
    const dx = Math.sin(rad);
    const dy = -Math.cos(rad);

    let bestT = 900;
    let hitBall = null;

    // Distance to felt walls (accounting for ball radius)
    if (dx < -1e-4) bestT = Math.min(bestT, (FELT.l + BALL_R - cue.x) / dx);
    if (dx > 1e-4) bestT = Math.min(bestT, (FELT.r - BALL_R - cue.x) / dx);
    if (dy < -1e-4) bestT = Math.min(bestT, (FELT.t + BALL_R - cue.y) / dy);
    if (dy > 1e-4) bestT = Math.min(bestT, (FELT.b - BALL_R - cue.y) / dy);

    // Distance to first target ball (center-to-center = 2 * BALL_R)
    const hitDist = BALL_R * 2;
    for (let i = 1; i < balls.length; i++) {
      const b = balls[i];
      if (b.potted) continue;
      const fx = cue.x - b.x;
      const fy = cue.y - b.y;
      const proj = fx * dx + fy * dy;
      const c = fx * fx + fy * fy - hitDist * hitDist;
      const disc = proj * proj - c;
      if (disc >= 0) {
        const t = -proj - Math.sqrt(disc);
        if (t > 0 && t < bestT) {
          bestT = t;
          hitBall = b;
        }
      }
    }

    const endX = cue.x + dx * bestT;
    const endY = cue.y + dy * bestT;
    let objDir = null;
    if (hitBall) {
      const nx = hitBall.x - endX;
      const ny = hitBall.y - endY;
      const len = Math.hypot(nx, ny) || 1;
      objDir = { x: nx / len, y: ny / len };
    }
    return { startX: cue.x, startY: cue.y, endX, endY, hitBall, objDir };
  }

  function evaluateOutcome() {
    const netScore = Math.max(0, pottedPts - (cueScratched ? 4 : 0));
    const degDelta = shotRawDeg - SWEET_DEG;
    const powDelta = Math.round((shotRawPower - SWEET_POWER) * 100);

    if (cueScratched) {
      return {
        badge: 'FOUL · 洗袋犯规',
        title: pottedCount > 0 ? '母球抢洞 · 痛失好局' : '母球洗袋 · 罚分 4 分',
        subtitle: pottedCount > 0
          ? `虽轰进 ${pottedCount} 球，但白球跟着溜进袋口，裁判无奈扣 4 分！`
          : '白球精准钻进袋口，对面球员已经提前收拾球杆笑了…',
        accent: '#FB7185',
        accentBg: 'rgba(225, 29, 72, 0.22)',
        netScore,
        isMiracle: false,
        degDelta,
        powDelta,
      };
    }

    if (pottedCount === 6) {
      return {
        badge: 'MAXIMUM BREAK · 一杆清台',
        title: '神之斯诺克 · 六球全收',
        subtitle: '角度与力度双峰合一！六球连环入袋，克鲁斯堡全场起立致敬！',
        accent: '#FDE047',
        accentBg: 'rgba(234, 179, 8, 0.24)',
        netScore,
        isMiracle: true,
        degDelta,
        powDelta,
      };
    }

    if (pottedCount >= 4) {
      return {
        badge: 'CENTURY FORM · 准神一杆',
        title: `神仙连袋 · 轰进 ${pottedCount} 球`,
        subtitle: '离满分一杆清台只差毫厘之差！瞄准双金标，下一杆必清台！',
        accent: '#FBBF24',
        accentBg: 'rgba(217, 119, 6, 0.22)',
        netScore,
        isMiracle: false,
        degDelta,
        powDelta,
      };
    }

    if (pottedCount >= 2) {
      return {
        badge: 'PRO SHOT · 职业连击',
        title: `精准破阵 · 斩获 ${pottedCount} 球`,
        subtitle: '走位凌厉已显球王潜质，等角度和力度同步过金标就能一杆清台！',
        accent: '#34D399',
        accentBg: 'rgba(16, 185, 129, 0.20)',
        netScore,
        isMiracle: false,
        degDelta,
        powDelta,
      };
    }

    if (pottedCount === 1) {
      return {
        badge: 'OPENING POT · 小试牛刀',
        title: '稳健开壶 · 进袋 1 球',
        subtitle: '成功打开局面！盯紧上方「角度 -5.5°」与「力度 85%」重合瞬间！',
        accent: '#60A5FA',
        accentBg: 'rgba(37, 99, 235, 0.22)',
        netScore,
        isMiracle: false,
        degDelta,
        powDelta,
      };
    }

    return {
      badge: 'NO POT · 惜败脱靶',
      title: '空杆擦肩 · 颗粒无收',
      subtitle: '球杆稍偏了一点点！耐心等双金标同时闪耀，一击引爆全场！',
      accent: '#CBD5E1',
      accentBg: 'rgba(100, 116, 139, 0.24)',
      netScore,
      isMiracle: false,
      degDelta,
      powDelta,
    };
  }

  // ---------- Lifecycle & Update ----------

  function update(rawDt) {
    if (!active || paused) return;
    const dt = Math.min(0.05, rawDt);
    totalTime += dt;
    juice.update(dt);

    if (posterToastTimer > 0) {
      posterToastTimer = Math.max(0, posterToastTimer - dt);
    }

    // Update table VFX (chalk puffs, pocket flashes, pocket drop animations)
    for (let i = chalkPuffs.length - 1; i >= 0; i--) {
      const p = chalkPuffs[i];
      p.life -= dt;
      if (p.life <= 0) { chalkPuffs.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-5.2 * dt);
      p.vy *= Math.exp(-5.2 * dt);
      p.r += dt * 4.5;
    }

    for (let i = pocketFlashes.length - 1; i >= 0; i--) {
      pocketFlashes[i].life -= dt;
      if (pocketFlashes[i].life <= 0) pocketFlashes.splice(i, 1);
    }

    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b.potted && b.potAnim > 0) {
        b.potAnim = Math.max(0, b.potAnim - dt * 3.6);
      }
      if (!b.potted && phase === 'rolling') {
        const sp = Math.hypot(b.vx, b.vy);
        if (sp > 220) {
          b.trail.push({ x: b.x, y: b.y, a: 0.42 });
          if (b.trail.length > 7) b.trail.shift();
        }
      }
      for (let t = b.trail.length - 1; t >= 0; t--) {
        b.trail[t].a -= dt * 2.4;
        if (b.trail[t].a <= 0) b.trail.splice(t, 1);
      }
    }

    // Confetti update
    for (let i = 0; i < confetti.length; i++) {
      const c = confetti[i];
      c.y += c.vy * dt;
      c.x += (c.vx + Math.sin(totalTime * 3.2 + c.swayPhase) * 28) * dt;
      c.rot += c.vrot * dt;
      if (c.y > lastLayout.h + 24) {
        c.y = -18;
        c.x = Math.random() * lastLayout.w;
      }
    }

    if (phase === 'aim') {
      if (!aimFrozenTest) {
        aimU += AIM_OMEGA * dt;
      }
      const osc = evalOscillator(aimU);
      curDeg = osc.deg;
      curPower = osc.power;

      // In Feed preview mode, automatically fire showcase shots!
      if (isFeed) {
        // Aim smoothly until hitting the golden sweet spot (u wraps around 0 mod 4*PI)
        const modU = ((aimU % (Math.PI * 4)) + Math.PI * 4) % (Math.PI * 4);
        const nearZero = modU < 0.08 || modU > Math.PI * 4 - 0.08;
        if (nearZero && aimU > -0.1) {
          feedDemoCycle += 1;
          if (feedDemoCycle % 2 === 1) {
            fireShot(SWEET_DEG, SWEET_POWER, { bypassAssist: false });
          } else {
            fireShot(-5.7, 0.85, { bypassAssist: true });
          }
        }
      }
    } else if (phase === 'strike') {
      strikeProgress += dt / 0.085;
      if (strikeProgress >= 1) {
        strikeProgress = 1;
        executeCueImpact();
      }
    } else if (phase === 'rolling') {
      // Dramatic Crucible slow-mo when 4+ balls have potted on a miracle run
      const wantSlow = !isFeed && pottedCount >= 4 && pottedCount < 6 && !cueScratched && rollTime < 2.2;
      const targetScale = wantSlow ? 0.45 : 1.0;
      slowMoFactor += (targetScale - slowMoFactor) * Math.min(1, dt * 8);

      physAccum += dt * slowMoFactor;
      let anyMoving = false;
      let guard = 0;
      while (physAccum >= PHYS_STEP && guard < 18) {
        anyMoving = stepPhysics240Hz();
        physAccum -= PHYS_STEP;
        guard += 1;
      }

      if (!anyMoving) {
        restTimer += dt;
        if (restTimer >= 0.42 || rollTime > 7.5) {
          finalizeFrame();
        }
      } else {
        restTimer = 0;
        if (rollTime > 7.5) {
          finalizeFrame();
        }
      }
    } else if (phase === 'result') {
      resultTimer += dt;
      if (isFeed) {
        feedWaitTimer -= dt;
        if (feedWaitTimer <= 0) {
          resetFrame();
        }
      }
    }
  }

  function pointer(type, pt) {
    if (isFeed || type !== 'pointerdown') return;
    audio.unlock();

    // Pure screenshot poster mode: tap anywhere to return to settlement card
    if (phase === 'result' && purePosterMode) {
      audio.playClick();
      purePosterMode = false;
      return;
    }

    // Sound toggle button
    if (lastSoundBtn && hitRect(pt, lastSoundBtn)) {
      audio.toggleMute();
      return;
    }

    // Strictly ONE tap during aim phase!
    if (phase === 'aim') {
      fireShot(curDeg, curPower);
      return;
    }

    // During strike or rolling: ignore taps completely ("只能点击一次")!
    if (phase === 'strike' || phase === 'rolling') {
      return;
    }

    // Result screen actions
    if (phase === 'result' && resultTimer > 0.25) {
      if (lastReplayBtn && hitRect(pt, lastReplayBtn)) {
        audio.playClick();
        resetFrame();
        return;
      }
      if (lastShareBtn && hitRect(pt, lastShareBtn)) {
        audio.playClick();
        purePosterMode = true;
        posterToastTimer = 2.6;
        return;
      }
    }
  }

  // ---------- Rendering ----------

  function drawArenaBackground(ctx, w, h) {
    // Deep Crucible snooker hall ambience (rich dark emerald-charcoal vignette)
    const g = ctx.createRadialGradient(w * 0.5, h * 0.42, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    g.addColorStop(0, '#102A20');
    g.addColorStop(0.5, '#081812');
    g.addColorStop(1, '#040A08');
    ctx.fillStyle = g;
    ctx.fillRect(-30, -30, w + 60, h + 60);

    // Subtle overhead warm broadcast light halo
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.26, 10, w * 0.5, h * 0.35, w * 0.62);
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.065)');
    glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }

  function drawCueStickAndSight(ctx) {
    const cue = balls[0];
    if (!cue || cue.potted) return;
    if (phase !== 'aim' && phase !== 'strike') return;

    const rad = (curDeg * Math.PI) / 180;
    const dx = Math.sin(rad);
    const dy = -Math.cos(rad);

    // How close are we to the golden double-alignment window?
    const degProx = clamp(1 - Math.abs(curDeg - SWEET_DEG) / 4.0, 0, 1);
    const powProx = clamp(1 - Math.abs(curPower - SWEET_POWER) / 0.14, 0, 1);
    const goldSync = degProx * powProx;

    // 1. Pro aiming laser sightline & ghost ball contact preview
    if (phase === 'aim') {
      const sight = computeAimSightline(curDeg);

      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([5.5, 5.5]);
      ctx.lineDashOffset = -totalTime * 28;
      ctx.moveTo(sight.startX, sight.startY);
      ctx.lineTo(sight.endX, sight.endY);
      ctx.strokeStyle = goldSync > 0.45
        ? `rgba(253, 224, 71, ${0.58 + goldSync * 0.38})`
        : 'rgba(255, 255, 255, 0.52)';
      ctx.lineWidth = goldSync > 0.5 ? 2.1 : 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      // Ghost ball ring at impact point
      ctx.beginPath();
      ctx.arc(sight.endX, sight.endY, BALL_R, 0, Math.PI * 2);
      ctx.strokeStyle = goldSync > 0.45
        ? `rgba(253, 224, 71, ${0.65 + goldSync * 0.35})`
        : 'rgba(255, 255, 255, 0.46)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Short post-impact object ball deflection indicator
      if (sight.hitBall && sight.objDir) {
        ctx.beginPath();
        ctx.moveTo(sight.hitBall.x, sight.hitBall.y);
        ctx.lineTo(sight.hitBall.x + sight.objDir.x * 46, sight.hitBall.y + sight.objDir.y * 46);
        ctx.strokeStyle = goldSync > 0.5
          ? 'rgba(253, 224, 71, 0.85)'
          : 'rgba(134, 239, 172, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Golden resonance halo around cue ball when Angle + Power lock in!
      if (goldSync > 0.35) {
        const pulseR = BALL_R + 5 + Math.sin(totalTime * 16) * 2.5;
        ctx.beginPath();
        ctx.arc(cue.x, cue.y, pulseR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(253, 224, 71, ${goldSync * 0.9})`;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Authentic Two-Piece Ash / Ebony / Brass Snooker Cue Stick
    // Pull-back distance reflects LIVE power (so player FEELS the force visually!)
    let tipGap = 15 + curPower * 54;
    if (phase === 'strike') {
      // Snap forward sharply into the cue ball
      const easeIn = strikeProgress * strikeProgress;
      tipGap = (15 + shotRawPower * 54) * (1 - easeIn) + (BALL_R - 1) * easeIn;
    }

    const cueLen = 136;
    ctx.save();
    ctx.translate(cue.x, cue.y);
    // Align +Y axis backward along the opposite of shot direction (-dx, -dy)
    // Since shot direction is (sin(rad), -cos(rad)), rotating by `rad` puts (0, -1) along shot dir and (0, +1) behind the ball!
    ctx.rotate(rad);

    // Subtle cue drop shadow onto the baize
    ctx.save();
    ctx.translate(4, 5);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.moveTo(-2.4, tipGap);
    ctx.lineTo(2.4, tipGap);
    ctx.lineTo(5.4, tipGap + cueLen);
    ctx.lineTo(-5.4, tipGap + cueLen);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Blue Elkmaster chalked leather tip
    ctx.fillStyle = '#0284C7';
    roundRectPath(ctx, -2.5, tipGap, 5, 4.5, 1.5);
    ctx.fill();

    // Brass ferrule
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(-2.6, tipGap + 4.2, 5.2, 5.2);

    // Tapered North American ash wood shaft
    const shaftGrad = ctx.createLinearGradient(-4, 0, 4, 0);
    shaftGrad.addColorStop(0, '#B4824E');
    shaftGrad.addColorStop(0.35, '#F6DEC0');
    shaftGrad.addColorStop(0.7, '#E2BA8A');
    shaftGrad.addColorStop(1, '#8C5B2E');
    ctx.fillStyle = shaftGrad;
    ctx.beginPath();
    ctx.moveTo(-2.6, tipGap + 9.2);
    ctx.lineTo(2.6, tipGap + 9.2);
    ctx.lineTo(4.1, tipGap + 84);
    ctx.lineTo(-4.1, tipGap + 84);
    ctx.closePath();
    ctx.fill();

    // Brass center joint ring
    ctx.fillStyle = '#EAB308';
    ctx.fillRect(-4.2, tipGap + 82, 8.4, 4.2);

    // Hand-spliced dark ebony butt with classic snooker chevron inlays
    const buttGrad = ctx.createLinearGradient(-5.5, 0, 5.5, 0);
    buttGrad.addColorStop(0, '#0F172A');
    buttGrad.addColorStop(0.35, '#334155');
    buttGrad.addColorStop(0.7, '#1E293B');
    buttGrad.addColorStop(1, '#020617');
    ctx.fillStyle = buttGrad;
    ctx.beginPath();
    ctx.moveTo(-4.1, tipGap + 86.2);
    ctx.lineTo(4.1, tipGap + 86.2);
    ctx.lineTo(5.5, tipGap + cueLen);
    ctx.lineTo(-5.5, tipGap + cueLen);
    ctx.closePath();
    ctx.fill();

    // Classic maple/gold splice arrow on ebony butt
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(0, tipGap + 90);
    ctx.lineTo(3.1, tipGap + 114);
    ctx.lineTo(0, tipGap + 109);
    ctx.lineTo(-3.1, tipGap + 114);
    ctx.closePath();
    ctx.fill();

    // Golden alignment aura along the ferrule when near miracle sweet spot!
    if (phase === 'aim' && goldSync > 0.4) {
      ctx.strokeStyle = `rgba(253, 224, 71, ${goldSync * 0.9})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, tipGap + 4, 7 + goldSync * 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawTableScene(ctx, w, h, safe) {
    const isShort = h < 700;
    const topMargin = isFeed
      ? (safe.top + 46)
      : (safe.top + (isShort ? 74 : 84));
    const botMargin = isFeed
      ? (h - safe.bottom + 84)
      : (h - safe.bottom + (isShort ? 58 : 72));

    const availW = Math.min(w - 22, safe.right - safe.left - 8);
    const availH = Math.max(240, h - topMargin - botMargin);
    const scale = Math.min(availW / TABLE_W, availH / TABLE_H);

    const drawW = TABLE_W * scale;
    const drawH = TABLE_H * scale;
    const tableX = (w - drawW) * 0.5;
    const tableY = topMargin + (availH - drawH) * (isFeed ? 0.48 : 0.28);

    lastLayout = { scale, tableX, tableY, w, h };

    ctx.save();
    ctx.translate(tableX, tableY);
    ctx.scale(scale, scale);

    // Table ambient drop shadow on Crucible hall floor
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    roundRectPath(ctx, -6, 6, TABLE_W + 12, TABLE_H + 10, 28);
    ctx.fill();
    ctx.restore();

    // Draw 2x pre-baked Crucible table
    const tableImg = getPrebakedTableCanvas();
    if (tableImg) {
      ctx.drawImage(tableImg, 0, 0, TABLE_W, TABLE_H);
    }

    // Pocket flash ripples
    for (let i = 0; i < pocketFlashes.length; i++) {
      const f = pocketFlashes[i];
      const p = 1 - f.life / f.maxLife;
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 3.2 * (1 - p) + 1;
      ctx.beginPath();
      ctx.arc(f.x, f.y, POCKET_R * (0.7 + p * 1.15), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Ball motion trails (subtle silk streaks on high-speed breaks)
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b.trail.length < 2) continue;
      const st = BALL_STYLES[b.kind] || BALL_STYLES.white;
      for (let t = 0; t < b.trail.length; t++) {
        const pt = b.trail[t];
        const frac = (t + 1) / b.trail.length;
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.a * 0.35 * frac);
        ctx.fillStyle = st.glow;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, BALL_R * (0.35 + frac * 0.45), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Draw pre-baked 3D phenolic balls (and shrinking spiral pocket-drop animation)
    const sprites = getPrebakedBallSprites();
    const spriteDraw = BALL_R * 2.38; // accounts for 0.42 radius inside 128x128 sprite canvas

    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      const sp = sprites[b.kind];
      if (!sp) continue;

      if (b.potted) {
        if (b.potAnim <= 0 || !b.potPocket) continue;
        const p = 1 - b.potAnim; // 0 -> 1
        const px = b.potStartX + (b.potPocket.x - b.potStartX) * p;
        const py = b.potStartY + (b.potPocket.y - b.potStartY) * p;
        const sc = Math.max(0.12, 1 - p * 0.72);
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.potAnim);
        ctx.drawImage(sp, px - spriteDraw * 0.5 * sc, py - spriteDraw * 0.5 * sc, spriteDraw * sc, spriteDraw * sc);
        ctx.restore();
        continue;
      }

      ctx.drawImage(sp, b.x - spriteDraw * 0.5, b.y - spriteDraw * 0.5, spriteDraw, spriteDraw);

      // Subtle rolling sheen dot on cue ball so spin/motion reads vividly
      if (b.id === 'cue' && Math.hypot(b.vx, b.vy) > 12) {
        const dotX = b.x + Math.cos(b.rollAng) * Math.sin(b.rollPhase) * (BALL_R * 0.45);
        const dotY = b.y + Math.sin(b.rollAng) * Math.sin(b.rollPhase) * (BALL_R * 0.45);
        ctx.fillStyle = 'rgba(220, 38, 38, 0.55)';
        ctx.beginPath();
        ctx.arc(dotX, dotY, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Chalk dust puffs
    for (let i = 0; i < chalkPuffs.length; i++) {
      const p = chalkPuffs[i];
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.65;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Aiming sightline & cue stick
    drawCueStickAndSight(ctx);

    ctx.restore();
  }

  function drawTopTelemetryHUD(ctx, w, h, safe) {
    if (isFeed || phase === 'result') return;

    const isShort = h < 700;
    const hudW = Math.min(346, w - 20);
    const hudH = isShort ? 66 : 72;
    const hudX = (w - hudW) * 0.5;
    const hudY = safe.top + 4;

    // Dark-walnut & brass broadcast panel
    ctx.save();
    roundRectPath(ctx, hudX, hudY, hudW, hudH, 14);
    ctx.fillStyle = 'rgba(9, 22, 17, 0.90)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.48)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Row 1: 6-ball live status pips + Break score / frame badge
    const row1Y = hudY + (isShort ? 18 : 20);
    const targetBalls = balls.slice(1).sort((a, b) => a.order - b.order);
    const sprites = getPrebakedBallSprites();
    const pipStartX = hudX + 18;
    const pipGap = 24;

    for (let i = 0; i < targetBalls.length; i++) {
      const tb = targetBalls[i];
      const px = pipStartX + i * pipGap;
      const sp = sprites[tb.kind];
      ctx.save();
      if (tb.potted) {
        // Glow halo for potted ball
        ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
        ctx.beginPath();
        ctx.arc(px, row1Y, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = 0.38;
      }
      if (sp) {
        ctx.drawImage(sp, px - 9.5, row1Y - 9.5, 19, 19);
      }
      if (tb.potted) {
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px, row1Y, 8.2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Right side of Row 1: live score / frame badge + embedded mute button (zero table pocket overlap!)
    const sndX = hudX + hudW - 19;
    const sndY = row1Y;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.arc(sndX, sndY, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = '#FEF3C7';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(audio.muted ? '🔇' : '🔊', sndX, sndY + 0.5);
    ctx.restore();
    lastSoundBtn = { x: sndX - 18, y: sndY - 18, w: 36, h: 36 };

    const rightX = hudX + hudW - 38;
    if (phase === 'aim') {
      fillFittedText(ctx, '仅此一杆 · 满分21', rightX, row1Y, 132, 12, {
        align: 'right',
        weight: 800,
        color: '#FDE68A',
      });
    } else {
      const liveNet = Math.max(0, pottedPts - (cueScratched ? 4 : 0));
      const scoreText = cueScratched ? `洗袋犯规 · ${liveNet}分` : `进洞 ${pottedCount}/6 · ${liveNet}分`;
      fillFittedText(ctx, scoreText, rightX, row1Y, 146, 13, {
        align: 'right',
        weight: 900,
        color: cueScratched ? '#FDA4AF' : (pottedCount === 6 ? '#FDE047' : '#6EE7B7'),
      });
    }

    // Divider line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hudX + 12, hudY + (isShort ? 33 : 36));
    ctx.lineTo(hudX + hudW - 12, hudY + (isShort ? 33 : 36));
    ctx.stroke();

    // Row 2: Dual Precision Telemetry Bars (Angle + Power)
    const row2Y = hudY + (isShort ? 49 : 53);
    const colGap = 12;
    const colW = (hudW - 24 - colGap) * 0.5;
    const leftX = hudX + 12;
    const rightColX = leftX + colW + colGap;

    const showDeg = phase === 'aim' ? curDeg : shotRawDeg;
    const showPow = phase === 'aim' ? curPower : shotRawPower;
    const degHit = Math.abs(showDeg - SWEET_DEG) <= 1.35;
    const powHit = Math.abs(showPow - SWEET_POWER) <= 0.055;

    // -- Left: Angle Meter (-26.5° to +15.5°, gold tick at -5.5° = exact center 0.5!) --
    const degFrac = clamp((showDeg - (SWEET_DEG - 21)) / 42, 0, 1);
    fillFittedText(ctx, '角度', leftX, row2Y - 6, 36, 10.5, {
      align: 'left', weight: 700, color: '#94A3B8',
    });
    fillFittedText(ctx, `${showDeg >= 0 ? '+' : ''}${showDeg.toFixed(1)}°`, leftX + colW, row2Y - 6, 62, 11.5, {
      align: 'right', weight: 900, color: degHit ? '#FDE047' : '#F8FAFC',
    });

    const barH = 7;
    const barY = row2Y + 4;
    roundRectPath(ctx, leftX, barY, colW, barH, 3.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fill();

    // Sweet zone gold highlight band around 0.5
    const degSweetX = leftX + colW * 0.5;
    ctx.fillStyle = degHit ? 'rgba(253, 224, 71, 0.72)' : 'rgba(253, 224, 71, 0.34)';
    ctx.fillRect(degSweetX - 6, barY, 12, barH);
    // Gold center tick
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(degSweetX - 1, barY - 2.5, 2, barH + 5);

    // Live angle needle
    const needleX = leftX + degFrac * colW;
    ctx.fillStyle = degHit ? '#FDE047' : '#38BDF8';
    ctx.beginPath();
    ctx.arc(needleX, barY + barH * 0.5, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // -- Right: Power Meter (22% to 95%, gold tick at 85%) --
    const powFrac = clamp((showPow - 0.22) / (0.95 - 0.22), 0, 1);
    const powSweetFrac = (SWEET_POWER - 0.22) / (0.95 - 0.22);
    fillFittedText(ctx, '力度', rightColX, row2Y - 6, 36, 10.5, {
      align: 'left', weight: 700, color: '#94A3B8',
    });
    fillFittedText(ctx, `${Math.round(showPow * 100)}%`, rightColX + colW, row2Y - 6, 52, 11.5, {
      align: 'right', weight: 900, color: powHit ? '#FDE047' : '#F8FAFC',
    });

    roundRectPath(ctx, rightColX, barY, colW, barH, 3.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fill();

    // Power fill
    const fillW = Math.max(6, powFrac * colW);
    const pGrad = ctx.createLinearGradient(rightColX, 0, rightColX + colW, 0);
    pGrad.addColorStop(0, '#10B981');
    pGrad.addColorStop(0.68, '#F59E0B');
    pGrad.addColorStop(1, '#EF4444');
    roundRectPath(ctx, rightColX, barY, fillW, barH, 3.5);
    ctx.fillStyle = pGrad;
    ctx.fill();

    // Power sweet zone gold marker at 85%
    const powSweetX = rightColX + powSweetFrac * colW;
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(powSweetX - 1.2, barY - 2.5, 2.4, barH + 5);

    // Live power knob
    const powKnobX = rightColX + powFrac * colW;
    ctx.fillStyle = powHit ? '#FDE047' : '#FFFBEB';
    ctx.beginPath();
    ctx.arc(powKnobX, barY + barH * 0.5, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.restore();
  }

  function drawBottomPrompt(ctx, w, h, safe) {
    if (isFeed || phase === 'result') return;

    const cy = Math.round(safe.bottom - 26);

    if (phase === 'aim') {
      const degHit = Math.abs(curDeg - SWEET_DEG) <= 1.35;
      const powHit = Math.abs(curPower - SWEET_POWER) <= 0.055;
      const bothGold = degHit && powHit;
      const pulse = bothGold ? (1 + Math.sin(totalTime * 18) * 0.045) : (1 + Math.sin(totalTime * 4.5) * 0.018);

      ctx.save();
      ctx.translate(w * 0.5, cy);
      ctx.scale(pulse, pulse);
      ctx.translate(-w * 0.5, -cy);
      drawBadge(
        ctx,
        w * 0.5,
        cy,
        bothGold ? '⚡ 黄金角度+力度吻合！立即点击出杆！' : '👆 轻点屏幕出杆 · 双金标重合即一杆清台',
        {
          bg: bothGold ? 'rgba(217, 119, 6, 0.96)' : 'rgba(9, 22, 17, 0.88)',
          color: bothGold ? '#FFFBEB' : '#E2E8F0',
          border: bothGold ? '#FEF08A' : 'rgba(212, 175, 55, 0.52)',
          fontSize: 13.5,
          padX: 16,
          h: 34,
          maxWidth: w - 24,
        },
      );
      ctx.restore();
    } else if (phase === 'rolling') {
      const label = pottedCount === 6 && !cueScratched
        ? '🏆 六球全部进袋！等待球局定格…'
        : (cueScratched ? '💀 白球洗袋！等待结算…' : '🎱 出杆已锁定 · 静待一杆结果…');
      drawBadge(ctx, w * 0.5, cy, label, {
        bg: 'rgba(9, 22, 17, 0.84)',
        color: pottedCount === 6 && !cueScratched ? '#FDE047' : '#CBD5E1',
        border: pottedCount === 6 && !cueScratched ? '#FDE047' : 'rgba(255,255,255,0.2)',
        fontSize: 13,
        padX: 16,
        h: 32,
        maxWidth: w - 28,
      });
    }
  }

  function drawFeedOverlay(ctx, w, h, safe) {
    if (!isFeed) return;
    // Crisp top title pill in feed preview
    drawBadge(ctx, w * 0.5, safe.top + 22, '🎱 一杆清台 · 神之斯诺克', {
      bg: 'rgba(9, 22, 17, 0.88)',
      color: '#FDE68A',
      border: 'rgba(212, 175, 55, 0.65)',
      fontSize: 14.5,
      padX: 16,
      h: 34,
      maxWidth: w - 32,
    });
  }

  function drawSettlementScreen(ctx, w, h, safe) {
    if (isFeed || phase !== 'result') return;

    const out = evaluateOutcome();
    const enterP = clamp(resultTimer / 0.28, 0, 1);
    const easeOut = 1 - (1 - enterP) ** 3;
    const isShort = h < 700;

    // 1. Crucible darkened backdrop
    ctx.save();
    ctx.fillStyle = `rgba(3, 10, 8, ${0.74 * easeOut})`;
    ctx.fillRect(0, 0, w, h);

    // Victory confetti behind card
    if (out.isMiracle && confetti.length > 0) {
      for (let i = 0; i < confetti.length; i++) {
        const c = confetti[i];
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = c.color;
        ctx.globalAlpha = 0.88 * easeOut;
        ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
        ctx.restore();
      }
    }

    // Card dimensions carefully fitted to both 375x812 AND short 375x667!
    const cardW = Math.min(336, w - 26);
    const cardH = purePosterMode
      ? (isShort ? 388 : 408)
      : (isShort ? 426 : 448);
    const safeMidY = (safe.top + safe.bottom) * 0.5;
    const cardX = (w - cardW) * 0.5;
    const cardY = clamp(safeMidY - cardH * 0.5, safe.top + 8, safe.bottom - cardH - 8);

    // Subtle pop-in transform
    const sc = 0.92 + 0.08 * easeOut;
    ctx.translate(w * 0.5, cardY + cardH * 0.5);
    ctx.scale(sc, sc);
    ctx.translate(-w * 0.5, -(cardY + cardH * 0.5));
    ctx.globalAlpha = easeOut;

    // Card outer glow for 6/6 miracle clearance
    if (out.isMiracle) {
      ctx.save();
      ctx.shadowColor = 'rgba(250, 204, 21, 0.42)';
      ctx.shadowBlur = 28;
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 22);
      ctx.fillStyle = '#0A1C15';
      ctx.fill();
      ctx.restore();
    }

    // Main Obsidian-Emerald Crucible Card Body
    const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
    cardGrad.addColorStop(0, '#0F261D');
    cardGrad.addColorStop(0.55, '#091812');
    cardGrad.addColorStop(1, '#06110D');
    roundRectPath(ctx, cardX, cardY, cardW, cardH, 22);
    ctx.fillStyle = cardGrad;
    ctx.fill();

    // Double brass broadcast frame
    ctx.strokeStyle = out.isMiracle ? '#FDE047' : 'rgba(212, 175, 55, 0.62)';
    ctx.lineWidth = out.isMiracle ? 2.4 : 1.6;
    ctx.stroke();

    roundRectPath(ctx, cardX + 5, cardY + 5, cardW - 10, cardH - 10, 17);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1;
    ctx.stroke();

    let curY = cardY + (isShort ? 26 : 30);

    // 1. Top Broadcast Pill Badge
    drawBadge(ctx, w * 0.5, curY, out.badge, {
      bg: out.accentBg,
      color: out.accent,
      border: out.accent,
      fontSize: 11.5,
      padX: 13,
      h: 24,
      maxWidth: cardW - 28,
    });
    curY += isShort ? 30 : 34;

    // 2. Rank Title
    fillFittedText(ctx, out.title, w * 0.5, curY, cardW - 28, isShort ? 22 : 24, {
      weight: 900,
      color: '#FFFBEB',
    });
    curY += isShort ? 44 : 50;

    // 3. Hero Score Display (Tabular Giant Numeral + "分")
    const scoreStr = String(out.netScore);
    ctx.save();
    ctx.font = `900 ${isShort ? 52 : 58}px "PingFang SC", system-ui, sans-serif`;
    const numW = ctx.measureText(scoreStr).width;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = out.accent;
    ctx.fillText(scoreStr, w * 0.5 - 10, curY);
    ctx.font = '800 18px "PingFang SC", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(254, 243, 199, 0.85)';
    ctx.textAlign = 'left';
    ctx.fillText('分', w * 0.5 + numW * 0.5 - 4, curY + 12);
    ctx.restore();

    curY += isShort ? 31 : 35;

    // Potted count + Foul pill
    const summaryLine = cueScratched
      ? `进洞 ${pottedCount} / 6 球  ·  母球洗袋 -4 分`
      : (pottedCount === 6 ? '完美 6 / 6 球全收 · 单杆满分清台' : `单杆进洞 ${pottedCount} / 6 球  ·  满分 21 分`);
    fillFittedText(ctx, summaryLine, w * 0.5, curY, cardW - 28, 12.5, {
      weight: 800,
      color: cueScratched ? '#FDA4AF' : '#A7F3D0',
    });
    curY += isShort ? 21 : 24;

    // 4. Commentary line
    fillFittedText(ctx, out.subtitle, w * 0.5, curY, cardW - 30, 11.5, {
      weight: 600,
      color: '#CBD5E1',
    });
    curY += isShort ? 24 : 26;

    // 5. 6-Ball Visual Pocket Tray
    const trayX = cardX + 16;
    const trayW = cardW - 32;
    const trayH = isShort ? 64 : 68;
    roundRectPath(ctx, trayX, curY, trayW, trayH, 14);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const targetBalls = balls.slice(1).sort((a, b) => a.order - b.order);
    const sprites = getPrebakedBallSprites();
    const cellW = trayW / 6;
    for (let i = 0; i < targetBalls.length; i++) {
      const tb = targetBalls[i];
      const st = BALL_STYLES[tb.kind];
      const cx = trayX + cellW * (i + 0.5);
      const ballY = curY + 24;
      const sp = sprites[tb.kind];

      ctx.save();
      if (tb.potted) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.18)';
        ctx.beginPath();
        ctx.arc(cx, ballY, 16, 0, Math.PI * 2);
        ctx.fill();
        if (sp) ctx.drawImage(sp, cx - 15, ballY - 15, 30, 30);
      } else {
        ctx.globalAlpha = 0.28;
        if (sp) ctx.drawImage(sp, cx - 14, ballY - 14, 28, 28);
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.6)';
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, ballY, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();

      fillFittedText(ctx, tb.potted ? `+${tb.pts}` : st.short, cx, curY + trayH - 13, cellW - 4, 11, {
        weight: 800,
        color: tb.potted ? '#FDE047' : '#64748B',
      });
    }
    curY += trayH + (isShort ? 12 : 14);

    // 6. Shot Telemetry Grid (Clicked Angle & Power vs Sweet Spot)
    const boxGap = 10;
    const boxW = (trayW - boxGap) * 0.5;
    const boxH = isShort ? 58 : 62;

    const absDegErr = Math.abs(out.degDelta);
    const absPowErr = Math.abs(out.powDelta);
    const degSub = absDegErr <= 1.35
      ? `偏差 ${absDegErr.toFixed(1)}° · 黄金吻合`
      : `${out.degDelta > 0 ? '偏右' : '偏左'} ${absDegErr.toFixed(1)}° (标准 -5.5°)`;
    const powSub = absPowErr <= 5
      ? `偏差 ${absPowErr}% · 完美力道`
      : `${out.powDelta > 0 ? '偏重' : '偏轻'} ${absPowErr}% (标准 85%)`;

    const stats = [
      {
        x: trayX,
        label: '出杆角度',
        val: `${shotRawDeg >= 0 ? '+' : ''}${shotRawDeg.toFixed(1)}°`,
        sub: degSub,
        good: absDegErr <= 1.35,
      },
      {
        x: trayX + boxW + boxGap,
        label: '推杆力度',
        val: `${Math.round(shotRawPower * 100)}%`,
        sub: powSub,
        good: absPowErr <= 5,
      },
    ];

    for (const st of stats) {
      roundRectPath(ctx, st.x, curY, boxW, boxH, 12);
      ctx.fillStyle = st.good ? 'rgba(234, 179, 8, 0.12)' : 'rgba(255, 255, 255, 0.05)';
      ctx.fill();
      ctx.strokeStyle = st.good ? 'rgba(253, 224, 71, 0.48)' : 'rgba(255, 255, 255, 0.10)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      fillFittedText(ctx, st.label, st.x + boxW * 0.5, curY + 13, boxW - 12, 10.5, {
        weight: 700, color: '#94A3B8',
      });
      fillFittedText(ctx, st.val, st.x + boxW * 0.5, curY + 32, boxW - 12, 18, {
        weight: 900, color: st.good ? '#FDE047' : '#F8FAFC',
      });
      fillFittedText(ctx, st.sub, st.x + boxW * 0.5, curY + boxH - 11, boxW - 10, 9.8, {
        weight: 700, color: st.good ? '#86EFAC' : '#94A3B8',
      });
    }
    curY += boxH + (isShort ? 12 : 14);

    // 7. Personal Best Strip
    const bestText = isNewRecord
      ? `✨ 新纪录！最高 ${record.bestScore} 分  ·  累计清台 ${record.clears} 次`
      : `历史最高 ${record.bestScore} 分  ·  累计清台 ${record.clears} 次`;
    fillFittedText(ctx, bestText, w * 0.5, curY + 6, cardW - 28, 12, {
      weight: 800,
      color: isNewRecord ? '#FDE047' : '#94A3B8',
    });
    curY += isShort ? 26 : 28;

    // 8. Action Buttons OR Clean Poster Signature
    if (!purePosterMode) {
      const btnGap = 10;
      const btnW = (trayW - btnGap) * 0.5;
      const btnH = isShort ? 44 : 46;
      const replayRect = { x: trayX, y: curY, w: btnW, h: btnH };
      const shareRect = { x: trayX + btnW + btnGap, y: curY, w: btnW, h: btnH };
      lastReplayBtn = replayRect;
      lastShareBtn = shareRect;

      drawPillButton(ctx, replayRect, '🔄 再来一局', {
        bg: '#10B981',
        bgBottom: '#047857',
        text: '#ECFDF5',
        border: 'rgba(167, 243, 208, 0.85)',
        fontSize: 15.5,
        radius: 23,
      });

      drawPillButton(ctx, shareRect, '📸 分享战绩', {
        bg: '#F59E0B',
        bgBottom: '#B45309',
        text: '#FFFBEB',
        border: 'rgba(254, 240, 138, 0.92)',
        fontSize: 15.5,
        radius: 23,
        shimmer: out.isMiracle ? totalTime : null,
      });
    } else {
      lastReplayBtn = null;
      lastShareBtn = null;
      // Clean tournament poster watermark inside card
      fillFittedText(ctx, '一杆清台：神之斯诺克  ·  仅此一杆，你能轰进几球？', w * 0.5, curY + 12, cardW - 26, 11.5, {
        weight: 800,
        color: 'rgba(253, 230, 138, 0.78)',
      });
    }

    ctx.restore();

    // Gentle non-intrusive return hint below card in poster mode
    if (purePosterMode && posterToastTimer > 0) {
      const hintA = Math.min(1, posterToastTimer / 0.6);
      ctx.save();
      ctx.globalAlpha = hintA * 0.85;
      fillFittedText(ctx, '已进入纯净截图模式 · 轻触任意处返回', w * 0.5, safe.bottom - 18, w - 32, 12, {
        weight: 700,
        color: '#E2E8F0',
      });
      ctx.restore();
    }
  }

  function draw(ctx, w, h, safe) {
    setCtxLogicalSize(ctx, w, h);

    ctx.save();
    juice.applyShake(ctx, w, h);
    drawArenaBackground(ctx, w, h);
    drawTableScene(ctx, w, h, safe);
    ctx.restore();

    juice.draw(ctx);

    if (isFeed) {
      drawFeedOverlay(ctx, w, h, safe);
    } else {
      drawTopTelemetryHUD(ctx, w, h, safe);
      drawBottomPrompt(ctx, w, h, safe);
      drawSettlementScreen(ctx, w, h, safe);
      if (phase === 'result' || purePosterMode) {
        lastSoundBtn = null;
      }
    }
  }

  // Deterministic test hook for Playwright automated verification (zero gameplay effect!)
  if (typeof window !== 'undefined' && !isFeed) {
    window.__snookerTest = {
      getState() {
        return {
          phase,
          curDeg,
          curPower,
          shotRawDeg,
          shotRawPower,
          shotLaunchDeg,
          shotLaunchPower,
          shotTier,
          pottedCount,
          pottedPts,
          cueScratched,
          purePosterMode,
          rollTime,
          balls: balls.map((b) => ({ id: b.id, x: b.x, y: b.y, potted: b.potted, pts: b.pts })),
        };
      },
      setAimU(uVal, freeze = false) {
        if (phase !== 'aim') resetFrame();
        aimFrozenTest = !!freeze;
        aimU = uVal;
        const osc = evalOscillator(aimU);
        curDeg = osc.deg;
        curPower = osc.power;
      },
      fireExact(deg, power, opts = {}) {
        if (phase !== 'aim') resetFrame();
        aimFrozenTest = false;
        fireShot(deg, power, opts);
      },
      setPurePoster(flag) {
        if (phase === 'result') {
          purePosterMode = !!flag;
          posterToastTimer = 0;
        }
      },
      reset() {
        resetFrame();
      },
    };
  }

  return {
    isPlayable: () => true,
    activate() {
      active = true;
      paused = false;
      resetFrame();
    },
    deactivate() {
      active = false;
    },
    pause() {
      paused = true;
    },
    restart() {
      paused = false;
      resetFrame();
    },
    unlockAudio() {
      audio.unlock();
    },
    playFeedPreviewClick() {
      audio.playClick();
    },
    update,
    pointer,
    draw,
    destroy() {
      active = false;
      if (typeof window !== 'undefined' && !isFeed && window.__snookerTest) {
        delete window.__snookerTest;
      }
    },
  };
}
