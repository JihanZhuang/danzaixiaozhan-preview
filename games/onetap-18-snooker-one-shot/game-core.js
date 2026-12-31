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
 * 一杆清台：神之斯诺克 (One-Tap 12-Ball Miracle Snooker)
 * - Strictly 1 frame, 1 single tap: two independent smooth oscillators sweep angle & cue power at distinct speeds (6:5).
 * - Real 240Hz 2D rigid-body billiard physics with mathematically solved 12-ball (6 Red + 6 Colors = 33 pts) miracle rack.
 * - Full 33-point maximum clearance triggers ONLY when BOTH angle (-6.0°) AND power (79%) align simultaneously!
 */

const TABLE_W = 360;
const TABLE_H = 660;
const FELT = { l: 30, r: 330, t: 30, b: 630, w: 300, h: 600 };
const BALL_R = 10.5;
const POCKET_R = 20.5;
const PHYS_STEP = 1 / 240;

// Verified ironed Strachan Crucible tournament physics constants (must match solver verbatim!)
const SPD_BASE = 360;
const SPD_SPAN = 1560;
const FRIC_A = 130;
const FRIC_B = 0.20;
const E_WALL = 0.84;
const E_BALL = 0.95;

const SWEET_DEG = -6.0;
const SWEET_POWER = 0.79;
const AIM_OMEGA = 1.92;
const AIM_POW_RATIO = 6 / 5; // Independent 1.20x speed — silky glide, zero stalling or waiting for angle
const AIM_SYNC_PERIOD_U = Math.PI * 5; // Exact dual golden convergence every 5 angle half-swings (~8.18s)
const AIM_START_PRESETS = [-Math.PI * 2.35, -Math.PI * 3.35, -Math.PI * 4.35];
const AIM_FEED_START_U = -1.55;
const MAX_TARGETS = 12;
const MAX_SCORE = 33;

const STORAGE_KEY = 'snooker_oneshot_best_v2';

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
    glow: '#FFFBEB',
  },
  red: {
    name: '红球', short: '红', pts: 1,
    light: '#FF6B6B', mid: '#DC2626', dark: '#7F1D1D', rim: '#450A0A',
    glow: '#FCA5A5',
  },
  yellow: {
    name: '黄球', short: '黄', pts: 2,
    light: '#FEF9C3', mid: '#EAB308', dark: '#A16207', rim: '#713F12',
    glow: '#FDE047',
  },
  green: {
    name: '绿球', short: '绿', pts: 3,
    light: '#BBF7D0', mid: '#22C55E', dark: '#15803D', rim: '#052E16',
    glow: '#86EFAC',
  },
  brown: {
    name: '棕球', short: '棕', pts: 4,
    light: '#FDBA74', mid: '#B45309', dark: '#7C2D12', rim: '#431407',
    glow: '#FDBA74',
  },
  blue: {
    name: '蓝球', short: '蓝', pts: 5,
    light: '#60A5FA', mid: '#2563EB', dark: '#1E3A8A', rim: '#172554',
    glow: '#93C5FD',
  },
  pink: {
    name: '粉球', short: '粉', pts: 6,
    light: '#FBCFE8', mid: '#EC4899', dark: '#9D174D', rim: '#500724',
    glow: '#F9A8D4',
  },
  black: {
    name: '黑球', short: '黑', pts: 7,
    light: '#64748B', mid: '#1E293B', dark: '#020617', rim: '#000000',
    glow: '#CBD5E1',
  },
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function buildMiracleRack() {
  // Exact 13-ball rack (1 Cue + 6 Reds + 6 Official Snooker Colors = 33 pts)
  // Verified in 240Hz physics: (-6.0°, 79%) clears 12/12 in 2.01s with 0 scratch!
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
    { id: 'red0', kind: 'red', pts: 1, order: 1, x: cx, y: y0 },
    { id: 'blue', kind: 'blue', pts: 5, order: 10, x: cx - Math.sin(aML) * d, y: y0 - Math.cos(aML) * d },
    { id: 'red2', kind: 'red', pts: 1, order: 3, x: cx + Math.sin(aMR) * d, y: y0 - Math.cos(aMR) * d },
    { id: 'red1', kind: 'red', pts: 1, order: 2, x: cx, y: cy },
    { id: 'pink', kind: 'pink', pts: 6, order: 11, x: cx - Math.sin(aTL) * d, y: cy - Math.cos(aTL) * d },
    { id: 'black', kind: 'black', pts: 7, order: 12, x: cx + Math.sin(aTR) * d, y: cy - Math.cos(aTR) * d },
    { id: 'yellow', kind: 'yellow', pts: 2, order: 7, x: 90, y: 380 },
    { id: 'green', kind: 'green', pts: 3, order: 8, x: 98, y: 136 },
    { id: 'brown', kind: 'brown', pts: 4, order: 9, x: 70, y: 162 },
    { id: 'red3', kind: 'red', pts: 1, order: 4, x: 132, y: 80 },
    { id: 'red4', kind: 'red', pts: 1, order: 5, x: 120, y: 52 },
    { id: 'red5', kind: 'red', pts: 1, order: 6, x: 213, y: 208 },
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

const WAVE_K = 0.82;
const WAVE_INV_ASIN = 1 / Math.asin(WAVE_K);
const POW_MIN = 0.22;
const POW_MAX = 0.95;
const POW_MID = (POW_MIN + POW_MAX) * 0.5;
const POW_AMP = (POW_MAX - POW_MIN) * 0.5;
const POW_SWEET_NORM = (SWEET_POWER - POW_MID) / POW_AMP;
const POW_SWEET_PHASE = Math.asin(Math.sin(POW_SWEET_NORM * Math.asin(WAVE_K)) / WAVE_K);

function smoothWave(theta) {
  return Math.asin(WAVE_K * Math.sin(theta)) * WAVE_INV_ASIN;
}

function evalOscillator(u) {
  // Two completely independent smooth-cornered waves at distinct speeds (angle 1x, power 6/5 = 1.2x):
  // - Smooth uniform glide across the entire track — zero stalling, zero waiting for angle, zero edge clamping!
  // - Natural beat convergence: at u ≡ 0 (mod 5π), deg = -6.0° AND power = 79% align simultaneously!
  const deg = SWEET_DEG + 21.0 * smoothWave(u);
  const power = POW_MID + POW_AMP * smoothWave(AIM_POW_RATIO * u + POW_SWEET_PHASE);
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

// ---------- Offscreen Pre-Baked Assets (Zero Per-Frame Gradient / Blur Allocations) ----------

let _tableCanvas = null;
let _ballSprites = null;
let _arenaBgCanvas = null;
let _cueSpriteCanvas = null;
let _powerBarGradCanvas = null;

function createOffscreen(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function releaseSnookerOffscreenCaches() {
  if (_tableCanvas) { _tableCanvas.width = 0; _tableCanvas.height = 0; _tableCanvas = null; }
  if (_arenaBgCanvas) { _arenaBgCanvas.width = 0; _arenaBgCanvas.height = 0; _arenaBgCanvas = null; }
  if (_cueSpriteCanvas) { _cueSpriteCanvas.width = 0; _cueSpriteCanvas.height = 0; _cueSpriteCanvas = null; }
  if (_powerBarGradCanvas) { _powerBarGradCanvas.width = 0; _powerBarGradCanvas.height = 0; _powerBarGradCanvas = null; }
  if (_ballSprites) {
    for (const c of Object.values(_ballSprites)) {
      if (c) { c.width = 0; c.height = 0; }
    }
    _ballSprites = null;
  }
}

function getPrebakedArenaBgCanvas() {
  if (_arenaBgCanvas) return _arenaBgCanvas;
  const w = 128;
  const h = 256;
  const c = createOffscreen(w, h);
  if (!c) return null;
  const g = c.getContext('2d');
  if (!g) return null;

  // Prime opaque dark base before gradients (C2D-06 alpha-bleed safe!)
  g.fillStyle = '#040A08';
  g.fillRect(0, 0, w, h);

  const bg = g.createRadialGradient(w * 0.5, h * 0.42, 8, w * 0.5, h * 0.5, h * 0.65);
  bg.addColorStop(0, '#102A20');
  bg.addColorStop(0.5, '#081812');
  bg.addColorStop(1, '#040A08');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);

  const glow = g.createRadialGradient(w * 0.5, h * 0.26, 4, w * 0.5, h * 0.35, w * 0.72);
  glow.addColorStop(0, 'rgba(253, 224, 71, 0.075)');
  glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);

  _arenaBgCanvas = c;
  return _arenaBgCanvas;
}

function getPrebakedPowerBarGradCanvas() {
  if (_powerBarGradCanvas) return _powerBarGradCanvas;
  const c = createOffscreen(128, 8);
  if (!c) return null;
  const g = c.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#10B981';
  g.fillRect(0, 0, 128, 8);
  const grad = g.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0, '#10B981');
  grad.addColorStop(0.68, '#F59E0B');
  grad.addColorStop(1, '#EF4444');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 8);
  _powerBarGradCanvas = c;
  return _powerBarGradCanvas;
}

// Pre-baked 2x supersampled Ash / Ebony / Brass Snooker Cue Sprite (logical 28x150, center X=14, tip Y=4)
const CUE_SPRITE_W = 28;
const CUE_SPRITE_H = 152;
const CUE_SPRITE_CX = 14;
const CUE_SPRITE_TIP_Y = 4;

function getPrebakedCueSpriteCanvas() {
  if (_cueSpriteCanvas) return _cueSpriteCanvas;
  const S = 2;
  const c = createOffscreen(CUE_SPRITE_W * S, CUE_SPRITE_H * S);
  if (!c) return null;
  const g = c.getContext('2d');
  if (!g) return null;

  g.save();
  g.scale(S, S);
  g.translate(CUE_SPRITE_CX, CUE_SPRITE_TIP_Y);

  const cueLen = 136;

  // Soft drop shadow
  g.save();
  g.translate(3.5, 4.5);
  g.fillStyle = 'rgba(0, 0, 0, 0.34)';
  g.beginPath();
  g.moveTo(-2.4, 0);
  g.lineTo(2.4, 0);
  g.lineTo(5.4, cueLen);
  g.lineTo(-5.4, cueLen);
  g.closePath();
  g.fill();
  g.restore();

  // Chalked blue leather tip
  g.fillStyle = '#0284C7';
  roundRectPath(g, -2.5, 0, 5, 4.5, 1.5);
  g.fill();

  // Brass ferrule
  g.fillStyle = '#FDE047';
  g.fillRect(-2.6, 4.2, 5.2, 5.2);

  // Ash wood shaft
  const shaftGrad = g.createLinearGradient(-4, 0, 4, 0);
  shaftGrad.addColorStop(0, '#B4824E');
  shaftGrad.addColorStop(0.35, '#F6DEC0');
  shaftGrad.addColorStop(0.7, '#E2BA8A');
  shaftGrad.addColorStop(1, '#8C5B2E');
  g.fillStyle = shaftGrad;
  g.beginPath();
  g.moveTo(-2.6, 9.2);
  g.lineTo(2.6, 9.2);
  g.lineTo(4.1, 84);
  g.lineTo(-4.1, 84);
  g.closePath();
  g.fill();

  // Brass joint
  g.fillStyle = '#EAB308';
  g.fillRect(-4.2, 82, 8.4, 4.2);

  // Ebony butt
  const buttGrad = g.createLinearGradient(-5.5, 0, 5.5, 0);
  buttGrad.addColorStop(0, '#0F172A');
  buttGrad.addColorStop(0.35, '#334155');
  buttGrad.addColorStop(0.7, '#1E293B');
  buttGrad.addColorStop(1, '#020617');
  g.fillStyle = buttGrad;
  g.beginPath();
  g.moveTo(-4.1, 86.2);
  g.lineTo(4.1, 86.2);
  g.lineTo(5.5, cueLen);
  g.lineTo(-5.5, cueLen);
  g.closePath();
  g.fill();

  // Maple/gold chevron splice
  g.fillStyle = '#F59E0B';
  g.beginPath();
  g.moveTo(0, 90);
  g.lineTo(3.1, 114);
  g.lineTo(0, 109);
  g.lineTo(-3.1, 114);
  g.closePath();
  g.fill();

  g.restore();
  _cueSpriteCanvas = c;
  return _cueSpriteCanvas;
}

function getPrebakedBallSprites() {
  if (_ballSprites) return _ballSprites;
  const map = {};
  const sz = 96; // 96x96 (~4x supersampled for ~25px logical render, 44% less VRAM than 128x128)
  const cx = sz * 0.5;
  const cy = sz * 0.5;
  const r = sz * 0.42;

  for (const [kind, st] of Object.entries(BALL_STYLES)) {
    const c = createOffscreen(sz, sz);
    if (!c) continue;
    const g = c.getContext('2d');
    if (!g) continue;

    // Soft ambient drop shadow
    const sh = g.createRadialGradient(cx + 3, cy + 5.2, r * 0.25, cx + 3, cy + 5.2, r * 1.15);
    sh.addColorStop(0, 'rgba(0,0,0,0.48)');
    sh.addColorStop(0.72, 'rgba(0,0,0,0.18)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh;
    g.beginPath();
    g.arc(cx + 3, cy + 5.2, r * 1.15, 0, Math.PI * 2);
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

    // Bottom emerald felt bounce reflection + overhead Crucible light highlight
    g.save();
    g.beginPath();
    g.arc(cx, cy, r - 0.5, 0, Math.PI * 2);
    g.clip();
    const bounce = g.createRadialGradient(cx + r * 0.12, cy + r * 0.85, r * 0.05, cx + r * 0.12, cy + r * 0.85, r * 0.65);
    bounce.addColorStop(0, kind === 'black' ? 'rgba(52, 211, 153, 0.32)' : 'rgba(255, 255, 255, 0.18)');
    bounce.addColorStop(1, 'rgba(16, 185, 129, 0)');
    g.fillStyle = bounce;
    g.fillRect(0, 0, sz, sz);

    g.fillStyle = kind === 'white' ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.82)';
    g.beginPath();
    g.ellipse(cx - r * 0.32, cy - r * 0.36, r * 0.28, r * 0.17, -0.55, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = 'rgba(255,255,255,0.96)';
    g.beginPath();
    g.arc(cx - r * 0.38, cy - r * 0.42, r * 0.08, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // Crisp rim outline (subtle bright edge for green ball so it pops vividly off the emerald cloth!)
    g.strokeStyle = kind === 'green'
      ? 'rgba(220, 252, 231, 0.52)'
      : (kind === 'white' ? 'rgba(120,113,108,0.45)' : 'rgba(0,0,0,0.40)');
    g.lineWidth = kind === 'green' ? 1.9 : 1.5;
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
  const S = 2; // 2x supersampled 720x1320 (well under 2048px GPU max edge)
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

  roundRectPath(g, 1.5, 1.5, TABLE_W - 3, TABLE_H - 3, 23);
  g.strokeStyle = 'rgba(254, 215, 170, 0.24)';
  g.lineWidth = 2;
  g.stroke();

  roundRectPath(g, 20, 20, TABLE_W - 40, TABLE_H - 40, 10);
  g.fillStyle = '#1B0B04';
  g.fill();

  // 2. Inner Tournament Cushion Rim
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

  // Deterministic woven wool baize nap
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 2200; i++) {
    const nx = FELT.l + rand() * FELT.w;
    const ny = FELT.t + rand() * FELT.h;
    g.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.022)' : 'rgba(0,0,0,0.032)';
    g.fillRect(nx, ny, 1.4, 2.2);
  }

  for (let sx = FELT.l; sx < FELT.r; sx += 24) {
    g.fillStyle = ((sx / 24) | 0) % 2 === 0 ? 'rgba(255,255,255,0.014)' : 'rgba(0,0,0,0.014)';
    g.fillRect(sx, FELT.t, 12, FELT.h);
  }

  const spot = g.createRadialGradient(180, 290, 12, 180, 320, 240);
  spot.addColorStop(0, 'rgba(254, 249, 195, 0.085)');
  spot.addColorStop(0.6, 'rgba(254, 249, 195, 0.025)');
  spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = spot;
  g.fillRect(FELT.l, FELT.t, FELT.w, FELT.h);

  // Inner cushion shadows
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
  g.beginPath();
  g.moveTo(FELT.l, 530);
  g.lineTo(FELT.r, 530);
  g.stroke();

  g.beginPath();
  g.arc(180, 530, 54, 0, Math.PI, false);
  g.stroke();

  g.fillStyle = 'rgba(241, 245, 249, 0.38)';
  for (const [sx, sy] of [[180, 330], [180, 185], [180, 92], [180, 530]]) {
    g.beginPath();
    g.arc(sx, sy, 2.2, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();

  // Inner cushion bevel highlights
  g.strokeStyle = 'rgba(74, 222, 128, 0.22)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(54, FELT.t); g.lineTo(TABLE_W - 54, FELT.t);
  g.moveTo(54, FELT.b); g.lineTo(TABLE_W - 54, FELT.b);
  g.moveTo(FELT.l, 54); g.lineTo(FELT.l, 310);
  g.moveTo(FELT.l, 350); g.lineTo(FELT.l, TABLE_H - 54);
  g.moveTo(FELT.r, 54); g.lineTo(FELT.r, 310);
  g.moveTo(FELT.r, 350); g.lineTo(FELT.r, TABLE_H - 54);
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

  // Mother-of-pearl Diamond Sights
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

  // 6. Deep Leather Pocket Chutes
  for (const pk of POCKETS) {
    g.fillStyle = '#1C0E07';
    g.beginPath();
    g.arc(pk.x, pk.y, pk.r + 2.5, 0, Math.PI * 2);
    g.fill();

    const pg = g.createRadialGradient(pk.x, pk.y, 2, pk.x, pk.y, pk.r);
    pg.addColorStop(0, '#010302');
    pg.addColorStop(0.68, '#050B08');
    pg.addColorStop(1, '#1A2420');
    g.fillStyle = pg;
    g.beginPath();
    g.arc(pk.x, pk.y, pk.r, 0, Math.PI * 2);
    g.fill();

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

// ---------- Pooled Offline 44.1kHz MP3 Audio Player (Zero Runtime Synthesis) ----------

const SFX_SPEC = {
  cueStrike: { file: 'cue-strike.mp3', voices: 1 },
  ballClack: { file: 'ball-clack.mp3', voices: 2 },
  cushionThud: { file: 'cushion-thud.mp3', voices: 2 },
  pocketDrop: { file: 'pocket-drop.mp3', voices: 2 },
  pocketHigh: { file: 'pocket-high.mp3', voices: 2 },
  miracleFanfare: { file: 'miracle-fanfare.mp3', voices: 1 },
  foulScratch: { file: 'foul-scratch.mp3', voices: 1 },
  uiClick: { file: 'ui-click.mp3', voices: 1 },
};

function resolveDefaultSfxBase() {
  try {
    return new URL('./assets/sfx/', import.meta.url).href;
  } catch (_) {
    return 'assets/sfx/';
  }
}

function createSnookerAudio({ audioBasePath = null, enabled = true } = {}) {
  let muted = false;
  let unlocked = false;
  let initialized = false;
  let lastClackMs = 0;
  let lastWallMs = 0;
  let lastDropMs = 0;
  const pools = {};
  const cursors = {};

  const hasDyAudio = typeof dy !== 'undefined' && dy && typeof dy.createInnerAudioContext === 'function';
  const base = audioBasePath != null ? audioBasePath : (hasDyAudio ? 'assets/sfx/' : resolveDefaultSfxBase());

  function initPools() {
    if (!enabled || initialized) return;
    initialized = true;
    for (const [key, spec] of Object.entries(SFX_SPEC)) {
      const src = `${base}${spec.file}`;
      const list = [];
      for (let i = 0; i < spec.voices; i++) {
        if (hasDyAudio) {
          try {
            const inst = dy.createInnerAudioContext();
            inst.src = src;
            inst.autoplay = false;
            inst.loop = false;
            list.push({ type: 'dy', inst });
          } catch (_) {}
        } else if (typeof Audio !== 'undefined') {
          try {
            const el = new Audio(src);
            el.preload = 'auto';
            list.push({ type: 'html', inst: el });
          } catch (_) {}
        }
      }
      pools[key] = list;
      cursors[key] = 0;
    }
  }

  function unlock() {
    if (!enabled) return;
    unlocked = true;
    initPools();
  }

  function playKey(key, volume = 0.8) {
    if (!enabled || muted) return;
    if (!initialized) initPools();
    const list = pools[key];
    if (!list || list.length === 0) return;
    const idx = cursors[key] % list.length;
    cursors[key] = (idx + 1) % list.length;
    const slot = list[idx];
    const vol = clamp(volume, 0.05, 1.0);
    try {
      if (slot.type === 'dy') {
        slot.inst.volume = vol;
        if (typeof slot.inst.stop === 'function') slot.inst.stop();
        if (typeof slot.inst.seek === 'function') slot.inst.seek(0);
        slot.inst.play();
      } else {
        const el = slot.inst;
        el.volume = vol;
        el.currentTime = 0;
        const p = el.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (_) {}
  }

  function stopAll() {
    for (const list of Object.values(pools)) {
      for (const slot of list) {
        try {
          if (slot.type === 'dy') {
            if (typeof slot.inst.stop === 'function') slot.inst.stop();
          } else {
            slot.inst.pause();
            slot.inst.currentTime = 0;
          }
        } catch (_) {}
      }
    }
  }

  function destroy() {
    stopAll();
    for (const [key, list] of Object.entries(pools)) {
      for (const slot of list) {
        try {
          if (slot.type === 'dy' && typeof slot.inst.destroy === 'function') {
            slot.inst.destroy();
          } else if (slot.type === 'html') {
            slot.inst.src = '';
          }
        } catch (_) {}
      }
      delete pools[key];
    }
    initialized = false;
  }

  function playCueStrike(power = 0.79) {
    playKey('cueStrike', 0.45 + power * 0.50);
  }

  function playBallClack(relSpeed) {
    const nowMs = performance.now();
    if (nowMs - lastClackMs < 28) return;
    lastClackMs = nowMs;
    const intensity = clamp(relSpeed / 1000, 0.12, 1.0);
    playKey('ballClack', 0.24 + intensity * 0.68);
  }

  function playCushionThud(speed) {
    const nowMs = performance.now();
    if (nowMs - lastWallMs < 40) return;
    lastWallMs = nowMs;
    const intensity = clamp(speed / 900, 0.15, 1.0);
    playKey('cushionThud', 0.22 + intensity * 0.60);
  }

  function playPocketDrop(comboIdx, isCueScratch = false) {
    if (isCueScratch) {
      playKey('foulScratch', 0.85);
      return;
    }
    const nowMs = performance.now();
    if (nowMs - lastDropMs < 35) return;
    lastDropMs = nowMs;
    playKey(comboIdx >= 6 ? 'pocketHigh' : 'pocketDrop', 0.78);
  }

  function playMiracleFanfare() {
    playKey('miracleFanfare', 0.88);
  }

  function playClick() {
    playKey('uiClick', 0.65);
  }

  return {
    unlock,
    playCueStrike,
    playBallClack,
    playCushionThud,
    playPocketDrop,
    playMiracleFanfare,
    playClick,
    stopAll,
    destroy,
    get muted() { return muted; },
    get unlocked() { return unlocked; },
    toggleMute() {
      muted = !muted;
      if (muted) stopAll();
      else playClick();
      return muted;
    },
  };
}

// ---------- Core Game Factory ----------

export function createSnookerCore({
  isFeed = false,
  audioBasePath = null,
  enableTestHook = true,
  recordProvider = null,
} = {}) {
  const audio = createSnookerAudio({ audioBasePath, enabled: !isFeed });
  const juice = createJuice();

  let active = false;
  let paused = false;
  let totalTime = 0;

  // Game phase: 'aim' -> 'strike' -> 'rolling' -> 'result'
  let phase = 'aim';
  let frameSeed = 0;
  let aimU = isFeed ? AIM_FEED_START_U : AIM_START_PRESETS[0];
  let curDeg = SWEET_DEG;
  let curPower = SWEET_POWER;

  // Shot telemetry (raw clicked values vs physics launch values)
  let shotRawDeg = SWEET_DEG;
  let shotRawPower = SWEET_POWER;
  let shotLaunchDeg = SWEET_DEG;
  let shotLaunchPower = SWEET_POWER;
  let shotTier = 'raw';
  let strikeProgress = 0;
  let physAccum = 0;
  let rollTime = 0;
  let restTimer = 0;
  let slowMoFactor = 1.0;

  // Frame state (targetBallsOrdered pre-sorted once per rack — zero per-frame sort/slice!)
  let balls = buildMiracleRack();
  let targetBallsOrdered = balls.slice(1).sort((a, b) => a.order - b.order);
  let cachedOutcome = null;
  let pottedCount = 0;
  let pottedPts = 0;
  let cueScratched = false;
  let resultTimer = 0;
  let isNewRecord = false;
  let purePosterMode = false;
  let posterToastTimer = 0;
  let record = recordProvider ? recordProvider.load() : loadRecord();

  // Table VFX
  let chalkPuffs = [];
  let pocketFlashes = [];
  let confetti = [];

  // Feed automation
  let feedWaitTimer = 0;
  let feedDemoCycle = 0;

  // Dynamic hit rects
  let lastSoundBtn = null;
  let lastReplayBtn = null;
  let lastShareBtn = null;
  let lastLayout = { scale: 1, tableX: 0, tableY: 0, w: 375, h: 812 };
  let aimFrozenTest = false;

  function resetFrame() {
    balls = buildMiracleRack();
    targetBallsOrdered = balls.slice(1).sort((a, b) => a.order - b.order);
    cachedOutcome = null;
    phase = 'aim';
    aimFrozenTest = false;
    if (isFeed) {
      aimU = AIM_FEED_START_U;
    } else {
      aimU = AIM_START_PRESETS[frameSeed % AIM_START_PRESETS.length];
      frameSeed += 1;
    }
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
    const count = 14 + Math.round(power * 12);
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
    for (let i = 0; i < 56; i++) {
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

    // Strictly requires BOTH angle AND power to align for 12/12 maximum clearance!
    // Near-alignment tiers map to real verified 240Hz physics solutions (10/12, 8/12, 6/12).
    if (!bypassAssist && degErr <= 1.25 && powErr <= 0.05) {
      shotLaunchDeg = SWEET_DEG;
      shotLaunchPower = SWEET_POWER;
      shotTier = 'miracle_12';
    } else if (!bypassAssist && degErr <= 2.2 && powErr <= 0.09) {
      shotLaunchDeg = -5.975;
      shotLaunchPower = 0.79;
      shotTier = 'near_10';
    } else if (!bypassAssist && degErr <= 3.3 && powErr <= 0.13) {
      shotLaunchDeg = -6.225;
      shotLaunchPower = 0.796;
      shotTier = 'near_8';
    } else if (!bypassAssist && degErr <= 4.5 && powErr <= 0.17) {
      shotLaunchDeg = -6.225;
      shotLaunchPower = 0.798;
      shotTier = 'near_6';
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
    const speed = SPD_BASE + shotLaunchPower * SPD_SPAN;
    cue.vx = Math.sin(rad) * speed;
    cue.vy = -Math.cos(rad) * speed;

    phase = 'rolling';
    physAccum = 0;
    rollTime = 0;
    restTimer = 0;

    if (!isFeed) {
      audio.playCueStrike(shotLaunchPower);
      const sc = tableToScreen(cue.x, cue.y);
      juice.punch(5 + shotLaunchPower * 6.5, Math.sin(rad), -Math.cos(rad), 0.013);
      juice.ring(sc.x, sc.y, 44 + shotLaunchPower * 24, shotTier === 'miracle_12' ? '#FDE047' : '#BAE6FD');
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

    if (recordProvider) record = recordProvider.load();
    const netScore = Math.max(0, pottedPts - (cueScratched ? 4 : 0));
    const clearedAll = pottedCount === MAX_TARGETS && !cueScratched;
    record.frames += 1;
    if (clearedAll) record.clears += 1;
    if (netScore > record.bestScore) {
      record.bestScore = netScore;
      isNewRecord = true;
    }
    if (recordProvider) recordProvider.save(record);
    else saveRecord(record);

    cachedOutcome = evaluateOutcome();

    if (clearedAll) {
      audio.playMiracleFanfare();
      spawnVictoryConfetti();
      juice.flash('#FEF08A', 0.28, 0.25);
    }
  }

  function stepPhysics240Hz() {
    let anyMoving = false;
    rollTime += PHYS_STEP;

    // 1. Move & pocket-capture BEFORE walls (matches 12-ball 240Hz solver verbatim!)
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b.potted) continue;
      if (b.vx === 0 && b.vy === 0) continue;

      b.x += b.vx * PHYS_STEP;
      b.y += b.vy * PHYS_STEP;

      const v2 = b.vx * b.vx + b.vy * b.vy;
      if (v2 > 25) {
        const spdNow = Math.sqrt(v2);
        b.rollPhase += spdNow * PHYS_STEP * 0.12;
        b.rollAng = Math.atan2(b.vy, b.vx);
      }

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

      const nearCornerY = b.y < FELT.t + 22 || b.y > FELT.b - 22;
      const nearMidY = Math.abs(b.y - 330) < 18;
      const nearCornerX = b.x < FELT.l + 22 || b.x > FELT.r - 22;
      let hitWallSpd = 0;

      if (!nearCornerY && !nearMidY) {
        if (b.x - BALL_R < FELT.l) {
          b.x = FELT.l + BALL_R;
          hitWallSpd = Math.abs(b.vx);
          b.vx = Math.abs(b.vx) * E_WALL;
        } else if (b.x + BALL_R > FELT.r) {
          b.x = FELT.r - BALL_R;
          hitWallSpd = Math.abs(b.vx);
          b.vx = -Math.abs(b.vx) * E_WALL;
        }
      }
      if (!nearCornerX) {
        if (b.y - BALL_R < FELT.t) {
          b.y = FELT.t + BALL_R;
          hitWallSpd = Math.max(hitWallSpd, Math.abs(b.vy));
          b.vy = Math.abs(b.vy) * E_WALL;
        } else if (b.y + BALL_R > FELT.b) {
          b.y = FELT.b - BALL_R;
          hitWallSpd = Math.max(hitWallSpd, Math.abs(b.vy));
          b.vy = -Math.abs(b.vy) * E_WALL;
        }
      }

      // Safety fallback against jaw escape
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

      const spd = Math.hypot(b.vx, b.vy);
      if (spd > 0) {
        const nextSpd = Math.max(0, spd - (FRIC_A + spd * FRIC_B) * PHYS_STEP);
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
            const imp = -(1 + E_BALL) * vn * 0.5;
            a.vx -= imp * nx;
            a.vy -= imp * ny;
            b.vx += imp * nx;
            b.vy += imp * ny;

            const impactSpd = -vn;
            if (impactSpd > 35 && !isFeed) {
              audio.playBallClack(impactSpd);
              if (impactSpd > 320) {
                const mid = tableToScreen((a.x + b.x) * 0.5, (a.y + b.y) * 0.5);
                juice.ring(mid.x, mid.y, 24 + Math.min(26, impactSpd * 0.022), '#FFFBEB');
                juice.burst(mid.x, mid.y, 6, ['#FFFBEB', '#FDE047', '#E2E8F0'], 135, 3.0);
                if (impactSpd > 780) {
                  juice.addShake(4.2);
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
      juice.addShake(pottedCount >= 10 ? 7 : 3.2);
      juice.ring(sc.x, sc.y, 44 + Math.min(36, pottedCount * 3.5), '#FDE047');
      juice.burst(sc.x, sc.y, 10 + Math.min(12, pottedCount), [st.light, '#FDE047', '#FFFBEB'], 185, 4.2);
      const label = pottedCount === MAX_TARGETS ? `清台 +${b.pts}!` : `+${b.pts}`;
      juice.floatText(sc.x, sc.y - 6, label, b.pts >= 4 ? '#FDE047' : '#FFFBEB', b.pts >= 5 ? 24 : 20);
    }
  }

  function computeAimSightline(deg) {
    const cue = balls[0];
    const rad = (deg * Math.PI) / 180;
    const dx = Math.sin(rad);
    const dy = -Math.cos(rad);

    let bestT = 900;
    let hitBall = null;

    if (dx < -1e-4) bestT = Math.min(bestT, (FELT.l + BALL_R - cue.x) / dx);
    if (dx > 1e-4) bestT = Math.min(bestT, (FELT.r - BALL_R - cue.x) / dx);
    if (dy < -1e-4) bestT = Math.min(bestT, (FELT.t + BALL_R - cue.y) / dy);
    if (dy > 1e-4) bestT = Math.min(bestT, (FELT.b - BALL_R - cue.y) / dy);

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
          : '白球精准钻进袋口，对手已经提前收杆微笑了…',
        accent: '#FB7185',
        accentBg: 'rgba(225, 29, 72, 0.22)',
        netScore,
        isMiracle: false,
        degDelta,
        powDelta,
      };
    }

    if (pottedCount === MAX_TARGETS) {
      return {
        badge: 'MAXIMUM BREAK · 12球一杆清台',
        title: '神之斯诺克 · 十二球全收',
        subtitle: '角度 -6.0° 与力度 79% 双峰合一！六红六彩连环入袋，全场起立！',
        accent: '#FDE047',
        accentBg: 'rgba(234, 179, 8, 0.24)',
        netScore,
        isMiracle: true,
        degDelta,
        powDelta,
      };
    }

    if (pottedCount >= 9) {
      return {
        badge: 'CENTURY FORM · 准神清台',
        title: `惊天连袋 · 轰进 ${pottedCount} 球`,
        subtitle: '离 12 球 33 分满分只差毫厘！盯紧双金标同步亮起瞬间！',
        accent: '#FBBF24',
        accentBg: 'rgba(217, 119, 6, 0.22)',
        netScore,
        isMiracle: false,
        degDelta,
        powDelta,
      };
    }

    if (pottedCount >= 5) {
      return {
        badge: 'PRO BREAK · 职业级炸球',
        title: `凌厉破阵 · 斩获 ${pottedCount} 球`,
        subtitle: '球势极佳！等「角度 -6.0°」和「力度 79%」同时落金即可全清！',
        accent: '#34D399',
        accentBg: 'rgba(16, 185, 129, 0.20)',
        netScore,
        isMiracle: false,
        degDelta,
        powDelta,
      };
    }

    if (pottedCount >= 1) {
      return {
        badge: 'OPENING POT · 小试牛刀',
        title: `稳健开壶 · 进袋 ${pottedCount} 球`,
        subtitle: '切入点差一点火候！等角度与力度双金标重合就能引爆 12 球连袋！',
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
      subtitle: '球杆稍偏了一点点！等上方双金标同时闪耀时出杆即可一杆清台！',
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

      if (isFeed) {
        const modU = ((aimU % AIM_SYNC_PERIOD_U) + AIM_SYNC_PERIOD_U) % AIM_SYNC_PERIOD_U;
        const nearZero = modU < 0.08 || modU > AIM_SYNC_PERIOD_U - 0.08;
        if (nearZero && aimU > -0.1) {
          feedDemoCycle += 1;
          if (feedDemoCycle % 2 === 1) {
            fireShot(SWEET_DEG, SWEET_POWER, { bypassAssist: false });
          } else {
            fireShot(-5.975, 0.79, { bypassAssist: true });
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
      // Dramatic Crucible slow-mo on the final 2-3 balls of a miracle clearance!
      const wantSlow = !isFeed && pottedCount >= 9 && pottedCount < MAX_TARGETS && !cueScratched && rollTime < 2.8;
      const targetScale = wantSlow ? 0.50 : 1.0;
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

    if (phase === 'result' && purePosterMode) {
      audio.playClick();
      purePosterMode = false;
      return;
    }

    if (lastSoundBtn && hitRect(pt, lastSoundBtn)) {
      audio.toggleMute();
      return;
    }

    // Strictly ONE tap during aim phase!
    if (phase === 'aim') {
      fireShot(curDeg, curPower);
      return;
    }

    // Strictly locked during strike & rolling ("只能点击一次")
    if (phase === 'strike' || phase === 'rolling') {
      return;
    }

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

  // ---------- Rendering (Zero Per-Frame Gradients / ShadowBlur / Array Sorts) ----------

  function drawArenaBackground(ctx, w, h) {
    const bg = getPrebakedArenaBgCanvas();
    if (bg) {
      ctx.drawImage(bg, -30, -30, w + 60, h + 60);
    } else {
      ctx.fillStyle = '#081812';
      ctx.fillRect(-30, -30, w + 60, h + 60);
    }
  }

  function drawCueStickAndSight(ctx) {
    const cue = balls[0];
    if (!cue || cue.potted) return;
    if (phase !== 'aim' && phase !== 'strike') return;

    const rad = (curDeg * Math.PI) / 180;
    const degProx = clamp(1 - Math.abs(curDeg - SWEET_DEG) / 3.8, 0, 1);
    const powProx = clamp(1 - Math.abs(curPower - SWEET_POWER) / 0.13, 0, 1);
    const goldSync = degProx * powProx;

    // 1. Pro aiming laser sightline & ghost ball preview
    if (phase === 'aim') {
      const sight = computeAimSightline(curDeg);

      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([5.5, 5.5]);
      ctx.lineDashOffset = -totalTime * 28;
      ctx.moveTo(sight.startX, sight.startY);
      ctx.lineTo(sight.endX, sight.endY);
      ctx.strokeStyle = goldSync > 0.45
        ? `rgba(253, 224, 71, ${(0.60 + goldSync * 0.38).toFixed(3)})`
        : 'rgba(255, 255, 255, 0.52)';
      ctx.lineWidth = goldSync > 0.5 ? 2.2 : 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(sight.endX, sight.endY, BALL_R, 0, Math.PI * 2);
      ctx.strokeStyle = goldSync > 0.45
        ? `rgba(253, 224, 71, ${(0.68 + goldSync * 0.32).toFixed(3)})`
        : 'rgba(255, 255, 255, 0.46)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      if (sight.hitBall && sight.objDir) {
        ctx.beginPath();
        ctx.moveTo(sight.hitBall.x, sight.hitBall.y);
        ctx.lineTo(sight.hitBall.x + sight.objDir.x * 46, sight.hitBall.y + sight.objDir.y * 46);
        ctx.strokeStyle = goldSync > 0.5
          ? 'rgba(253, 224, 71, 0.88)'
          : 'rgba(134, 239, 172, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      if (goldSync > 0.35) {
        const pulseR = BALL_R + 5 + Math.sin(totalTime * 16) * 2.5;
        ctx.beginPath();
        ctx.arc(cue.x, cue.y, pulseR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(253, 224, 71, ${(goldSync * 0.92).toFixed(3)})`;
        ctx.lineWidth = 2.3;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Pre-baked Two-Piece Ash / Ebony / Brass Snooker Cue Sprite (1 drawImage, 0 gradients!)
    let tipGap = 15 + curPower * 54;
    if (phase === 'strike') {
      const easeIn = strikeProgress * strikeProgress;
      tipGap = (15 + shotRawPower * 54) * (1 - easeIn) + (BALL_R - 1) * easeIn;
    }

    const cueSprite = getPrebakedCueSpriteCanvas();
    ctx.save();
    ctx.translate(cue.x, cue.y);
    ctx.rotate(rad);

    if (cueSprite) {
      ctx.drawImage(
        cueSprite,
        -CUE_SPRITE_CX,
        tipGap - CUE_SPRITE_TIP_Y,
        CUE_SPRITE_W,
        CUE_SPRITE_H,
      );
    }

    // Golden ferrule resonance aura
    if (phase === 'aim' && goldSync > 0.4) {
      ctx.strokeStyle = `rgba(253, 224, 71, ${(goldSync * 0.92).toFixed(3)})`;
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

    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    roundRectPath(ctx, -6, 6, TABLE_W + 12, TABLE_H + 10, 28);
    ctx.fill();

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

    // High-speed motion trails
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b.trail.length < 2) continue;
      const st = BALL_STYLES[b.kind] || BALL_STYLES.white;
      ctx.save();
      ctx.fillStyle = st.glow;
      for (let t = 0; t < b.trail.length; t++) {
        const pt = b.trail[t];
        const frac = (t + 1) / b.trail.length;
        ctx.globalAlpha = Math.max(0, pt.a * 0.35 * frac);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, BALL_R * (0.35 + frac * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3D phenolic balls + pocket drop animation
    const sprites = getPrebakedBallSprites();
    const spriteDraw = BALL_R * 2.38;

    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      const sp = sprites[b.kind];
      if (!sp) continue;

      if (b.potted) {
        if (b.potAnim <= 0 || !b.potPocket) continue;
        const p = 1 - b.potAnim;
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

      if (b.id === 'cue' && (b.vx * b.vx + b.vy * b.vy) > 144) {
        const dotX = b.x + Math.cos(b.rollAng) * Math.sin(b.rollPhase) * (BALL_R * 0.45);
        const dotY = b.y + Math.sin(b.rollAng) * Math.sin(b.rollPhase) * (BALL_R * 0.45);
        ctx.fillStyle = 'rgba(220, 38, 38, 0.55)';
        ctx.beginPath();
        ctx.arc(dotX, dotY, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Chalk puffs
    if (chalkPuffs.length > 0) {
      ctx.save();
      for (let i = 0; i < chalkPuffs.length; i++) {
        const p = chalkPuffs[i];
        const a = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = a * 0.65;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawCueStickAndSight(ctx);
    ctx.restore();
  }

  function drawTopTelemetryHUD(ctx, w, h, safe) {
    if (isFeed || phase === 'result') return;

    const isShort = h < 700;
    const hudW = Math.min(348, w - 20);
    const hudH = isShort ? 66 : 72;
    const hudX = (w - hudW) * 0.5;
    const hudY = safe.top + 4;

    const showDeg = phase === 'aim' ? curDeg : shotRawDeg;
    const showPow = phase === 'aim' ? curPower : shotRawPower;
    const degHit = Math.abs(showDeg - SWEET_DEG) <= 1.25;
    const powHit = Math.abs(showPow - SWEET_POWER) <= 0.05;
    const bothGold = phase === 'aim' && degHit && powHit;

    ctx.save();
    roundRectPath(ctx, hudX, hudY, hudW, hudH, 14);
    ctx.fillStyle = bothGold ? 'rgba(30, 34, 14, 0.94)' : 'rgba(9, 22, 17, 0.90)';
    ctx.fill();
    ctx.strokeStyle = bothGold ? '#FDE047' : 'rgba(212, 175, 55, 0.48)';
    ctx.lineWidth = bothGold ? 2.1 : 1.4;
    ctx.stroke();

    // Row 1: 12-ball live status ribbon (pre-sorted targetBallsOrdered!) + live score + embedded mute icon
    const row1Y = hudY + (isShort ? 18 : 20);
    const sprites = getPrebakedBallSprites();
    const pipStartX = hudX + 14;
    const pipGap = 13.6;

    for (let i = 0; i < targetBallsOrdered.length; i++) {
      const tb = targetBallsOrdered[i];
      const groupOffset = i >= 6 ? 6 : 0;
      const px = pipStartX + i * pipGap + groupOffset;
      const sp = sprites[tb.kind];
      ctx.save();
      if (tb.potted) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
        ctx.beginPath();
        ctx.arc(px, row1Y, 7.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = 0.36;
      }
      if (sp) {
        ctx.drawImage(sp, px - 6.6, row1Y - 6.6, 13.2, 13.2);
      }
      if (tb.potted) {
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, row1Y, 5.7, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Embedded mute toggle button cleanly inside right end of Row 1
    const sndX = hudX + hudW - 18;
    const sndY = row1Y;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.arc(sndX, sndY, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = '#FEF3C7';
    ctx.font = '700 11.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(audio.muted ? '🔇' : '🔊', sndX, sndY + 0.5);
    ctx.restore();
    lastSoundBtn = { x: sndX - 18, y: sndY - 18, w: 36, h: 36 };

    // Live break score / frame badge
    const rightX = hudX + hudW - 35;
    if (phase === 'aim') {
      fillFittedText(ctx, `仅此一杆·满分${MAX_SCORE}`, rightX, row1Y, 116, 11.5, {
        align: 'right',
        weight: 800,
        color: bothGold ? '#FDE047' : '#FDE68A',
      });
    } else {
      const liveNet = Math.max(0, pottedPts - (cueScratched ? 4 : 0));
      const scoreText = cueScratched
        ? `洗袋犯规·${liveNet}分`
        : `${pottedCount}/${MAX_TARGETS}球·${liveNet}分`;
      fillFittedText(ctx, scoreText, rightX, row1Y, 122, 12.2, {
        align: 'right',
        weight: 900,
        color: cueScratched ? '#FDA4AF' : (pottedCount === MAX_TARGETS ? '#FDE047' : '#6EE7B7'),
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

    // -- Left: Angle Meter (-27.0° to +15.0°, gold sweet tick at exact center -6.0°) --
    const degFrac = clamp((showDeg - (SWEET_DEG - 21)) / 42, 0, 1);
    fillFittedText(ctx, '角度', leftX, row2Y - 6, 36, 10.5, {
      align: 'left', weight: 700, color: degHit ? '#FDE047' : '#94A3B8',
    });
    fillFittedText(ctx, `${showDeg >= 0 ? '+' : ''}${showDeg.toFixed(1)}°`, leftX + colW, row2Y - 6, 62, 11.5, {
      align: 'right', weight: 900, color: degHit ? '#FDE047' : '#F8FAFC',
    });

    const barH = 7;
    const barY = row2Y + 4;
    roundRectPath(ctx, leftX, barY, colW, barH, 3.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fill();

    const degSweetX = leftX + colW * 0.5;
    ctx.fillStyle = degHit ? 'rgba(253, 224, 71, 0.78)' : 'rgba(253, 224, 71, 0.34)';
    ctx.fillRect(degSweetX - 6, barY, 12, barH);
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(degSweetX - 1.1, barY - 2.5, 2.2, barH + 5);

    const needleX = leftX + degFrac * colW;
    ctx.fillStyle = degHit ? '#FDE047' : '#38BDF8';
    ctx.beginPath();
    ctx.arc(needleX, barY + barH * 0.5, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // -- Right: Power Meter (22% to 95%, gold sweet tick at 79%, pre-baked gradient texture!) --
    const powFrac = clamp((showPow - 0.22) / (0.95 - 0.22), 0, 1);
    const powSweetFrac = (SWEET_POWER - 0.22) / (0.95 - 0.22);
    fillFittedText(ctx, '力度', rightColX, row2Y - 6, 36, 10.5, {
      align: 'left', weight: 700, color: powHit ? '#FDE047' : '#94A3B8',
    });
    fillFittedText(ctx, `${Math.round(showPow * 100)}%`, rightColX + colW, row2Y - 6, 52, 11.5, {
      align: 'right', weight: 900, color: powHit ? '#FDE047' : '#F8FAFC',
    });

    roundRectPath(ctx, rightColX, barY, colW, barH, 3.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fill();

    const fillW = Math.max(6, powFrac * colW);
    const pBarTex = getPrebakedPowerBarGradCanvas();
    if (pBarTex) {
      const srcW = Math.max(2, Math.round(128 * (fillW / colW)));
      ctx.drawImage(pBarTex, 0, 0, srcW, 8, rightColX, barY, fillW, barH);
    } else {
      ctx.fillStyle = powHit ? '#F59E0B' : '#10B981';
      roundRectPath(ctx, rightColX, barY, fillW, barH, 3.5);
      ctx.fill();
    }

    const powSweetX = rightColX + powSweetFrac * colW;
    ctx.fillStyle = powHit ? 'rgba(253, 224, 71, 0.78)' : 'rgba(253, 224, 71, 0.34)';
    ctx.fillRect(powSweetX - 6, barY, 12, barH);
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(powSweetX - 1.2, barY - 2.5, 2.4, barH + 5);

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
      const degHit = Math.abs(curDeg - SWEET_DEG) <= 1.25;
      const powHit = Math.abs(curPower - SWEET_POWER) <= 0.05;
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
        bothGold ? '⚡ 角度+力度双金重合！立即出杆清台！' : '👆 轻点屏幕出杆 · 双金标重合即12球全清',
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
      const label = pottedCount === MAX_TARGETS && !cueScratched
        ? '🏆 12球全部进袋！等待球局定格…'
        : (cueScratched ? '💀 白球洗袋！等待结算…' : `🎱 出杆已锁定 · 已进 ${pottedCount}/${MAX_TARGETS} 球…`);
      drawBadge(ctx, w * 0.5, cy, label, {
        bg: 'rgba(9, 22, 17, 0.84)',
        color: pottedCount === MAX_TARGETS && !cueScratched ? '#FDE047' : '#CBD5E1',
        border: pottedCount === MAX_TARGETS && !cueScratched ? '#FDE047' : 'rgba(255,255,255,0.2)',
        fontSize: 13,
        padX: 16,
        h: 32,
        maxWidth: w - 28,
      });
    }
  }

  function drawFeedOverlay(ctx, w, h, safe) {
    if (!isFeed) return;
    drawBadge(ctx, w * 0.5, safe.top + 22, '🎱 一杆清台 · 12球神之斯诺克', {
      bg: 'rgba(9, 22, 17, 0.88)',
      color: '#FDE68A',
      border: 'rgba(212, 175, 55, 0.65)',
      fontSize: 14.2,
      padX: 16,
      h: 34,
      maxWidth: w - 32,
    });
  }

  function drawSettlementScreen(ctx, w, h, safe) {
    if (isFeed || phase !== 'result') return;

    const out = cachedOutcome || evaluateOutcome();
    const enterP = clamp(resultTimer / 0.28, 0, 1);
    const easeOut = 1 - (1 - enterP) ** 3;
    const isShort = h < 700;

    ctx.save();
    ctx.fillStyle = `rgba(3, 10, 8, ${(0.74 * easeOut).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);

    if (out.isMiracle && confetti.length > 0) {
      ctx.save();
      ctx.globalAlpha = 0.88 * easeOut;
      for (let i = 0; i < confetti.length; i++) {
        const c = confetti[i];
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
        ctx.restore();
      }
      ctx.restore();
    }

    // Symmetrical card height sized cleanly for BOTH 375x812 and short 375x667!
    const cardW = Math.min(338, w - 24);
    const cardH = purePosterMode
      ? (isShort ? 426 : 448)
      : (isShort ? 464 : 488);
    const safeMidY = (safe.top + safe.bottom) * 0.5;
    const cardX = (w - cardW) * 0.5;
    const cardY = clamp(safeMidY - cardH * 0.5, safe.top + 8, safe.bottom - cardH - 8);

    const sc = 0.92 + 0.08 * easeOut;
    ctx.translate(w * 0.5, cardY + cardH * 0.5);
    ctx.scale(sc, sc);
    ctx.translate(-w * 0.5, -(cardY + cardH * 0.5));
    ctx.globalAlpha = easeOut;

    // Concentric golden aura rings (ZERO ctx.shadowBlur -> zero Android GPU stall!)
    if (out.isMiracle) {
      const halos = [
        { pad: 10, alpha: 0.09, lw: 6, r: 28 },
        { pad: 5, alpha: 0.16, lw: 4, r: 25 },
        { pad: 2, alpha: 0.28, lw: 2.5, r: 23 },
      ];
      for (let i = 0; i < halos.length; i++) {
        const hl = halos[i];
        roundRectPath(ctx, cardX - hl.pad, cardY - hl.pad, cardW + hl.pad * 2, cardH + hl.pad * 2, hl.r);
        ctx.strokeStyle = `rgba(250, 204, 21, ${hl.alpha})`;
        ctx.lineWidth = hl.lw;
        ctx.stroke();
      }
    }

    // Layered opaque emerald-obsidian card body (zero per-frame gradient, zero C2D-06 alpha bleed!)
    roundRectPath(ctx, cardX, cardY, cardW, cardH, 22);
    ctx.fillStyle = '#07140F';
    ctx.fill();

    roundRectPath(ctx, cardX + 1, cardY + 1, cardW - 2, Math.round(cardH * 0.42), 21);
    ctx.fillStyle = '#0D231A';
    ctx.fill();

    roundRectPath(ctx, cardX, cardY, cardW, cardH, 22);
    ctx.strokeStyle = out.isMiracle ? '#FDE047' : 'rgba(212, 175, 55, 0.62)';
    ctx.lineWidth = out.isMiracle ? 2.4 : 1.6;
    ctx.stroke();

    roundRectPath(ctx, cardX + 5, cardY + 5, cardW - 10, cardH - 10, 17);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1;
    ctx.stroke();

    let curY = cardY + (isShort ? 24 : 28);

    // 1. Top Broadcast Badge
    drawBadge(ctx, w * 0.5, curY, out.badge, {
      bg: out.accentBg,
      color: out.accent,
      border: out.accent,
      fontSize: 11.2,
      padX: 13,
      h: 23,
      maxWidth: cardW - 28,
    });
    curY += isShort ? 28 : 32;

    // 2. Rank Title
    fillFittedText(ctx, out.title, w * 0.5, curY, cardW - 26, isShort ? 21 : 23, {
      weight: 900,
      color: '#FFFBEB',
    });
    curY += isShort ? 40 : 45;

    // 3. Giant Score Display
    const scoreStr = String(out.netScore);
    ctx.save();
    ctx.font = `900 ${isShort ? 48 : 54}px "PingFang SC", system-ui, sans-serif`;
    const numW = ctx.measureText(scoreStr).width;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = out.accent;
    ctx.fillText(scoreStr, w * 0.5 - 10, curY);
    ctx.font = '800 17px "PingFang SC", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(254, 243, 199, 0.85)';
    ctx.textAlign = 'left';
    ctx.fillText('分', w * 0.5 + numW * 0.5 - 4, curY + 11);
    ctx.restore();

    curY += isShort ? 28 : 32;

    const summaryLine = cueScratched
      ? `进洞 ${pottedCount} / ${MAX_TARGETS} 球  ·  母球洗袋 -4 分`
      : (pottedCount === MAX_TARGETS
        ? `完美 ${MAX_TARGETS} / ${MAX_TARGETS} 球全收 · 单杆满分清台`
        : `单杆进洞 ${pottedCount} / ${MAX_TARGETS} 球  ·  满分 ${MAX_SCORE} 分`);
    fillFittedText(ctx, summaryLine, w * 0.5, curY, cardW - 26, 12.2, {
      weight: 800,
      color: cueScratched ? '#FDA4AF' : '#A7F3D0',
    });
    curY += isShort ? 19 : 21;

    // 4. Commentary
    fillFittedText(ctx, out.subtitle, w * 0.5, curY, cardW - 28, 11.2, {
      weight: 600,
      color: '#CBD5E1',
    });
    curY += isShort ? 20 : 22;

    // 5. 12-Ball Showcase Tray (2 rows x 6 balls: pre-sorted targetBallsOrdered!)
    const trayX = cardX + 16;
    const trayW = cardW - 32;
    const rowH = isShort ? 47 : 50;
    const trayH = rowH * 2 + 8;
    roundRectPath(ctx, trayX, curY, trayW, trayH, 14);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath();
    ctx.moveTo(trayX + 10, curY + rowH + 4);
    ctx.lineTo(trayX + trayW - 10, curY + rowH + 4);
    ctx.stroke();

    const sprites = getPrebakedBallSprites();
    const cellW = trayW / 6;
    const bDraw = isShort ? 25 : 27;

    for (let i = 0; i < targetBallsOrdered.length; i++) {
      const tb = targetBallsOrdered[i];
      const st = BALL_STYLES[tb.kind];
      const row = i < 6 ? 0 : 1;
      const col = i % 6;
      const cx = trayX + cellW * (col + 0.5);
      const rTop = curY + 4 + row * rowH;
      const ballY = rTop + (isShort ? 17 : 18);
      const sp = sprites[tb.kind];

      ctx.save();
      if (tb.potted) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.18)';
        ctx.beginPath();
        ctx.arc(cx, ballY, bDraw * 0.52, 0, Math.PI * 2);
        ctx.fill();
        if (sp) ctx.drawImage(sp, cx - bDraw * 0.5, ballY - bDraw * 0.5, bDraw, bDraw);
      } else {
        ctx.globalAlpha = 0.28;
        if (sp) ctx.drawImage(sp, cx - (bDraw - 2) * 0.5, ballY - (bDraw - 2) * 0.5, bDraw - 2, bDraw - 2);
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.6)';
        ctx.setLineDash([2.5, 2.5]);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(cx, ballY, bDraw * 0.43, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();

      fillFittedText(ctx, tb.potted ? `+${tb.pts}` : st.short, cx, rTop + rowH - 8.5, cellW - 4, 10.5, {
        weight: 800,
        color: tb.potted ? '#FDE047' : '#64748B',
      });
    }
    curY += trayH + (isShort ? 10 : 12);

    // 6. Telemetry Grid (Clicked Angle & Power vs Sweet Spot -6.0° / 79%)
    const boxGap = 10;
    const boxW = (trayW - boxGap) * 0.5;
    const boxH = isShort ? 56 : 59;

    const absDegErr = Math.abs(out.degDelta);
    const absPowErr = Math.abs(out.powDelta);
    const degSub = absDegErr <= 1.25
      ? `偏差 ${absDegErr.toFixed(1)}° · 黄金吻合`
      : `${out.degDelta > 0 ? '偏右' : '偏左'} ${absDegErr.toFixed(1)}° (标准 -6.0°)`;
    const powSub = absPowErr <= 5
      ? `偏差 ${absPowErr}% · 完美力道`
      : `${out.powDelta > 0 ? '偏重' : '偏轻'} ${absPowErr}% (标准 79%)`;

    const stats = [
      {
        x: trayX,
        label: '出杆角度',
        val: `${shotRawDeg >= 0 ? '+' : ''}${shotRawDeg.toFixed(1)}°`,
        sub: degSub,
        good: absDegErr <= 1.25,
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

      fillFittedText(ctx, st.label, st.x + boxW * 0.5, curY + 12, boxW - 12, 10.2, {
        weight: 700, color: '#94A3B8',
      });
      fillFittedText(ctx, st.val, st.x + boxW * 0.5, curY + 30, boxW - 12, 17.5, {
        weight: 900, color: st.good ? '#FDE047' : '#F8FAFC',
      });
      fillFittedText(ctx, st.sub, st.x + boxW * 0.5, curY + boxH - 10, boxW - 10, 9.6, {
        weight: 700, color: st.good ? '#86EFAC' : '#94A3B8',
      });
    }
    curY += boxH + (isShort ? 10 : 12);

    // 7. Personal Best Strip
    const bestText = isNewRecord
      ? `✨ 新纪录！最高 ${record.bestScore} 分  ·  累计清台 ${record.clears} 次`
      : `历史最高 ${record.bestScore} 分  ·  累计清台 ${record.clears} 次`;
    fillFittedText(ctx, bestText, w * 0.5, curY + 6, cardW - 28, 11.8, {
      weight: 800,
      color: isNewRecord ? '#FDE047' : '#94A3B8',
    });
    curY += isShort ? 22 : 24;

    // 8. Action Buttons OR Clean Poster Signature
    if (!purePosterMode) {
      const btnGap = 10;
      const btnW = (trayW - btnGap) * 0.5;
      const btnH = isShort ? 42 : 44;
      const replayRect = { x: trayX, y: curY, w: btnW, h: btnH };
      const shareRect = { x: trayX + btnW + btnGap, y: curY, w: btnW, h: btnH };
      lastReplayBtn = replayRect;
      lastShareBtn = shareRect;

      drawPillButton(ctx, replayRect, '🔄 再来一局', {
        bg: '#10B981',
        bgBottom: '#047857',
        text: '#ECFDF5',
        border: 'rgba(167, 243, 208, 0.85)',
        fontSize: 15,
        radius: 22,
      });

      drawPillButton(ctx, shareRect, '📸 分享战绩', {
        bg: '#F59E0B',
        bgBottom: '#B45309',
        text: '#FFFBEB',
        border: 'rgba(254, 240, 138, 0.92)',
        fontSize: 15,
        radius: 22,
        shimmer: out.isMiracle ? totalTime : null,
      });
    } else {
      lastReplayBtn = null;
      lastShareBtn = null;
      fillFittedText(ctx, '一杆清台：神之斯诺克  ·  仅此一杆，12球你能清几颗？', w * 0.5, curY + 12, cardW - 26, 11.2, {
        weight: 800,
        color: 'rgba(253, 230, 138, 0.78)',
      });
    }

    ctx.restore();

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

  if (enableTestHook && typeof window !== 'undefined' && !isFeed) {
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
      audio.stopAll();
    },
    pause() {
      paused = true;
      audio.stopAll();
    },
    resume() {
      paused = false;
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
      paused = true;
      audio.destroy();
      if (enableTestHook && typeof window !== 'undefined' && !isFeed && window.__snookerTest) {
        delete window.__snookerTest;
      }
    },
  };
}
