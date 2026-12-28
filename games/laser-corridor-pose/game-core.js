/**
 * 《绝境激光廊：摆姿躲红线》 (Resident Evil Sterile White-Glass Laser Hallway Pose-Dodge!)
 * - Iconic Resident Evil frosted-white bio-lab corridor receding in crisp 1-point 3D perspective.
 * - Sleek matte-obsidian & glowing-cyan Articulated 2-Bone IK Tactical Cyber-Spy.
 * - Effortless 1-Finger Pose Sculpting:
 *     * Drag ANY glowing joint (Head, Waist/Core, Left/Right Hands, Left/Right Feet) with real 2-Bone IK!
 *     * Drag empty corridor space to slide your entire posed Spy cleanly anywhere in the hall!
 *     * 4 Instant 1-Tap Acrobatic Quick-Pose Presets (`贴地趴`, `一字马`, `撑墙悬`, `缩团球`) + `⚡过线!` speed-pass!
 * - Real-time live collision preview: limbs touching incoming red beams pulse warning RED; 100% clear glows EMERALD SAFE!
 * - Hilarious PG-13 Cyber-Limb Detachment: clipping an arm or leg cleanly severs it with electric cyan sparks so you
 *   KEEP PLAYING missing limbs (`完好度 80% -> 40%`), until Head/Core gets sliced!
 * - 8 Escalating Resident Evil Waves culminating in the legendary 3D Red Laser Grid escape!
 */
import { roundRectPath, fillFittedText, createJuice } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';
import { drawRefreshIcon } from '../../shared/onetap-icons.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const dist2 = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

// Exact Point-to-Segment Distance
function pointSegDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

// Exact Segment-to-Segment Minimum Distance (for accurate bone vs laser collision!)
function segSegDist(ax, ay, bx, by, cx, cy, dx, dy) {
  const ccw = (p1x, p1y, p2x, p2y, p3x, p3y) => (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
  const cross = (ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy)) &&
                (ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy));
  if (cross) return 0;
  return Math.min(
    pointSegDist(ax, ay, cx, cy, dx, dy),
    pointSegDist(bx, by, cx, cy, dx, dy),
    pointSegDist(cx, cy, ax, ay, bx, by),
    pointSegDist(dx, dy, ax, ay, bx, by)
  );
}

// Analytical 2-Bone Inverse Kinematics with Rubber-Hose Stretch (lets noodle limbs genuinely reach glass walls!)
function solveIK2(rx, ry, tx, ty, L1, L2, bendSign = 1) {
  const dx = tx - rx, dy = ty - ry;
  const rawD = Math.hypot(dx, dy);
  const baseMax = (L1 + L2) * 0.992;
  const stretchMax = (L1 + L2) * 2.15;
  const minReach = Math.abs(L1 - L2) + 2;
  if (rawD > baseMax) {
    const d = Math.min(rawD, stretchMax);
    const ratio = d / Math.max(0.001, rawD);
    const ex = rx + dx * ratio;
    const ey = ry + dy * ratio;
    const ux = -dy / Math.max(0.001, rawD), uy = dx / Math.max(0.001, rawD);
    const bow = Math.min(9, (d - baseMax) * 0.08) * bendSign;
    return { jx: (rx + ex) * 0.5 + ux * bow, jy: (ry + ey) * 0.5 + uy * bow, ex, ey };
  }
  const d = clamp(rawD, minReach, baseMax);
  const baseAng = Math.atan2(dy, dx);
  const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const a = Math.acos(cosA);
  const jointAng = baseAng + bendSign * a;
  const jx = rx + Math.cos(jointAng) * L1;
  const jy = ry + Math.sin(jointAng) * L1;
  const ex = rx + (dx / Math.max(0.001, rawD)) * d;
  const ey = ry + (dy / Math.max(0.001, rawD)) * d;
  return { jx, jy, ex, ey };
}

// Ray-casting Point-in-Polygon test for Sealed Crimson Laser Danger Zones (eliminates edge-cheese!)
function pointInPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-6) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

// 4 Escalating Difficulty Tiers × 5 Stages = 20 Un-Cheesable Resident Evil Bio-Lab Laser Puzzles!
// Every wave escalates in geometry tightness, countdown speed (`3.8s -> 2.35s`), and laser whip speed (`1.44 -> 1.95`).
// `lines`: blazing 3D laser beams; `zones`: sealed lethal crimson laser curtains (edges blocked — ZERO edge-cheese!)
const TIER_META = {
  1: { label: '热身', color: '#10B981', sweep: 1.44 },
  2: { label: '进阶', color: '#38BDF8', sweep: 1.56 },
  3: { label: '高危', color: '#F59E0B', sweep: 1.72 },
  4: { label: '地狱', color: '#EF4444', sweep: 1.90 },
};

const WAVES = [
  // ===================== TIER 1 (Stages 1–5) =====================
  {
    tier: 1, dur: 4.50, validPoses: ['crouch', 'prone', 'frog_squat', 'superman'],
    lines: [[[-1, 0.60], [1, 0.60]]],
    zones: [[[-1, 0.0], [1, 0.0], [1, 0.60], [-1, 0.60]]],
    demoPose: { hipX: 0.0, hipY: 0.88, tilt: 0.0, hl: [-0.16, 0.88], hr: [0.16, 0.88], fl: [-0.20, 0.96], fr: [0.20, 0.96] },
  },
  {
    tier: 1, dur: 4.40, validPoses: ['wall'],
    lines: [[[-1, 0.64], [1, 0.64]]],
    zones: [[[-1, 0.64], [1, 0.64], [1, 1.0], [-1, 1.0]]],
    demoPose: { hipX: 0.0, hipY: 0.35, tilt: 0.0, hl: [-0.86, 0.22], hr: [0.86, 0.22], fl: [-0.86, 0.46], fr: [0.86, 0.46] },
  },
  {
    tier: 1, dur: 4.30, validPoses: ['pencil', 'crouch', 'frog_squat'],
    lines: [[[-0.44, 0.0], [-0.44, 1.0]], [[0.44, 0.0], [0.44, 1.0]]],
    zones: [
      [[-1, 0.0], [-0.44, 0.0], [-0.44, 1.0], [-1, 1.0]],
      [[0.44, 0.0], [1, 0.0], [1, 1.0], [0.44, 1.0]],
    ],
    demoPose: { hipX: 0.0, hipY: 0.68, tilt: 0.0, hl: [-0.12, 0.82], hr: [0.12, 0.82], fl: [-0.12, 0.96], fr: [0.12, 0.96] },
  },
  {
    tier: 1, dur: 4.25, validPoses: ['crouch', 'frog_squat'],
    lines: [[[-1, 0.54], [1, 0.54]], [[0.08, 0.54], [0.08, 1.0]]],
    zones: [
      [[-1, 0.0], [1, 0.0], [1, 0.54], [-1, 0.54]],
      [[0.08, 0.54], [1, 0.54], [1, 1.0], [0.08, 1.0]],
    ],
    demoPose: { hipX: -0.46, hipY: 0.88, tilt: 0.0, hl: [-0.60, 0.88], hr: [-0.30, 0.88], fl: [-0.62, 0.96], fr: [-0.26, 0.96] },
  },
  {
    tier: 1, dur: 4.15, validPoses: ['crouch', 'frog_squat'],
    lines: [[[-1, 0.54], [1, 0.54]], [[-0.08, 0.54], [-0.08, 1.0]]],
    zones: [
      [[-1, 0.0], [1, 0.0], [1, 0.54], [-1, 0.54]],
      [[-1, 0.54], [-0.08, 0.54], [-0.08, 1.0], [-1, 1.0]],
    ],
    demoPose: { hipX: 0.46, hipY: 0.88, tilt: 0.0, hl: [0.30, 0.88], hr: [0.60, 0.88], fl: [0.26, 0.96], fr: [0.62, 0.96] },
  },

  // ===================== TIER 2 (Stages 6–10) =====================
  {
    tier: 2, dur: 4.05, validPoses: ['lean_right'],
    lines: [[[-1, 0.98], [0.14, 0.0]], [[-0.24, 1.0], [1, 0.14]]],
    zones: [
      [[-1, 0.0], [0.14, 0.0], [-1, 0.98]],
      [[1, 0.14], [1, 1.0], [-0.24, 1.0]],
    ],
    demoPose: { hipX: -0.26, hipY: 0.74, tilt: 0.42, hl: [-0.26, 0.56], hr: [0.06, 0.54], fl: [-0.48, 0.95], fr: [-0.32, 0.95] },
  },
  {
    tier: 2, dur: 4.00, validPoses: ['lean_left'],
    lines: [[[-0.14, 0.0], [1, 0.98]], [[-1, 0.14], [0.24, 1.0]]],
    zones: [
      [[-0.14, 0.0], [1, 0.0], [1, 0.98]],
      [[-1, 0.14], [0.24, 1.0], [-1, 1.0]],
    ],
    demoPose: { hipX: 0.26, hipY: 0.74, tilt: -0.42, hl: [-0.06, 0.54], hr: [0.26, 0.56], fl: [0.32, 0.95], fr: [0.48, 0.95] },
  },
  {
    tier: 2, dur: 3.95, validPoses: ['split'],
    lines: [
      [[-1, 0.24], [1, 0.24]],
      [[-0.20, 0.75], [0.20, 0.75]],
      [[-0.20, 0.75], [-0.20, 1.0]],
      [[0.20, 0.75], [0.20, 1.0]],
    ],
    zones: [
      [[-1, 0.0], [1, 0.0], [1, 0.24], [-1, 0.24]],
      [[-0.20, 0.75], [0.20, 0.75], [0.20, 1.0], [-0.20, 1.0]],
      [[-1, 0.24], [-0.80, 0.24], [-0.80, 1.0], [-1, 1.0]],
      [[0.80, 0.24], [1, 0.24], [1, 1.0], [0.80, 1.0]],
    ],
    demoPose: { hipX: 0.0, hipY: 0.64, tilt: 0.0, hl: [-0.40, 0.54], hr: [0.40, 0.54], fl: [-0.62, 0.95], fr: [0.62, 0.95] },
  },
  {
    tier: 2, dur: 3.90, validPoses: ['prone', 'superman'],
    lines: [[[-1, 0.74], [1, 0.74]]],
    zones: [[[-1, 0.0], [1, 0.0], [1, 0.74], [-1, 0.74]]],
    demoPose: { hipX: -0.14, hipY: 0.91, tilt: 1.44, hl: [0.26, 0.94], hr: [0.44, 0.95], fl: [-0.62, 0.94], fr: [-0.46, 0.96] },
  },
  {
    tier: 2, dur: 3.85, validPoses: ['crouch', 'frog_squat'],
    lines: [[[-1, 0.0], [1, 1.0]], [[1, 0.0], [-1, 1.0]]],
    zones: [
      [[-1, 0.0], [1, 0.0], [0.0, 0.50]],
      [[-1, 0.0], [0.0, 0.50], [-1, 1.0]],
      [[1, 0.0], [1, 1.0], [0.0, 0.50]],
    ],
    demoPose: { hipX: 0.0, hipY: 0.88, tilt: 0.0, hl: [-0.16, 0.88], hr: [0.16, 0.88], fl: [-0.22, 0.96], fr: [0.22, 0.96] },
  },

  // ===================== TIER 3 (Stages 11–15) =====================
  {
    tier: 3, dur: 3.75, validPoses: ['wall'],
    lines: [[[-1, 0.12], [1, 0.12]], [[-1, 0.58], [1, 0.58]]],
    zones: [
      [[-1, 0.0], [1, 0.0], [1, 0.12], [-1, 0.12]],
      [[-1, 0.58], [1, 0.58], [1, 1.0], [-1, 1.0]],
    ],
    demoPose: { hipX: 0.0, hipY: 0.35, tilt: 0.0, hl: [-0.86, 0.22], hr: [0.86, 0.22], fl: [-0.86, 0.46], fr: [0.86, 0.46] },
  },
  {
    tier: 3, dur: 3.70, validPoses: ['crouch', 'frog_squat'],
    lines: [[[-0.74, 1.0], [0.0, 0.24]], [[0.0, 0.24], [0.74, 1.0]]],
    zones: [
      [[-1, 0.0], [0.0, 0.0], [0.0, 0.24], [-0.74, 1.0], [-1, 1.0]],
      [[0.0, 0.0], [1, 0.0], [1, 1.0], [0.74, 1.0], [0.0, 0.24]],
    ],
    demoPose: { hipX: 0.0, hipY: 0.88, tilt: 0.0, hl: [-0.16, 0.88], hr: [0.16, 0.88], fl: [-0.20, 0.96], fr: [0.20, 0.96] },
  },
  {
    tier: 3, dur: 3.65, validPoses: ['split'],
    lines: [
      [[-1, 0.24], [1, 0.24]],
      [[-0.38, 0.76], [-0.06, 0.76]],
      [[-0.38, 0.76], [-0.38, 1.0]],
      [[-0.06, 0.76], [-0.06, 1.0]],
    ],
    zones: [
      [[-1, 0.0], [1, 0.0], [1, 0.24], [-1, 0.24]],
      [[-0.38, 0.76], [-0.06, 0.76], [-0.06, 1.0], [-0.38, 1.0]],
      [[-1, 0.24], [-0.88, 0.24], [-0.88, 1.0], [-1, 1.0]],
      [[0.76, 0.24], [1, 0.24], [1, 1.0], [0.76, 1.0]],
    ],
    demoPose: { hipX: -0.22, hipY: 0.64, tilt: 0.0, hl: [-0.62, 0.54], hr: [0.18, 0.54], fl: [-0.80, 0.95], fr: [0.36, 0.95] },
  },
  {
    tier: 3, dur: 3.60, validPoses: ['pencil'],
    lines: [[[-0.35, 0.0], [-0.35, 1.0]], [[0.35, 0.0], [0.35, 1.0]]],
    zones: [
      [[-1, 0.0], [-0.35, 0.0], [-0.35, 1.0], [-1, 1.0]],
      [[0.35, 0.0], [1, 0.0], [1, 1.0], [0.35, 1.0]],
    ],
    demoPose: { hipX: 0.0, hipY: 0.68, tilt: 0.0, hl: [-0.12, 0.82], hr: [0.12, 0.82], fl: [-0.12, 0.96], fr: [0.12, 0.96] },
  },
  {
    tier: 3, dur: 3.55, validPoses: ['wall'],
    lines: [[[-1, 0.16], [1, 0.16]], [[-1, 0.54], [1, 0.54]]],
    zones: [
      [[-1, 0.0], [1, 0.0], [1, 0.16], [-1, 0.16]],
      [[-1, 0.54], [1, 0.54], [1, 1.0], [-1, 1.0]],
    ],
    demoPose: { hipX: 0.0, hipY: 0.35, tilt: 0.0, hl: [-0.86, 0.22], hr: [0.86, 0.22], fl: [-0.86, 0.46], fr: [0.86, 0.46] },
  },

  // ===================== TIER 4 (Stages 16–20) =====================
  {
    tier: 4, dur: 3.50, validPoses: ['lean_right'],
    lines: [[[-1, 0.98], [0.06, 0.0]], [[-0.32, 1.0], [1, 0.06]]],
    zones: [
      [[-1, 0.0], [0.06, 0.0], [-1, 0.98]],
      [[1, 0.06], [1, 1.0], [-0.32, 1.0]],
    ],
    demoPose: { hipX: -0.32, hipY: 0.74, tilt: 0.43, hl: [-0.32, 0.56], hr: [0.00, 0.54], fl: [-0.54, 0.95], fr: [-0.38, 0.95] },
  },
  {
    tier: 4, dur: 3.45, validPoses: ['crouch', 'frog_squat'],
    lines: [
      [[-1, 0.58], [1, 0.58]],
      [[-0.86, 0.58], [-0.86, 1.0]],
      [[-0.02, 0.58], [-0.02, 1.0]],
    ],
    zones: [
      [[-1, 0.0], [1, 0.0], [1, 0.58], [-1, 0.58]],
      [[-1, 0.58], [-0.86, 0.58], [-0.86, 1.0], [-1, 1.0]],
      [[-0.02, 0.58], [1, 0.58], [1, 1.0], [-0.02, 1.0]],
    ],
    demoPose: { hipX: -0.44, hipY: 0.87, tilt: 0.0, hl: [-0.58, 0.90], hr: [-0.30, 0.90], fl: [-0.60, 0.96], fr: [-0.28, 0.96] },
  },
  {
    tier: 4, dur: 3.40, validPoses: ['split'],
    lines: [
      [[-1, 0.36], [1, 0.36]],
      [[-0.22, 0.75], [0.22, 0.75]],
      [[-0.22, 0.75], [-0.22, 1.0]],
      [[0.22, 0.75], [0.22, 1.0]],
    ],
    zones: [
      [[-1, 0.0], [1, 0.0], [1, 0.36], [-1, 0.36]],
      [[-0.22, 0.75], [0.22, 0.75], [0.22, 1.0], [-0.22, 1.0]],
      [[-1, 0.36], [-0.82, 0.36], [-0.82, 1.0], [-1, 1.0]],
      [[0.82, 0.36], [1, 0.36], [1, 1.0], [0.82, 1.0]],
    ],
    demoPose: { hipX: 0.0, hipY: 0.64, tilt: 0.0, hl: [-0.40, 0.54], hr: [0.40, 0.54], fl: [-0.62, 0.95], fr: [0.62, 0.95] },
  },
  {
    tier: 4, dur: 3.35, validPoses: ['prone', 'superman'],
    lines: [
      [[-1, 0.76], [1, 0.76]],
      [[-0.78, 0.76], [-0.78, 1.0]],
      [[0.78, 0.76], [0.78, 1.0]],
    ],
    zones: [
      [[-1, 0.0], [1, 0.0], [1, 0.76], [-1, 0.76]],
      [[-1, 0.76], [-0.78, 0.76], [-0.78, 1.0], [-1, 1.0]],
      [[0.78, 0.76], [1, 0.76], [1, 1.0], [0.78, 1.0]],
    ],
    demoPose: { hipX: -0.14, hipY: 0.91, tilt: 1.44, hl: [0.26, 0.94], hr: [0.44, 0.95], fl: [-0.62, 0.94], fr: [-0.46, 0.96] },
  },
  {
    tier: 4, dur: 3.30, validPoses: ['crouch', 'frog_squat'],
    lines: [
      [[-0.43, 0.0], [-0.43, 1.0]],
      [[0.43, 0.0], [0.43, 1.0]],
      [[-1, 0.24], [1, 0.24]],
      [[-1, 0.54], [1, 0.54]],
    ],
    zones: [
      [[-1, 0.0], [1, 0.0], [1, 0.54], [-1, 0.54]],
      [[-1, 0.54], [-0.43, 0.54], [-0.43, 1.0], [-1, 1.0]],
      [[0.43, 0.54], [1, 0.54], [1, 1.0], [0.43, 1.0]],
    ],
    demoPose: { hipX: 0.0, hipY: 0.86, tilt: 0.0, hl: [-0.14, 0.90], hr: [0.14, 0.90], fl: [-0.16, 0.96], fr: [0.16, 0.96] },
  },
];

// 24 Hilarious Rubber-Hose Action Poses!
// Core 9 functional poses + 15 increasingly chaotic comedy decoy poses unlocked progressively as stages get harder!
const RANDOM_POSES = [
  // Core functional clearance poses (0–8)
  { id: 'crouch',       anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.86, tilt: 0.0,   hl: [-0.14, 0.90], hr: [0.14, 0.90], fl: [-0.16, 0.96], fr: [0.16, 0.96] } },
  { id: 'prone',        anchorCenter: false, pose: { hipX: -0.14, hipY: 0.91, tilt: 1.44,  hl: [0.40, 0.94],  hr: [0.58, 0.95], fl: [-0.48, 0.94], fr: [-0.32, 0.96] } },
  { id: 'wall',         anchorCenter: true,  pose: { hipX: 0.0,   hipY: 0.35, tilt: 0.0,   hl: [-0.86, 0.22], hr: [0.86, 0.22], fl: [-0.86, 0.46], fr: [0.86, 0.46] } },
  { id: 'split',        anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.64, tilt: 0.0,   hl: [-0.40, 0.54], hr: [0.40, 0.54], fl: [-0.62, 0.95], fr: [0.62, 0.95] } },
  { id: 'lean_right',   anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.74, tilt: 0.43,  hl: [0.00, 0.56],  hr: [0.32, 0.54], fl: [-0.22, 0.95], fr: [-0.06, 0.95] } },
  { id: 'lean_left',    anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.74, tilt: -0.43, hl: [-0.32, 0.54], hr: [0.00, 0.56], fl: [0.06, 0.95],  fr: [0.22, 0.95] } },
  { id: 'pencil',       anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.68, tilt: 0.0,   hl: [-0.12, 0.82], hr: [0.12, 0.82], fl: [-0.12, 0.96], fr: [0.12, 0.96] } },
  { id: 'frog_squat',   anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.87, tilt: 0.0,   hl: [-0.15, 0.90], hr: [0.15, 0.90], fl: [-0.18, 0.96], fr: [0.18, 0.96] } },
  { id: 'superman',     anchorCenter: false, pose: { hipX: 0.14,  hipY: 0.91, tilt: -1.44, hl: [-0.58, 0.95], hr: [-0.40, 0.94], fl: [0.32, 0.96], fr: [0.48, 0.94] } },
  // Chaotic comedy decoy poses (9–23) — progressively dilute the pool in later stages!
  { id: 'starfish',     anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.66, tilt: 0.0,   hl: [-0.66, 0.36], hr: [0.66, 0.36], fl: [-0.50, 0.95], fr: [0.50, 0.95] } },
  { id: 'crane_kick',   anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.66, tilt: 0.14,  hl: [-0.56, 0.44], hr: [0.56, 0.38], fl: [-0.14, 0.96], fr: [0.44, 0.68] } },
  { id: 't_pose',       anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.66, tilt: 0.0,   hl: [-0.68, 0.50], hr: [0.68, 0.50], fl: [-0.14, 0.96], fr: [0.14, 0.96] } },
  { id: 'cheer_v',      anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.66, tilt: 0.0,   hl: [-0.48, 0.24], hr: [0.48, 0.24], fl: [-0.30, 0.96], fr: [0.30, 0.96] } },
  { id: 'dab_left',     anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.68, tilt: -0.22, hl: [-0.66, 0.30], hr: [-0.26, 0.48], fl: [-0.36, 0.96], fr: [0.28, 0.96] } },
  { id: 'dab_right',    anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.68, tilt: 0.22,  hl: [0.26, 0.48],  hr: [0.66, 0.30], fl: [-0.28, 0.96], fr: [0.36, 0.96] } },
  { id: 'disco_point',  anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.66, tilt: 0.12,  hl: [-0.42, 0.72], hr: [0.46, 0.22], fl: [-0.32, 0.96], fr: [0.26, 0.96] } },
  { id: 'ballet_spin',  anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.65, tilt: -0.18, hl: [-0.34, 0.26], hr: [0.60, 0.44], fl: [-0.10, 0.96], fr: [0.56, 0.72] } },
  { id: 'zombie_reach', anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.68, tilt: 0.28,  hl: [0.48, 0.48],  hr: [0.60, 0.56], fl: [-0.26, 0.96], fr: [0.18, 0.96] } },
  { id: 'karate_chop',  anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.70, tilt: -0.16, hl: [-0.62, 0.56], hr: [0.54, 0.38], fl: [-0.44, 0.96], fr: [0.44, 0.96] } },
  { id: 'sumo_wide',    anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.74, tilt: 0.0,   hl: [-0.56, 0.64], hr: [0.56, 0.64], fl: [-0.52, 0.96], fr: [0.52, 0.96] } },
  { id: 'lunge_left',   anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.72, tilt: -0.32, hl: [-0.58, 0.44], hr: [0.42, 0.66], fl: [-0.58, 0.96], fr: [0.42, 0.96] } },
  { id: 'lunge_right',  anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.72, tilt: 0.32,  hl: [-0.42, 0.66], hr: [0.58, 0.44], fl: [-0.42, 0.96], fr: [0.58, 0.96] } },
  { id: 'jumping_jack', anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.65, tilt: 0.0,   hl: [-0.58, 0.24], hr: [0.58, 0.24], fl: [-0.54, 0.94], fr: [0.54, 0.94] } },
  { id: 'yoga_tuck',    anchorCenter: false, pose: { hipX: 0.0,   hipY: 0.76, tilt: -0.68, hl: [-0.44, 0.58], hr: [0.34, 0.48], fl: [-0.28, 0.94], fr: [0.48, 0.74] } },
];

// 4 Switchable Hilarious Abstract Ragdoll Skins contrasting with the serious Bio-Lab Laser Corridor!
const ABSTRACT_SKINS = [
  { id: 'panda',   icon: '🐼', name: '暴走熊猫', body: '#FFFDF7', limb: '#FFFDF7', belly: '#F8FAFC', shorts: '#EF4444', shortsTrim: '#FEF08A', glove: '#FFFFFF', shoe: '#FACC15', outline: '#111827' },
  { id: 'frog',    icon: '🐸', name: '发癫大眼蛙', body: '#84CC16', limb: '#84CC16', belly: '#FEF9C3', shorts: '#F43F5E', shortsTrim: '#FFFFFF', glove: '#A3E635', shoe: '#FB923C', outline: '#14532D' },
  { id: 'chicken', icon: '🐔', name: '尖叫黄鸡', body: '#FACC15', limb: '#FDE047', belly: '#FEF9C3', shorts: '#3B82F6', shortsTrim: '#FFFFFF', glove: '#FEF08A', shoe: '#F97316', outline: '#451A03' },
  { id: 'alien',   icon: '👽', name: '细狗外星人', body: '#4ADE80', limb: '#4ADE80', belly: '#BBF7D0', shorts: '#7C3AED', shortsTrim: '#FDE047', glove: '#86EFAC', shoe: '#E2E8F0', outline: '#064E3B' },
];

const STAND_POSE = {
  hipX: 0.0, hipY: 0.68, tilt: 0.0,
  hl: [-0.36, 0.66], hr: [0.36, 0.66],
  fl: [-0.22, 0.96], fr: [0.22, 0.96],
};

export function createLaserCorridorCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio(
    ['corridor_hum', 'laser_charge', 'laser_sweep', 'graze_ting', 'limb_slice', 'door_escape', 'wall_grip', 'bullet_graze', 'base:click'],
    './assets/'
  );
  const juice = createJuice();

  let bgmEl = null;
  let bgmStarted = false;
  if (typeof Audio !== 'undefined' && !isFeed) {
    bgmEl = new Audio('./assets/corridor_hum.mp3');
    bgmEl.loop = true;
    bgmEl.volume = 0.34;
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!bgmEl) return;
        if (document.hidden) bgmEl.pause();
        else if (bgmStarted && !audio.isMuted() && (phase === 'pose' || phase === 'sweep')) {
          bgmEl.play().catch(() => {});
        }
      });
    }
  }

  function syncBgm(on) {
    if (!bgmEl || isFeed) return;
    if (on && !audio.isMuted()) {
      bgmStarted = true;
      if (bgmEl.paused) bgmEl.play().catch(() => {});
    } else {
      bgmEl.pause();
    }
  }

  const bgImg = typeof Image !== 'undefined' ? new Image() : null;
  if (bgImg) bgImg.src = './assets/corridor_bg.jpg';

  // Run state
  let t = 0;
  let phase = 'pose'; // 'pose' | 'sweep' | 'dead' | 'victory'
  let phaseT = 0;
  let waveIdx = 0;
  let endlessMode = false;
  let skinIdx = 0;
  let score = 0;
  let streak = 0;
  let waveZ = 0;
  let waveDur = 3.4;
  let waveTimer = 0;
  let sweepChecked = false;
  let closestGrazeMm = 999;
  let bestWaveGrazeMm = 999;
  let cleanWaves = 0;
  let hitStop = 0;
  let slowMoTimer = 0;
  let flashAlpha = 0;
  let alertFlash = 0;
  let grazeFlash = 0;
  let wasWallBraced = false;
  let speechBubble = { text: '', timer: 0 };
  let activeWave = WAVES[0];

  function getSkin() { return ABSTRACT_SKINS[skinIdx % ABSTRACT_SKINS.length]; }
  function showSpeech() {}
  function cycleSkin() {
    skinIdx = (skinIdx + 1) % ABSTRACT_SKINS.length;
    if (!isFeed) audio.play('base:click', 0.62, 1.24);
  }

  // Ragdoll pose in normalized corridor space (smoothly lerped from target pose!)
  const pose = {
    hipX: 0, hipY: 0.68, tilt: 0,
    hl: [-0.36, 0.66], hr: [0.36, 0.66],
    fl: [-0.22, 0.96], fr: [0.22, 0.96],
  };
  const targetPose = {
    hipX: 0, hipY: 0.68, tilt: 0,
    hl: [-0.36, 0.66], hr: [0.36, 0.66],
    fl: [-0.22, 0.96], fr: [0.22, 0.96],
  };

  // Limb integrity (`true` = attached, `false` = hilariously bandaged after laser clip!)
  const limbsAlive = { armL: true, armR: true, legL: true, legR: true };
  let activeDragHandle = null; // 'body' | 'head' | 'hl' | 'hr' | 'fl' | 'fr'
  let dragPrev = null;

  // VFX
  const detachedLimbs = [];
  const sparks = [];
  const callouts = [];

  function clonePoseTo(src, dst) {
    dst.hipX = src.hipX; dst.hipY = src.hipY; dst.tilt = src.tilt;
    dst.hl = [src.hl[0], src.hl[1]]; dst.hr = [src.hr[0], src.hr[1]];
    dst.fl = [src.fl[0], src.fl[1]]; dst.fr = [src.fr[0], src.fr[1]];
  }

  function getIntegrityPct() {
    let n = 2;
    if (limbsAlive.armL) n++;
    if (limbsAlive.armR) n++;
    if (limbsAlive.legL) n++;
    if (limbsAlive.legR) n++;
    return Math.round((40 + (n - 2) * 15));
  }

  // Real physical Wall-Grip check: MUST press at least 1 left limb against left wall AND 1 right limb against right wall to defy gravity!
  function isWallBraced(p = targetPose) {
    const leftGrip = (limbsAlive.armL && p.hl[0] <= -0.78) || (limbsAlive.legL && p.fl[0] <= -0.78);
    const rightGrip = (limbsAlive.armR && p.hr[0] >= 0.78) || (limbsAlive.legR && p.fr[0] >= 0.78);
    return leftGrip && rightGrip;
  }

  let lastPoseId = 'stand';
  let tapsSinceValid = 0;
  let diceSpin = 0;
  let pointerStart = null;
  let runCount = 0;
  let hasDraggedOnce = false;
  let grabbedCenter = false;
  const waveSeenDecoys = new Set();

  // True escalating random-pose difficulty across all 20 stages!
  // Early stages: small pool + high hit rate (1–3 taps). Late stages: full 24-pose chaos roulette (5–11 frantic taps)!
  function getRollProfile(idx) {
    if (idx <= 2)  return { decoyCount: 4,  validChance: 0.44, pityMax: 2 };
    if (idx <= 5)  return { decoyCount: 7,  validChance: 0.30, pityMax: 3 };
    if (idx <= 9)  return { decoyCount: 11, validChance: 0.21, pityMax: 5 };
    if (idx <= 13) return { decoyCount: 15, validChance: 0.14, pityMax: 7 };
    if (idx <= 16) return { decoyCount: 19, validChance: 0.10, pityMax: 8 };
    return { decoyCount: 22, validChance: 0.075, pityMax: 10 };
  }

  function buildWave(idx) {
    if (idx < WAVES.length) return WAVES[idx];
    const pick = WAVES[10 + ((idx * 3 + 1) % 10)];
    return {
      tier: 4,
      dur: Math.max(2.75, 3.25 - (idx - WAVES.length) * 0.05),
      validPoses: pick.validPoses,
      lines: pick.lines,
      zones: pick.zones,
      demoPose: pick.demoPose,
    };
  }

  function startWave(idx) {
    waveIdx = idx;
    activeWave = buildWave(idx);
    phase = 'pose';
    phaseT = 0;
    waveZ = 0.04;
    waveDur = isFeed ? 1.95 : activeWave.dur;
    waveTimer = waveDur;
    sweepChecked = false;
    tapsSinceValid = 0;
    waveSeenDecoys.clear();
    if (!isFeed) audio.play('laser_charge', 0.56, 0.94 + Math.min(0.32, idx * 0.016));
  }

  function startRun(isEndless = false) {
    if (runCount > 0 && !isFeed) {
      skinIdx = runCount % ABSTRACT_SKINS.length;
    }
    runCount++;
    endlessMode = isEndless;
    limbsAlive.armL = true; limbsAlive.armR = true;
    limbsAlive.legL = true; limbsAlive.legR = true;
    clonePoseTo(STAND_POSE, pose);
    clonePoseTo(STAND_POSE, targetPose);
    lastPoseId = 'stand';
    tapsSinceValid = 0;
    diceSpin = 0;
    pointerStart = null;
    activeDragHandle = null;
    grabbedCenter = false;
    detachedLimbs.length = 0;
    sparks.length = 0;
    callouts.length = 0;
    score = 0;
    streak = 0;
    closestGrazeMm = 999;
    bestWaveGrazeMm = 999;
    cleanWaves = 0;
    hitStop = 0;
    slowMoTimer = 0;
    flashAlpha = 0;
    alertFlash = 0;
    grazeFlash = 0;
    wasWallBraced = false;
    speechBubble = { text: '', timer: 0 };
    startWave(0);
    if (!isFeed) syncBgm(true);
  }

  function applyPoseById(poseId, keepCurrentX = true) {
    if (phase !== 'pose') return;
    const mappedId = poseId === 'tuck' ? 'crouch' : poseId;
    const found = RANDOM_POSES.find((p) => p.id === mappedId);
    if (!found) return;
    lastPoseId = found.id;
    const base = found.pose;
    const shiftX = (!found.anchorCenter && keepCurrentX) ? clamp(targetPose.hipX, -0.62, 0.62) : 0;
    targetPose.hipX = clamp(base.hipX + shiftX, -0.68, 0.68);
    targetPose.hipY = base.hipY;
    targetPose.tilt = base.tilt;
    const actShift = targetPose.hipX - base.hipX;
    targetPose.hl = [clamp(base.hl[0] + actShift, -0.94, 0.94), base.hl[1]];
    targetPose.hr = [clamp(base.hr[0] + actShift, -0.94, 0.94), base.hr[1]];
    targetPose.fl = [clamp(base.fl[0] + actShift, -0.94, 0.94), base.fl[1]];
    targetPose.fr = [clamp(base.fr[0] + actShift, -0.94, 0.94), base.fr[1]];
    diceSpin = 1.0;

    if (!isFeed) {
      if (found.id === 'wall') audio.play('wall_grip', 0.85, 1.0);
      else audio.play('base:click', 0.62, 0.94 + Math.random() * 0.42);
    }
  }

  function rollRandomPose() {
    if (phase !== 'pose') return null;
    const valid = activeWave.validPoses || ['crouch'];
    const prof = getRollProfile(waveIdx);
    const validPool = RANDOM_POSES.filter((p) => valid.includes(p.id) && p.id !== lastPoseId);
    const allDecoys = RANDOM_POSES.filter((p) => !valid.includes(p.id));
    const stageDecoys = allDecoys.slice(0, Math.min(allDecoys.length, prof.decoyCount));

    let picked = null;
    const alreadyOnValid = valid.includes(lastPoseId);

    // If player already landed a winning pose and reflexively taps again -> rolls OFF into a decoy (classic panic overshoot!)
    const hitValid = !alreadyOnValid && validPool.length > 0 && (
      tapsSinceValid >= prof.pityMax || Math.random() < prof.validChance
    );

    if (hitValid) {
      picked = validPool[Math.floor(Math.random() * validPool.length)];
      tapsSinceValid = 0;
    } else {
      // Fresh non-repeating comedy decoy from this stage's escalating decoy deck!
      let decoyPool = stageDecoys.filter((p) => p.id !== lastPoseId && !waveSeenDecoys.has(p.id));
      if (decoyPool.length === 0) {
        waveSeenDecoys.clear();
        decoyPool = stageDecoys.filter((p) => p.id !== lastPoseId);
      }
      if (decoyPool.length === 0) decoyPool = allDecoys;
      picked = decoyPool[Math.floor(Math.random() * decoyPool.length)] || RANDOM_POSES[0];
      waveSeenDecoys.add(picked.id);
      tapsSinceValid++;
    }

    applyPoseById(picked.id, true);
    return picked.id;
  }

  function applyQuickPose(presetId) {
    applyPoseById(presetId, true);
  }

  function triggerInstantSweep() {
    if (phase !== 'pose') return;
    phase = 'sweep';
    phaseT = 0;
    if (!isFeed) audio.play('laser_sweep', 0.82, 1.0);
  }

  // Corridor coordinate projection helpers
  function getCorridorBox(w, h, safe) {
    const left = w * 0.10;
    const right = w * 0.90;
    const top = safe.top + 86;
    const bot = safe.bottom - 122;
    return {
      left, right, top, bot,
      cw: right - left,
      ch: bot - top,
      cx: w * 0.5,
      farLeft: w * 0.375,
      farRight: w * 0.625,
      farTop: h * 0.415,
      farBot: h * 0.570,
    };
  }

  function normToScreen(nx, ny, box, z = 1.0) {
    const p = Math.pow(clamp(z, 0, 1.25), 1.48);
    const l = lerp(box.farLeft, box.left, p);
    const r = lerp(box.farRight, box.right, p);
    const tp = lerp(box.farTop, box.top, p);
    const bt = lerp(box.farBot, box.bot, p);
    return {
      x: lerp(l, r, (nx + 1) * 0.5),
      y: lerp(tp, bt, ny),
    };
  }

  function screenToNorm(sx, sy, box) {
    return {
      nx: clamp(((sx - box.left) / Math.max(1, box.cw)) * 2 - 1, -0.95, 0.95),
      ny: clamp((sy - box.top) / Math.max(1, box.ch), 0.05, 0.98),
    };
  }

  // Solve Full Abstract Ragdoll Skeleton in Screen Pixels (`box` at z=1.0)
  function computeSkeleton(box) {
    const scale = Math.min(box.cw, box.ch) / 340;
    const torsoL = 62 * scale;
    const headR = 16.5 * scale;
    const armL1 = 38 * scale, armL2 = 36 * scale;
    const legL1 = 48 * scale, legL2 = 46 * scale;

    const hip = normToScreen(pose.hipX, pose.hipY, box, 1.0);
    const shX = hip.x + Math.sin(pose.tilt) * torsoL;
    const shY = hip.y - Math.cos(pose.tilt) * torsoL;
    const headX = shX + Math.sin(pose.tilt) * (headR + 8 * scale);
    const headY = shY - Math.cos(pose.tilt) * (headR + 8 * scale);

    const perpX = Math.cos(pose.tilt) * (15 * scale);
    const perpY = Math.sin(pose.tilt) * (15 * scale);
    const shL = { x: shX - perpX, y: shY - perpY };
    const shR = { x: shX + perpX, y: shY + perpY };
    const hipL = { x: hip.x - perpX * 0.65, y: hip.y - perpY * 0.65 };
    const hipR = { x: hip.x + perpX * 0.65, y: hip.y + perpY * 0.65 };

    const hlT = normToScreen(pose.hl[0], pose.hl[1], box, 1.0);
    const hrT = normToScreen(pose.hr[0], pose.hr[1], box, 1.0);
    const flT = normToScreen(pose.fl[0], pose.fl[1], box, 1.0);
    const frT = normToScreen(pose.fr[0], pose.fr[1], box, 1.0);

    const isProne = Math.abs(pose.tilt) > 1.05;
    const armL = solveIK2(shL.x, shL.y, hlT.x, hlT.y, armL1, armL2, isProne ? -1 : 1);
    const armR = solveIK2(shR.x, shR.y, hrT.x, hrT.y, armL1, armL2, isProne ? -1 : -1);
    const legL = solveIK2(hipL.x, hipL.y, flT.x, flT.y, legL1, legL2, isProne ? -1 : 1);
    const legR = solveIK2(hipR.x, hipR.y, frT.x, frT.y, legL1, legL2, isProne ? -1 : -1);

    return {
      scale, headR, hip,
      sh: { x: shX, y: shY },
      head: { x: headX, y: headY },
      shL, shR, hipL, hipR,
      armL, armR, legL, legR,
    };
  }

  // Evaluate Exact Collision Against BOTH Laser Beams (`lines`) AND Sealed Crimson Danger Curtains (`zones`)!
  function evaluateLaserHits(skel, box) {
    const hits = { core: false, armL: false, armR: false, legL: false, legR: false };
    const hitPts = [];
    let minClearPx = 999;
    const beamR = 4.5;

    // 1. Check Laser Beams (`lines`)
    for (const seg of activeWave.lines) {
      const p0 = normToScreen(seg[0][0], seg[0][1], box, 1.0);
      const p1 = normToScreen(seg[1][0], seg[1][1], box, 1.0);

      const dHead = pointSegDist(skel.head.x, skel.head.y, p0.x, p0.y, p1.x, p1.y) - (skel.headR * 0.80 + beamR);
      minClearPx = Math.min(minClearPx, dHead);
      if (dHead <= 0) { hits.core = true; hitPts.push({ x: skel.head.x, y: skel.head.y }); }

      const dTorso = segSegDist(skel.hip.x, skel.hip.y, skel.sh.x, skel.sh.y, p0.x, p0.y, p1.x, p1.y) - (9.5 * skel.scale + beamR);
      minClearPx = Math.min(minClearPx, dTorso);
      if (dTorso <= 0) { hits.core = true; hitPts.push({ x: (skel.hip.x + skel.sh.x) * 0.5, y: (skel.hip.y + skel.sh.y) * 0.5 }); }

      const checkLimb = (key, root, ik, rad) => {
        if (!limbsAlive[key]) return;
        const d1 = segSegDist(root.x, root.y, ik.jx, ik.jy, p0.x, p0.y, p1.x, p1.y) - (rad + beamR);
        const d2 = segSegDist(ik.jx, ik.jy, ik.ex, ik.ey, p0.x, p0.y, p1.x, p1.y) - (rad + beamR);
        const dm = Math.min(d1, d2);
        minClearPx = Math.min(minClearPx, dm);
        if (dm <= 0) {
          hits[key] = true;
          hitPts.push({ x: (ik.jx + ik.ex) * 0.5, y: (ik.jy + ik.ey) * 0.5 });
        }
      };
      checkLimb('armL', skel.shL, skel.armL, 6.2 * skel.scale);
      checkLimb('armR', skel.shR, skel.armR, 6.2 * skel.scale);
      checkLimb('legL', skel.hipL, skel.legL, 7.0 * skel.scale);
      checkLimb('legR', skel.hipR, skel.legR, 7.0 * skel.scale);
    }

    // 2. Check Sealed Crimson Laser Danger Zones (`zones`) — ZERO EDGE CHEESE POSSIBLE!
    const zones = activeWave.zones || [];
    const midTorso = { x: (skel.hip.x + skel.sh.x) * 0.5, y: (skel.hip.y + skel.sh.y) * 0.5 };
    for (const zPoly of zones) {
      const poly = zPoly.map(([nx, ny]) => normToScreen(nx, ny, box, 1.0));
      if (
        pointInPoly(skel.head.x, skel.head.y, poly) ||
        pointInPoly(skel.sh.x, skel.sh.y, poly) ||
        pointInPoly(midTorso.x, midTorso.y, poly) ||
        pointInPoly(skel.hip.x, skel.hip.y, poly)
      ) {
        hits.core = true;
        hitPts.push({ x: midTorso.x, y: midTorso.y });
      }
      const checkLimbZone = (key, ik) => {
        if (!limbsAlive[key]) return;
        const mx = (ik.jx + ik.ex) * 0.5, my = (ik.jy + ik.ey) * 0.5;
        if (pointInPoly(ik.ex, ik.ey, poly) || pointInPoly(ik.jx, ik.jy, poly) || pointInPoly(mx, my, poly)) {
          hits[key] = true;
          hitPts.push({ x: ik.ex, y: ik.ey });
        }
      };
      checkLimbZone('armL', skel.armL);
      checkLimbZone('armR', skel.armR);
      checkLimbZone('legL', skel.legL);
      checkLimbZone('legR', skel.legR);
    }

    const anyHit = hits.core || hits.armL || hits.armR || hits.legL || hits.legR;
    return { hits, hitPts, anyHit, clearMm: Math.max(1, Math.round(minClearPx * 1.4)) };
  }

  function spawnSeveredLimb(x0, y0, x1, y1, sideDir, kind = 'arm') {
    const sk = getSkin();
    detachedLimbs.push({
      x: (x0 + x1) * 0.5,
      y: (y0 + y1) * 0.5,
      len: Math.max(24, dist2(x0, y0, x1, y1)),
      ang: Math.atan2(y1 - y0, x1 - x0),
      vx: sideDir * (95 + Math.random() * 110),
      vy: -135 - Math.random() * 80,
      vang: sideDir * (7 + Math.random() * 6),
      life: 3.5,
      kind,
      color: sk.limb,
      tipColor: kind === 'leg' ? sk.shoe : sk.glove,
      outline: sk.outline,
    });
    for (let k = 0; k < 18; k++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 210;
      sparks.push({ x: (x0 + x1) * 0.5, y: (y0 + y1) * 0.5, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 60, r: 2.4 + Math.random() * 2.4, color: k % 2 === 0 ? '#FACC15' : '#FFFFFF', life: 0.55 });
    }
  }

  function resolveLaserSweep(layout) {
    if (!layout || !layout.box) return;
    const skel = computeSkeleton(layout.box);
    const ev = evaluateLaserHits(skel, layout.box);

    if (ev.hits.core) {
      phase = 'dead';
      phaseT = 0;
      hitStop = 0.11;
      flashAlpha = 0.80;
      alertFlash = 1.0;
      syncBgm(false);
      if (!isFeed) audio.play('limb_slice', 0.98, 0.82);
      juice.punch(16, 1, 0.4, 0.04);
      spawnSeveredLimb(skel.hip.x, skel.hip.y, skel.sh.x, skel.sh.y, -1, 'torso');
      spawnSeveredLimb(skel.sh.x, skel.sh.y, skel.head.x, skel.head.y, 1, 'head');
      if (limbsAlive.armL) spawnSeveredLimb(skel.shL.x, skel.shL.y, skel.armL.ex, skel.armL.ey, -1, 'arm');
      if (limbsAlive.armR) spawnSeveredLimb(skel.shR.x, skel.shR.y, skel.armR.ex, skel.armR.ey, 1, 'arm');
      if (limbsAlive.legL) spawnSeveredLimb(skel.hipL.x, skel.hipL.y, skel.legL.ex, skel.legL.ey, -1, 'leg');
      if (limbsAlive.legR) spawnSeveredLimb(skel.hipR.x, skel.hipR.y, skel.legR.ex, skel.legR.ey, 1, 'leg');
      return;
    }

    const lostNames = [];
    if (ev.hits.armL && limbsAlive.armL) {
      limbsAlive.armL = false; lostNames.push('左臂');
      spawnSeveredLimb(skel.shL.x, skel.shL.y, skel.armL.ex, skel.armL.ey, -1, 'arm');
    }
    if (ev.hits.armR && limbsAlive.armR) {
      limbsAlive.armR = false; lostNames.push('右臂');
      spawnSeveredLimb(skel.shR.x, skel.shR.y, skel.armR.ex, skel.armR.ey, 1, 'arm');
    }
    if (ev.hits.legL && limbsAlive.legL) {
      limbsAlive.legL = false; lostNames.push('左腿');
      spawnSeveredLimb(skel.hipL.x, skel.hipL.y, skel.legL.ex, skel.legL.ey, -1, 'leg');
    }
    if (ev.hits.legR && limbsAlive.legR) {
      limbsAlive.legR = false; lostNames.push('右腿');
      spawnSeveredLimb(skel.hipR.x, skel.hipR.y, skel.legR.ex, skel.legR.ey, 1, 'leg');
    }

    if (lostNames.length > 0) {
      streak = 0;
      score += 80;
      hitStop = 0.085;
      flashAlpha = 0.45;
      alertFlash = 0.85;
      if (!isFeed) audio.play('limb_slice', 0.90, 1.05);
      juice.punch(10, 1, 0, 0.02);
      callouts.length = 0;
      callouts.push({
        x: layout.box.cx, y: layout.box.top + 42,
        text: `-${lostNames.length * 15}%`,
        color: '#FCA5A5', life: 0.95, maxLife: 0.95,
      });
    } else {
      // 100% CLEAN DODGE -> SPEED BONUS + MATRIX BULLET-TIME EXTREME GRAZE!!
      cleanWaves++;
      streak++;
      bestWaveGrazeMm = ev.clearMm;
      if (ev.clearMm < closestGrazeMm) closestGrazeMm = ev.clearMm;
      const isExtremeGraze = ev.clearMm <= 14;
      const speedBonus = Math.round(Math.max(0, waveTimer) * 70);
      const wavePts = 200 + speedBonus + (isExtremeGraze ? 500 : 0) + Math.min(4, streak - 1) * 50;
      score += wavePts;

      if (isExtremeGraze) {
        slowMoTimer = 0.24;
        grazeFlash = 0.85;
        if (!isFeed) audio.play('bullet_graze', 0.92, 1.0);
        juice.punch(8.5, 0, 1, 0);
      } else {
        if (!isFeed) audio.play('graze_ting', 0.86, 1.0 + Math.min(0.4, cleanWaves * 0.04));
        juice.punch(4.5, 0, 1, 0);
      }

      callouts.length = 0;
      callouts.push({
        x: layout.box.cx, y: layout.box.top + 42,
        text: isExtremeGraze ? `⚡ ${ev.clearMm}mm · +${wavePts}` : `+${wavePts}`,
        color: isExtremeGraze ? '#FEF08A' : '#34D399',
        life: 0.95, maxLife: 0.95,
      });
      for (let k = 0; k < (isExtremeGraze ? 28 : 16); k++) {
        const a = Math.random() * Math.PI * 2;
        const spd = isExtremeGraze ? 210 : 150;
        sparks.push({ x: skel.sh.x, y: skel.sh.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 50, r: isExtremeGraze ? 2.8 : 2.2, color: k % 2 === 0 ? '#FEF08A' : '#38BDF8', life: 0.55 });
      }
    }
  }

  // Ultra-Simple Interaction: Tap anywhere (or 🎲) = Random Hilarious Pose; Press & Drag character center (or anywhere) = Slide Position; Tap ⚡ = Instant Pass!
  function onPointerDown(pt, layout) {
    audio.unlock();
    if (!isFeed && (phase === 'pose' || phase === 'sweep')) syncBgm(true);

    if (phase === 'dead' && phaseT >= 0.45) {
      audio.play('base:click', 0.65, 1.1);
      startRun(endlessMode);
      return true;
    }
    if (phase === 'victory' && phaseT >= 0.85) {
      audio.play('base:click', 0.65, 1.1);
      if (layout && layout.endlessBtn) {
        const b = layout.endlessBtn;
        if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
          startRun(true);
          return true;
        }
      }
      startRun(false);
      return true;
    }

    if (phase !== 'pose' || !layout) return false;

    if (layout.diceBtn) {
      const b = layout.diceBtn;
      if (Math.hypot(pt.x - b.cx, pt.y - b.cy) <= b.r + 8) {
        rollRandomPose();
        return true;
      }
    }
    if (layout.goBtn) {
      const b = layout.goBtn;
      if (Math.hypot(pt.x - b.cx, pt.y - b.cy) <= b.r + 8) {
        triggerInstantSweep();
        return true;
      }
    }

    grabbedCenter = Boolean(
      layout.hipCenter && Math.hypot(pt.x - layout.hipCenter.x, pt.y - layout.hipCenter.y) <= 48,
    );
    pointerStart = { x: pt.x, y: pt.y, moved: false };
    activeDragHandle = 'body';
    dragPrev = { x: pt.x, y: pt.y };
    return true;
  }

  function onPointerMove(pt, layout) {
    if (!activeDragHandle || phase !== 'pose' || !layout || !layout.box) return;
    const thresh = grabbedCenter ? 4 : 8;
    if (pointerStart && !pointerStart.moved && Math.hypot(pt.x - pointerStart.x, pt.y - pointerStart.y) >= thresh) {
      pointerStart.moved = true;
      hasDraggedOnce = true;
    }
    if (pointerStart && !pointerStart.moved) return;

    const box = layout.box;
    const n = screenToNorm(pt.x, pt.y, box);
    const prevN = screenToNorm(dragPrev.x, dragPrev.y, box);
    const dx = n.nx - prevN.nx;
    const dy = n.ny - prevN.ny;
    const braced = isWallBraced(targetPose);

    if (braced) {
      // Wall-braced: hands/feet stay locked onto left & right glass walls while player slides up/down!
      const nextHipY = clamp(targetPose.hipY + dy, 0.24, 0.50);
      const actDy = nextHipY - targetPose.hipY;
      targetPose.hipY = nextHipY;
      targetPose.hl = [targetPose.hl[0], clamp(targetPose.hl[1] + actDy, 0.12, 0.44)];
      targetPose.hr = [targetPose.hr[0], clamp(targetPose.hr[1] + actDy, 0.12, 0.44)];
      targetPose.fl = [targetPose.fl[0], clamp(targetPose.fl[1] + actDy, 0.34, 0.62)];
      targetPose.fr = [targetPose.fr[0], clamp(targetPose.fr[1] + actDy, 0.34, 0.62)];
    } else {
      // Grounded pose: smooth horizontal corridor slide (real gravity prevents floating upward!)
      const nextHipX = clamp(targetPose.hipX + dx, -0.68, 0.68);
      const actDx = nextHipX - targetPose.hipX;
      targetPose.hipX = nextHipX;
      targetPose.hl = [clamp(targetPose.hl[0] + actDx, -0.94, 0.94), targetPose.hl[1]];
      targetPose.hr = [clamp(targetPose.hr[0] + actDx, -0.94, 0.94), targetPose.hr[1]];
      targetPose.fl = [clamp(targetPose.fl[0] + actDx, -0.94, 0.94), targetPose.fl[1]];
      targetPose.fr = [clamp(targetPose.fr[0] + actDx, -0.94, 0.94), targetPose.fr[1]];
    }
    dragPrev = { x: pt.x, y: pt.y };
  }

  function onPointerUp() {
    if (pointerStart && !pointerStart.moved && phase === 'pose') {
      rollRandomPose();
    }
    pointerStart = null;
    activeDragHandle = null;
    dragPrev = null;
    grabbedCenter = false;
  }

  function update(dt, layout) {
    const rawStep = Math.min(dt, 0.05);
    const step = slowMoTimer > 0 ? rawStep * 0.30 : rawStep;
    if (slowMoTimer > 0) slowMoTimer = Math.max(0, slowMoTimer - rawStep);

    t += step;
    juice.update(step);

    if (hitStop > 0) { hitStop -= rawStep; return; }
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - rawStep * 3.2);
    if (alertFlash > 0) alertFlash = Math.max(0, alertFlash - rawStep * 2.5);
    if (grazeFlash > 0) grazeFlash = Math.max(0, grazeFlash - rawStep * 2.6);
    if (diceSpin > 0) diceSpin = Math.max(0, diceSpin - rawStep * 4.5);

    // REAL GRAVITY: If NOT wall-braced, smoothly pull airborne ragdoll down to grounded height!
    const braced = isWallBraced(targetPose);
    if (braced && !wasWallBraced && phase === 'pose' && !isFeed) {
      audio.play('wall_grip', 0.78, 1.05);
    }
    wasWallBraced = braced;

    if (phase === 'pose' && !braced && targetPose.hipY < 0.64) {
      const drop = Math.min(0.64 - targetPose.hipY, step * 1.65);
      targetPose.hipY += drop;
      targetPose.hl[1] = clamp(targetPose.hl[1] + drop, 0.08, 0.98);
      targetPose.hr[1] = clamp(targetPose.hr[1] + drop, 0.08, 0.98);
      targetPose.fl[1] = clamp(targetPose.fl[1] + drop, 0.14, 0.98);
      targetPose.fr[1] = clamp(targetPose.fr[1] + drop, 0.14, 0.98);
    }

    // Snappy springy interpolation toward target pose (responsive even at 6+ taps/sec!)
    const k = Math.min(1, step * 25.0);
    pose.hipX = lerp(pose.hipX, targetPose.hipX, k);
    pose.hipY = lerp(pose.hipY, targetPose.hipY, k);
    pose.tilt = lerp(pose.tilt, targetPose.tilt, k);
    pose.hl[0] = lerp(pose.hl[0], targetPose.hl[0], k); pose.hl[1] = lerp(pose.hl[1], targetPose.hl[1], k);
    pose.hr[0] = lerp(pose.hr[0], targetPose.hr[0], k); pose.hr[1] = lerp(pose.hr[1], targetPose.hr[1], k);
    pose.fl[0] = lerp(pose.fl[0], targetPose.fl[0], k); pose.fl[1] = lerp(pose.fl[1], targetPose.fl[1], k);
    pose.fr[0] = lerp(pose.fr[0], targetPose.fr[0], k); pose.fr[1] = lerp(pose.fr[1], targetPose.fr[1], k);

    // Feed auto-demo: showcases rapid funny random poses snapping into each wave's gap!
    if (isFeed && phase === 'pose') {
      if (phaseT > 0.30 && phaseT < 0.45 && activeWave.demoPose) {
        clonePoseTo(activeWave.demoPose, targetPose);
      }
    }

    if (phase === 'pose') {
      phaseT += step;
      waveTimer -= step;
      const frac = clamp(1 - waveTimer / Math.max(0.1, waveDur), 0, 1);
      waveZ = 0.04 + frac * 0.64;
      if (waveTimer <= 0) {
        phase = 'sweep';
        phaseT = 0;
        if (!isFeed) audio.play('laser_sweep', 0.84, 1.0);
      }
    } else if (phase === 'sweep') {
      phaseT += step;
      const tierInfo = TIER_META[activeWave.tier || 1] || TIER_META[4];
      waveZ += step * tierInfo.sweep;
      if (!sweepChecked && waveZ >= 1.0) {
        sweepChecked = true;
        if (!isFeed) resolveLaserSweep(layout);
        if (phase === 'dead') return;
      }
      if (waveZ >= 1.24) {
        const next = waveIdx + 1;
        if (isFeed) {
          skinIdx = (skinIdx + 1) % ABSTRACT_SKINS.length;
          startWave(next % WAVES.length);
        } else if (!endlessMode && next >= WAVES.length) {
          phase = 'victory';
          phaseT = 0;
          callouts.length = 0;
          clonePoseTo({ hipX: 0, hipY: 0.72, tilt: 0, hl: [-0.46, 0.36], hr: [0.46, 0.36], fl: [-0.22, 0.96], fr: [0.22, 0.96] }, targetPose);
          syncBgm(false);
          audio.play('door_escape', 0.92, 1.0);
          juice.punch(9, 0, 1, 0);
        } else {
          // Every 5 stages milestone (Stages 5, 10, 15): Bio-Serum restores severed limbs!
          if (!endlessMode && (next === 5 || next === 10 || next === 15)) {
            const missing = !limbsAlive.armL || !limbsAlive.armR || !limbsAlive.legL || !limbsAlive.legR;
            limbsAlive.armL = true; limbsAlive.armR = true;
            limbsAlive.legL = true; limbsAlive.legR = true;
            if (missing) {
              callouts.push({
                x: layout && layout.box ? layout.box.cx : 195,
                y: layout && layout.box ? layout.box.top + 66 : 185,
                text: '🧬 100%',
                color: '#6EE7B7', life: 1.3, maxLife: 1.3,
              });
            }
          }
          startWave(next);
        }
      }
    } else {
      phaseT += step;
    }

    const floorY = layout && layout.box ? layout.box.bot : 680;
    for (let i = detachedLimbs.length - 1; i >= 0; i--) {
      const d = detachedLimbs[i];
      d.life -= step;
      if (d.life <= 0 && phase !== 'dead') { detachedLimbs.splice(i, 1); continue; }
      d.vy += 880 * step;
      d.x += d.vx * step; d.y += d.vy * step; d.ang += d.vang * step;
      if (d.y > floorY) { d.y = floorY; d.vy *= -0.34; d.vx *= 0.78; d.vang *= 0.75; }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= step;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      s.x += s.vx * step; s.y += s.vy * step; s.vy += 320 * step;
    }
    for (let i = callouts.length - 1; i >= 0; i--) {
      const c = callouts[i];
      c.life -= step; c.y -= step * 34;
      if (c.life <= 0) callouts.splice(i, 1);
    }
  }

  function drawAbstractRagdoll(ctx, skel, ev, box) {
    const sc = skel.scale;
    const sk = getSkin();
    const isAllSafe = !ev.anyHit;
    const intPct = getIntegrityPct();

    // Determine live comedy expression!
    let mood = 'smug';
    if (ev.anyHit && phase === 'pose') mood = 'panic';
    else if (activeDragHandle && !ev.anyHit && phase === 'pose') mood = 'dizzy';
    else if (intPct < 100 && phase !== 'victory') mood = 'teary';

    // 1. Stretchy Rubber-Hose Cartoon Noodle Limb (`root -> elbow/knee -> hand/foot`)
    const drawNoodleLimb = (rx, ry, jx, jy, ex, ey, thickness, isHit) => {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const drawCurve = () => {
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.quadraticCurveTo(jx, jy, ex, ey);
      };
      if (isHit) {
        ctx.shadowColor = '#EF4444';
        ctx.shadowBlur = 14;
      }
      // Bold cartoon ink outline
      drawCurve();
      ctx.strokeStyle = isHit ? '#DC2626' : sk.outline;
      ctx.lineWidth = thickness + 5.0 * sc;
      ctx.stroke();

      // Rubber-hose inner fill
      ctx.shadowBlur = 0;
      drawCurve();
      ctx.strokeStyle = isHit ? '#FCA5A5' : sk.limb;
      ctx.lineWidth = thickness;
      ctx.stroke();

      // Subtle glossy toon highlight
      drawCurve();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.lineWidth = Math.max(1.4, thickness * 0.24);
      ctx.stroke();
      ctx.restore();
    };

    // Oversized Puffy Cartoon Glove / Hand
    const drawCartoonGlove = (x, y, ang, isHit) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      const r = 9.2 * sc;
      ctx.fillStyle = isHit ? '#FECACA' : sk.glove;
      ctx.strokeStyle = isHit ? '#DC2626' : sk.outline;
      ctx.lineWidth = 2.2;
      // Cuff ring
      roundRectPath(ctx, -r * 0.95, -r * 0.52, r * 0.55, r * 1.04, 3);
      ctx.fill(); ctx.stroke();
      // Puffy glove palm + thumb
      ctx.beginPath();
      ctx.ellipse(r * 0.12, 0, r * 0.88, r * 0.74, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(r * 0.05, -r * 0.68, r * 0.42, r * 0.28, -0.45, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      // Classic cartoon 3-dash knuckle lines
      ctx.strokeStyle = isHit ? '#B91C1C' : sk.outline;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(r * 0.15, -r * 0.24); ctx.lineTo(r * 0.56, -r * 0.28);
      ctx.moveTo(r * 0.18, 0); ctx.lineTo(r * 0.62, 0);
      ctx.moveTo(r * 0.15, r * 0.24); ctx.lineTo(r * 0.56, r * 0.28);
      ctx.stroke();
      ctx.restore();
    };

    // Oversized Goofy Yellow Sneaker / Cartoon Slipper
    const drawCartoonShoe = (x, y, dir, isHit) => {
      ctx.save();
      ctx.translate(x, y);
      const sw = 15.5 * sc, sh = 9.0 * sc;
      ctx.scale(dir, 1);
      ctx.fillStyle = isHit ? '#FCA5A5' : sk.shoe;
      ctx.strokeStyle = isHit ? '#DC2626' : sk.outline;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.ellipse(sw * 0.22, 0, sw * 0.72, sh * 0.62, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      // White rubber toe-cap + sole highlight
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(sw * 0.68, sh * 0.04, sw * 0.26, sh * 0.40, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      // Cute red sneaker stripe
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-sw * 0.35, sh * 0.36); ctx.lineTo(sw * 0.80, sh * 0.36);
      ctx.stroke();
      ctx.restore();
    };

    // Hilarious Cartoon Cross-Bandage Stump for Severed Limbs (`➕`)!
    const drawBandageStump = (x, y) => {
      ctx.save();
      ctx.translate(x, y);
      const r = 8.2 * sc;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-r * 0.52, -r * 0.18, r * 1.04, r * 0.36);
      ctx.fillRect(-r * 0.18, -r * 0.52, r * 0.36, r * 1.04);
      ctx.restore();
    };

    // Soft cartoon ground shadow anchored realistically on the glossy white lab floor
    const floorShadowY = box ? Math.max(box.bot - 6, skel.legL.ey, skel.legR.ey) : Math.max(skel.hip.y + 8, skel.legL.ey, skel.legR.ey);
    const elevFrac = box ? clamp((floorShadowY - skel.hip.y) / Math.max(120, box.ch * 0.85), 0, 1) : 0;
    const shadowAlpha = lerp(0.22, 0.08, elevFrac);
    const shadowRx = lerp(38, 26, elevFrac) * sc;
    ctx.fillStyle = `rgba(15, 23, 42, ${shadowAlpha.toFixed(3)})`;
    ctx.beginPath(); ctx.ellipse(skel.hip.x, floorShadowY + 5, shadowRx, 7.5 * sc, 0, 0, Math.PI * 2); ctx.fill();

    // 1. Stretchy Rubber-Hose Legs + Goofy Oversized Sneakers (or Bandage Stumps!)
    if (limbsAlive.legL) {
      drawNoodleLimb(skel.hipL.x, skel.hipL.y, skel.legL.jx, skel.legL.jy, skel.legL.ex, skel.legL.ey, 8.2 * sc, ev.hits.legL);
      drawCartoonShoe(skel.legL.ex, skel.legL.ey, -1, ev.hits.legL);
    } else {
      drawBandageStump(skel.hipL.x, skel.hipL.y);
    }
    if (limbsAlive.legR) {
      drawNoodleLimb(skel.hipR.x, skel.hipR.y, skel.legR.jx, skel.legR.jy, skel.legR.ex, skel.legR.ey, 8.2 * sc, ev.hits.legR);
      drawCartoonShoe(skel.legR.ex, skel.legR.ey, 1, ev.hits.legR);
    } else {
      drawBandageStump(skel.hipR.x, skel.hipR.y);
    }

    // 2. Chubby Cartoon Bean Torso + Iconic Red Polka-Dot Boxer Shorts (`红裤衩`)!!
    ctx.save();
    const midTx = (skel.hip.x + skel.sh.x) * 0.5;
    const midTy = (skel.hip.y + skel.sh.y) * 0.5;
    const torsoH = Math.max(24, dist2(skel.hip.x, skel.hip.y, skel.sh.x, skel.sh.y));
    ctx.translate(midTx, midTy);
    ctx.rotate(pose.tilt);
    const bodyRx = (sk.id === 'alien' ? 14.5 : 19.5) * sc;
    const bodyRy = torsoH * 0.58;

    // Upper chubby bean body
    ctx.fillStyle = ev.hits.core ? '#FCA5A5' : sk.body;
    ctx.strokeStyle = ev.hits.core ? '#DC2626' : sk.outline;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, bodyRx, bodyRy, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Cute tummy patch + comical little belly button
    if (!ev.hits.core) {
      ctx.fillStyle = sk.belly;
      ctx.beginPath();
      ctx.ellipse(0, -bodyRy * 0.14, bodyRx * 0.58, bodyRy * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = sk.outline;
      ctx.globalAlpha = 0.42;
      ctx.beginPath(); ctx.arc(0, bodyRy * 0.04, 1.8 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Iconic Bright Boxer Shorts (`红裤衩`) wrapping lower waist!
    const sw = bodyRx * 1.06;
    const sy = bodyRy * 0.14;
    const sh = bodyRy * 0.90;
    ctx.fillStyle = ev.hits.core ? '#EF4444' : sk.shorts;
    ctx.strokeStyle = ev.hits.core ? '#991B1B' : sk.outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-sw * 0.94, sy);
    ctx.lineTo(sw * 0.94, sy);
    ctx.lineTo(sw * 1.08, sy + sh * 0.92);
    ctx.lineTo(sw * 0.12, sy + sh * 0.92);
    ctx.lineTo(0, sy + sh * 0.58);
    ctx.lineTo(-sw * 0.12, sy + sh * 0.92);
    ctx.lineTo(-sw * 1.08, sy + sh * 0.92);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Elastic waistband + adorable white polka dots!
    ctx.fillStyle = sk.shortsTrim;
    ctx.fillRect(-sw * 0.92, sy + 1, sw * 1.84, 5.2 * sc);
    ctx.strokeStyle = sk.outline; ctx.lineWidth = 1.4;
    ctx.strokeRect(-sw * 0.92, sy + 1, sw * 1.84, 5.2 * sc);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath(); ctx.arc(-sw * 0.52, sy + sh * 0.54, 2.6 * sc, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sw * 0.52, sy + sh * 0.52, 2.6 * sc, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, sy + sh * 0.34, 2.2 * sc, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 3. Stretchy Rubber-Hose Arms + Oversized Puffy Cartoon Gloves (or Bandage Stumps!)
    if (limbsAlive.armL) {
      drawNoodleLimb(skel.shL.x, skel.shL.y, skel.armL.jx, skel.armL.jy, skel.armL.ex, skel.armL.ey, 7.0 * sc, ev.hits.armL);
      const angL = Math.atan2(skel.armL.ey - skel.armL.jy, skel.armL.ex - skel.armL.jx);
      drawCartoonGlove(skel.armL.ex, skel.armL.ey, angL, ev.hits.armL);
    } else {
      drawBandageStump(skel.shL.x, skel.shL.y);
    }
    if (limbsAlive.armR) {
      drawNoodleLimb(skel.shR.x, skel.shR.y, skel.armR.jx, skel.armR.jy, skel.armR.ex, skel.armR.ey, 7.0 * sc, ev.hits.armR);
      const angR = Math.atan2(skel.armR.ey - skel.armR.jy, skel.armR.ex - skel.armR.jx);
      drawCartoonGlove(skel.armR.ex, skel.armR.ey, angR, ev.hits.armR);
    } else {
      drawBandageStump(skel.shR.x, skel.shR.y);
    }

    // 4. GIANT EXPRESSIVE ABSTRACT MEME HEAD (`🐼 / 🐸 / 🐔 / 👽`) WITH LIVE REACTIVE FACES!!
    ctx.save();
    const panicJx = mood === 'panic' ? Math.sin(t * 62) * 1.9 : 0;
    const panicJy = mood === 'panic' ? Math.cos(t * 51) * 1.4 : 0;
    // Slight upward offset along spine so big meme head sits proudly above shoulders
    const headPush = 5.5 * sc;
    ctx.translate(skel.head.x + Math.sin(pose.tilt) * headPush + panicJx, skel.head.y - Math.cos(pose.tilt) * headPush + panicJy);
    ctx.rotate(pose.tilt);

    const hr = skel.headR * 1.46;
    const inkCol = ev.hits.core ? '#DC2626' : sk.outline;

    // -- Skin-specific head silhouettes & ears/combs/antennae --
    if (sk.id === 'panda') {
      // Classic round black Panda-Meme ears
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.arc(-hr * 0.80, -hr * 0.72, hr * 0.36, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(hr * 0.80, -hr * 0.72, hr * 0.36, 0, Math.PI * 2); ctx.fill();
      // Chalk-white Biaoqingbao round-oval meme head
      ctx.fillStyle = ev.hits.core ? '#FEE2E2' : '#FFFFFF';
      ctx.strokeStyle = inkCol; ctx.lineWidth = 3.0;
      ctx.beginPath(); ctx.ellipse(0, 0, hr * 1.12, hr * 0.98, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Iconic Panda-Meme sketchy gray cheek contour shading
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, hr * 0.08, hr * 0.88, 0.25, Math.PI - 0.25); ctx.stroke();
    } else if (sk.id === 'frog') {
      // Wide squishy lime-green frog head
      ctx.fillStyle = ev.hits.core ? '#FCA5A5' : '#84CC16';
      ctx.strokeStyle = inkCol; ctx.lineWidth = 3.0;
      ctx.beginPath(); ctx.ellipse(0, hr * 0.10, hr * 1.18, hr * 0.82, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Bulging top-mounted frog eye mounds!
      ctx.beginPath(); ctx.arc(-hr * 0.54, -hr * 0.62, hr * 0.44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(hr * 0.54, -hr * 0.62, hr * 0.44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (sk.id === 'chicken') {
      // Floppy red 3-lobe rubber-chicken comb on top!
      ctx.fillStyle = '#EF4444'; ctx.strokeStyle = inkCol; ctx.lineWidth = 2.4;
      const sway = Math.sin(t * 9) * 2.2;
      ctx.beginPath();
      ctx.ellipse(-hr * 0.28 + sway * 0.4, -hr * 1.18, hr * 0.24, hr * 0.34, -0.35, 0, Math.PI * 2);
      ctx.ellipse(sway * 0.7, -hr * 1.26, hr * 0.26, hr * 0.38, 0, 0, Math.PI * 2);
      ctx.ellipse(hr * 0.28 + sway * 0.4, -hr * 1.14, hr * 0.22, hr * 0.30, 0.35, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      // Tall yellow rubber-chicken head
      ctx.fillStyle = ev.hits.core ? '#FCA5A5' : '#FACC15';
      ctx.strokeStyle = inkCol; ctx.lineWidth = 3.0;
      ctx.beginPath(); ctx.ellipse(0, 0, hr * 0.90, hr * 1.10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      // Alien bouncy antennae
      const antSway = Math.sin(t * 8.5) * 4.5;
      ctx.strokeStyle = inkCol; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-hr * 0.42, -hr * 0.85); ctx.quadraticCurveTo(-hr * 0.68, -hr * 1.28, -hr * 0.58 + antSway, -hr * 1.45);
      ctx.moveTo(hr * 0.42, -hr * 0.85); ctx.quadraticCurveTo(hr * 0.68, -hr * 1.28, hr * 0.58 + antSway, -hr * 1.45);
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath(); ctx.arc(-hr * 0.58 + antSway, -hr * 1.45, hr * 0.16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(hr * 0.58 + antSway, -hr * 1.45, hr * 0.16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Inverted-pear big-cranium Alien head
      ctx.fillStyle = ev.hits.core ? '#FCA5A5' : '#4ADE80';
      ctx.strokeStyle = inkCol; ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(0, hr * 1.05);
      ctx.bezierCurveTo(hr * 0.95, hr * 0.72, hr * 1.18, -hr * 0.62, 0, -hr * 1.02);
      ctx.bezierCurveTo(-hr * 1.18, -hr * 0.62, -hr * 0.95, hr * 0.72, 0, hr * 1.05);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    // -- Live Reactive Facial Features (Eyes + Mouth + Sweat / Tears / Shades!) --
    const eyeY = sk.id === 'frog' ? -hr * 0.62 : -hr * 0.16;
    const eyeDx = sk.id === 'frog' ? hr * 0.54 : hr * 0.42;

    if (mood === 'panic') {
      // 😱 BULGING UNEQUAL GOOGLY PANIC EYES + SCREAMING MOUTH + FLYING SWEAT DROPS!!
      const rL = hr * 0.34, rR = hr * 0.25;
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#111827'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(-eyeDx, eyeY, rL, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(eyeDx, eyeY, rR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Trembling tiny terrified pupils
      const pxJ = Math.sin(t * 48) * 1.8, pyJ = Math.cos(t * 41) * 1.6;
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.arc(-eyeDx + pxJ, eyeY + pyJ, rL * 0.24, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(eyeDx - pxJ, eyeY + pyJ, rR * 0.28, 0, Math.PI * 2); ctx.fill();

      // Panicked angled eyebrows
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-eyeDx - rL * 0.7, eyeY - rL * 0.9); ctx.lineTo(-eyeDx + rL * 0.5, eyeY - rL * 1.35);
      ctx.moveTo(eyeDx + rR * 0.8, eyeY - rR * 0.9); ctx.lineTo(eyeDx - rR * 0.5, eyeY - rR * 1.45);
      ctx.stroke();

      // Giant Screaming O-Mouth / Screaming Chicken Beak!
      if (sk.id === 'chicken') {
        ctx.fillStyle = '#F97316'; ctx.strokeStyle = '#451A03'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(0, hr * 0.42, hr * 0.48, hr * 0.44, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#7F1D1D';
        ctx.beginPath(); ctx.ellipse(0, hr * 0.44, hr * 0.34, hr * 0.30, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#7F1D1D'; ctx.strokeStyle = '#111827'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(0, hr * 0.44, hr * 0.42, hr * 0.36, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Top tooth bar + pink tongue
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-hr * 0.26, hr * 0.14, hr * 0.52, hr * 0.12);
        ctx.fillStyle = '#FB7185';
        ctx.beginPath(); ctx.ellipse(0, hr * 0.62, hr * 0.24, hr * 0.14, 0, 0, Math.PI * 2); ctx.fill();
      }

      // Animated Flying Cyan Sweat Drops (`💦`) shooting off temples!
      const dropPhase = (t * 2.8) % 1;
      for (const side of [-1, 1]) {
        const dxS = side * (hr * 1.15 + dropPhase * 12);
        const dyS = -hr * 0.45 - Math.sin(dropPhase * Math.PI) * 10 + dropPhase * 8;
        ctx.save();
        ctx.globalAlpha = 1 - dropPhase * 0.7;
        ctx.fillStyle = '#38BDF8'; ctx.strokeStyle = '#0284C7'; ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(dxS, dyS - 6);
        ctx.quadraticCurveTo(dxS + 5, dyS + 2, dxS, dyS + 5);
        ctx.quadraticCurveTo(dxS - 5, dyS + 2, dxS, dyS - 6);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    } else if (mood === 'dizzy') {
      // 😵‍💫 SPIRAL DIZZY PUPPET EYES + WAVY MOUTH!
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 2.2;
      for (const sgn of [-1, 1]) {
        const cxE = sgn * eyeDx;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(cxE, eyeY, hr * 0.28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 4; a += 0.35) {
          const rSp = (a / (Math.PI * 4)) * hr * 0.22;
          const sx = cxE + Math.cos(a + t * 8 * sgn) * rSp;
          const sy = eyeY + Math.sin(a + t * 8 * sgn) * rSp;
          if (a === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      // Wavy goofy mouth
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-hr * 0.34, hr * 0.42);
      ctx.quadraticCurveTo(-hr * 0.17, hr * 0.28, 0, hr * 0.42);
      ctx.quadraticCurveTo(hr * 0.17, hr * 0.56, hr * 0.34, hr * 0.42);
      ctx.stroke();
    } else if (mood === 'teary') {
      // 😭 "I'M FINE" TEARY WATERFALL MEME EYES + BRAVE GOOFY SMILE!
      for (const sgn of [-1, 1]) {
        const cxE = sgn * eyeDx;
        // Twin blue waterfall tear streams
        ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
        ctx.fillRect(cxE - hr * 0.12, eyeY + hr * 0.12, hr * 0.24, hr * 0.65);
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#111827'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(cxE, eyeY, hr * 0.26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#111827';
        ctx.beginPath(); ctx.arc(cxE, eyeY + 1, hr * 0.13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(cxE - 2.5, eyeY - 2, hr * 0.06, 0, Math.PI * 2); ctx.fill();
      }
      // Brave wide smiling mouth!
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, hr * 0.26, hr * 0.34, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else {
      // 😎 SMUG SAFE / VICTORY EXPRESSION: ICONIC PIXELATED "DEAL WITH IT" SUNGLASSES + CHEEKY SMIRK!!
      if (sk.id === 'panda') {
        // Subtle black panda eye circles behind shades
        ctx.fillStyle = 'rgba(17, 24, 39, 0.85)';
        ctx.beginPath(); ctx.ellipse(-eyeDx, eyeY + 2, hr * 0.32, hr * 0.24, -0.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(eyeDx, eyeY + 2, hr * 0.32, hr * 0.24, 0.2, 0, Math.PI * 2); ctx.fill();
      }
      // Rosy proud cheeks
      ctx.fillStyle = 'rgba(251, 113, 133, 0.45)';
      ctx.beginPath(); ctx.ellipse(-hr * 0.68, hr * 0.20, hr * 0.20, hr * 0.12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(hr * 0.68, hr * 0.20, hr * 0.20, hr * 0.12, 0, 0, Math.PI * 2); ctx.fill();

      // Cool Black Pixel Sunglasses!
      const sgW = hr * 0.72, sgH = hr * 0.36;
      ctx.fillStyle = '#090D16'; ctx.strokeStyle = '#1E293B'; ctx.lineWidth = 1.6;
      // Bridge + frames
      ctx.fillRect(-hr * 0.94, eyeY - sgH * 0.56, hr * 1.88, sgH * 0.24);
      roundRectPath(ctx, -eyeDx - sgW * 0.5, eyeY - sgH * 0.52, sgW, sgH, 3); ctx.fill(); ctx.stroke();
      roundRectPath(ctx, eyeDx - sgW * 0.5, eyeY - sgH * 0.52, sgW, sgH, 3); ctx.fill(); ctx.stroke();
      // Crisp white diagonal sunglasses gleam!
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-eyeDx - sgW * 0.24, eyeY - sgH * 0.26, sgW * 0.24, sgH * 0.16);
      ctx.fillRect(-eyeDx - sgW * 0.08, eyeY - sgH * 0.04, sgW * 0.22, sgH * 0.16);
      ctx.fillRect(eyeDx - sgW * 0.24, eyeY - sgH * 0.26, sgW * 0.24, sgH * 0.16);
      ctx.fillRect(eyeDx - sgW * 0.08, eyeY - sgH * 0.04, sgW * 0.22, sgH * 0.16);

      // Cocky Meme Smirk / Proud Beak
      if (sk.id === 'chicken') {
        ctx.fillStyle = '#F97316'; ctx.strokeStyle = '#451A03'; ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(-hr * 0.30, hr * 0.34); ctx.lineTo(hr * 0.34, hr * 0.28); ctx.lineTo(0, hr * 0.62);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else {
        ctx.strokeStyle = '#111827'; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-hr * 0.26, hr * 0.44);
        ctx.quadraticCurveTo(hr * 0.08, hr * 0.60, hr * 0.42, hr * 0.28);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 5. Wall-Grip Suction Cup Cyan Sparks (`⚡吸墙`) when hands/feet are bracing against corridor glass walls!
    const bracedNow = isWallBraced(pose);
    if (bracedNow && phase === 'pose') {
      const contacts = [
        { alive: limbsAlive.armL, nx: pose.hl[0], x: skel.armL.ex, y: skel.armL.ey },
        { alive: limbsAlive.armR, nx: pose.hr[0], x: skel.armR.ex, y: skel.armR.ey },
        { alive: limbsAlive.legL, nx: pose.fl[0], x: skel.legL.ex, y: skel.legL.ey },
        { alive: limbsAlive.legR, nx: pose.fr[0], x: skel.legR.ex, y: skel.legR.ey },
      ];
      const spPulse = 0.65 + Math.sin(t * 18) * 0.35;
      for (const ct of contacts) {
        if (!ct.alive || Math.abs(ct.nx) < 0.78) continue;
        ctx.save();
        ctx.strokeStyle = `rgba(56, 189, 248, ${spPulse.toFixed(3)})`;
        ctx.fillStyle = 'rgba(186, 230, 253, 0.38)';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(ct.x, ct.y, 11 * sc, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Little comic electric lightning rays around suction point
        ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 1.8;
        for (let k = 0; k < 4; k++) {
          const a = t * 5 + k * Math.PI * 0.5;
          ctx.beginPath();
          ctx.moveTo(ct.x + Math.cos(a) * 11 * sc, ct.y + Math.sin(a) * 11 * sc);
          ctx.lineTo(ct.x + Math.cos(a) * 17 * sc, ct.y + Math.sin(a) * 17 * sc);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 6. Crisp Compact Crimson Danger Crosshairs on laser-limb intersections (skip overlapping the center of the meme face!)
    if (phase === 'pose' && ev.hitPts.length > 0) {
      const p = 0.72 + Math.sin(t * 20) * 0.28;
      for (const hp of ev.hitPts) {
        if (dist2(hp.x, hp.y, skel.head.x, skel.head.y) < skel.headR * 1.1) continue;
        ctx.save();
        ctx.translate(hp.x, hp.y);
        ctx.strokeStyle = `rgba(255, 59, 48, ${p.toFixed(3)})`;
        ctx.lineWidth = 2.4;
        const r = 7.5;
        ctx.beginPath();
        ctx.moveTo(-r, -r); ctx.lineTo(r, r);
        ctx.moveTo(r, -r); ctx.lineTo(-r, r);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 7. PURE-VISUAL CENTER DRAG HANDLE (`↔` grounded / `↕` wall-braced) + ANIMATED MOTION ARROWS (ZERO TEXT!)
    if (!isFeed && phase === 'pose') {
      const hx = skel.hip.x;
      const hy = skel.hip.y;
      const isDraggingNow = Boolean(activeDragHandle && (pointerStart?.moved || grabbedCenter));
      const pulse = 0.5 + 0.5 * Math.sin(t * 5.6);
      const slideWave = (t * 1.45) % 1; // 0 -> 1 outward chevron glide!
      const handleR = isDraggingNow ? 19 : 15.5;
      const accent = isDraggingNow ? '#FACC15' : '#38BDF8';

      ctx.save();

      // Active dotted slide rail across corridor while dragging so positioning feels razor-precise!
      if (isDraggingNow) {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        if (bracedNow) {
          ctx.moveTo(hx, box.top + box.h * 0.16);
          ctx.lineTo(hx, box.top + box.h * 0.58);
        } else {
          ctx.moveTo(box.left + 16, hy);
          ctx.lineTo(box.right - 16, hy);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // First-time onboarding subtle breathing halo around character center until player drags once!
      if (!hasDraggedOnce && !isDraggingNow) {
        const haloR = handleR + 5 + slideWave * 16;
        const haloA = (1 - slideWave) * 0.58;
        ctx.strokeStyle = `rgba(56, 189, 248, ${haloA.toFixed(3)})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(hx, hy, haloR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Animated outward directional chevrons (`◀  ▶` or `▲  ▼`) visually teaching press-and-drag!
      const chevOffset = handleR + 7 + Math.sin(t * 6.0) * 4.5 + (hasDraggedOnce ? 0 : 3);
      const chevAlpha = isDraggingNow ? 0.96 : (hasDraggedOnce ? (0.48 + pulse * 0.28) : (0.72 + pulse * 0.28));
      const cs = hasDraggedOnce ? 5.5 : 7.0;
      ctx.strokeStyle = isDraggingNow ? `rgba(250, 204, 21, ${chevAlpha.toFixed(2)})` : `rgba(56, 189, 248, ${chevAlpha.toFixed(2)})`;
      ctx.lineWidth = hasDraggedOnce ? 2.4 : 3.0;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (bracedNow) {
        // Up & Down chevrons when wall-braced!
        ctx.beginPath();
        ctx.moveTo(hx - cs, hy - chevOffset + cs * 0.7); ctx.lineTo(hx, hy - chevOffset); ctx.lineTo(hx + cs, hy - chevOffset + cs * 0.7);
        ctx.moveTo(hx - cs, hy + chevOffset - cs * 0.7); ctx.lineTo(hx, hy + chevOffset); ctx.lineTo(hx + cs, hy + chevOffset - cs * 0.7);
        ctx.stroke();
      } else {
        // Left & Right chevrons when grounded!
        ctx.beginPath();
        ctx.moveTo(hx - chevOffset + cs * 0.7, hy - cs); ctx.lineTo(hx - chevOffset, hy); ctx.lineTo(hx - chevOffset + cs * 0.7, hy + cs);
        ctx.moveTo(hx + chevOffset - cs * 0.7, hy - cs); ctx.lineTo(hx + chevOffset, hy); ctx.lineTo(hx + chevOffset - cs * 0.7, hy + cs);
        ctx.stroke();
      }

      // Frosted dark-glass center waist grip badge
      ctx.shadowColor = isDraggingNow ? 'rgba(250, 204, 21, 0.75)' : 'rgba(56, 189, 248, 0.55)';
      ctx.shadowBlur = isDraggingNow ? 14 : 9;
      ctx.fillStyle = isDraggingNow ? 'rgba(15, 23, 42, 0.88)' : 'rgba(15, 23, 42, 0.72)';
      ctx.beginPath();
      ctx.arc(hx, hy, handleR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = isDraggingNow ? 2.8 : 2.2;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Crisp inner vector `↔` or `↕` double-arrow emblem
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const ar = handleR * 0.48;
      const tip = 3.8;
      ctx.beginPath();
      if (bracedNow) {
        ctx.moveTo(hx, hy - ar); ctx.lineTo(hx, hy + ar);
        ctx.moveTo(hx - tip, hy - ar + tip); ctx.lineTo(hx, hy - ar); ctx.lineTo(hx + tip, hy - ar + tip);
        ctx.moveTo(hx - tip, hy + ar - tip); ctx.lineTo(hx, hy + ar); ctx.lineTo(hx + tip, hy + ar - tip);
      } else {
        ctx.moveTo(hx - ar, hy); ctx.lineTo(hx + ar, hy);
        ctx.moveTo(hx - ar + tip, hy - tip); ctx.lineTo(hx - ar, hy); ctx.lineTo(hx - ar + tip, hy + tip);
        ctx.moveTo(hx + ar - tip, hy - tip); ctx.lineTo(hx + ar, hy); ctx.lineTo(hx + ar - tip, hy + tip);
      }
      ctx.stroke();

      ctx.restore();
    }
  }

  function drawLaserWall(ctx, box, z, isPreview = false) {
    ctx.save();

    // 0. SEALED LETHAL CRIMSON LASER DANGER CURTAINS (`activeWave.zones`) — ZERO EDGE-CHEESE!
    const zones = activeWave.zones || [];
    for (const zPoly of zones) {
      const pts = zPoly.map(([nx, ny]) => normToScreen(nx, ny, box, z));
      if (pts.length < 3) continue;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of pts) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();

      if (isPreview) {
        const pulseA = 0.14 + Math.sin(t * 7.0) * 0.03;
        ctx.fillStyle = `rgba(239, 68, 68, ${pulseA.toFixed(3)})`;
        ctx.fill();
        ctx.clip();
        // Crisp animated diagonal crimson hazard stripes (`///`)
        const step = 18;
        const shift = (t * 22) % step;
        const span = (maxY - minY) + (maxX - minX);
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.34)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let d = -span + shift; d < span; d += step) {
          ctx.moveTo(minX + d, minY - 4);
          ctx.lineTo(minX + d - (maxY - minY), maxY + 4);
        }
        ctx.stroke();
      } else {
        // Approaching 3D lethal crimson energy barrier veil!
        const curtainA = clamp(0.10 + z * 0.18, 0.08, 0.28);
        ctx.fillStyle = `rgba(239, 68, 68, ${curtainA.toFixed(3)})`;
        ctx.fill();
        ctx.clip();
        const step = Math.max(12, 22 * Math.max(0.45, z));
        ctx.strokeStyle = `rgba(255, 90, 90, ${(curtainA * 1.45).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let y = minY; y <= maxY; y += step) {
          ctx.moveTo(minX, y); ctx.lineTo(maxX, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const seg of activeWave.lines) {
      const p0 = normToScreen(seg[0][0], seg[0][1], box, z);
      const p1 = normToScreen(seg[1][0], seg[1][1], box, z);

      if (isPreview) {
        // 1. Subtle 3D Perspective Wall Emitter Rails connecting approaching laser `(waveZ)` forward to slice plane `(z=1.0)`!
        const f0 = normToScreen(seg[0][0], seg[0][1], box, waveZ);
        const f1 = normToScreen(seg[1][0], seg[1][1], box, waveZ);
        ctx.save();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.28)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(f0.x, f0.y); ctx.lineTo(p0.x, p0.y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(f1.x, f1.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();

        // 2. Unmistakable Crimson Danger Slice Ribbon + Crisp Dashed Laser Arrival Line right on the z=1.0 plane!
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.16)';
        ctx.lineWidth = 11;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();

        ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        ctx.setLineDash([]);

        // Bright red emitter lock nodes on left/right chrome rails at z=1.0!
        ctx.fillStyle = '#EF4444';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(p0.x, p0.y, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(p1.x, p1.y, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else {
        // BLAZING HOLLYWOOD RESIDENT EVIL VOLUMETRIC RED LASER BEAM!!
        const intensity = clamp(0.45 + z * 0.75, 0.4, 1.2);
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.42)';
        ctx.shadowColor = '#EF4444';
        ctx.shadowBlur = 22 * intensity;
        ctx.lineWidth = 14 * intensity;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();

        ctx.strokeStyle = '#FF2D20';
        ctx.lineWidth = 5.2 * intensity;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.0 * intensity;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(p0.x, p0.y, 4.5 * intensity, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(p1.x, p1.y, 4.5 * intensity, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const box = getCorridorBox(w, h, safe);
    const skel = computeSkeleton(box);
    const ev = phase === 'victory'
      ? { hits: { core: false, armL: false, armR: false, legL: false, legR: false }, hitPts: [], anyHit: false, clearMm: closestGrazeMm }
      : evaluateLaserHits(skel, box);

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 1. STERILE WHITE-GLASS RESIDENT EVIL BIO-LAB CORRIDOR
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(0, 0, w, h);
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const s = Math.max(w / bgImg.naturalWidth, h / bgImg.naturalHeight);
      const dw = bgImg.naturalWidth * s;
      const dh = bgImg.naturalHeight * s;
      ctx.drawImage(bgImg, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
    }

    // Subtle crimson laser floor & wall glow reflection as the beam approaches!
    if (phase === 'pose' || phase === 'sweep') {
      const glowA = clamp(waveZ * 0.22, 0.03, 0.24);
      const rg = ctx.createRadialGradient(cx, box.bot, 10, cx, box.bot, w * 0.72);
      rg.addColorStop(0, `rgba(239, 68, 68, ${glowA.toFixed(3)})`);
      rg.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
    }

    // Victory blinding daylight pouring through the opened bio-vault door!
    if (phase === 'victory') {
      const openA = clamp(phaseT / 0.85, 0, 1);
      const vg = ctx.createRadialGradient(cx, h * 0.49, 8, cx, h * 0.49, w * 0.75 * openA + 20);
      vg.addColorStop(0, `rgba(255, 255, 255, ${(openA * 0.92).toFixed(3)})`);
      vg.addColorStop(0.5, `rgba(186, 230, 253, ${(openA * 0.45).toFixed(3)})`);
      vg.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. APPROACHING 3D LASER WALL BEHIND CHARACTER (`waveZ < 1.0`) + TARGET PROJECTION!
    if (phase === 'pose' || (phase === 'sweep' && waveZ < 1.0)) {
      drawLaserWall(ctx, box, waveZ, false);
      if (phase === 'pose') drawLaserWall(ctx, box, 1.0, true);
    }

    // 3. TUMBLING DETACHED CARTOON LIMBS (WITH GLOVES / SNEAKERS!) ON CORRIDOR FLOOR!
    for (const d of detachedLimbs) {
      ctx.save();
      ctx.globalAlpha = clamp(d.life, 0, 1);
      ctx.translate(d.x, d.y);
      ctx.rotate(d.ang);
      ctx.lineCap = 'round';
      ctx.strokeStyle = d.outline || '#111827'; ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(-d.len * 0.45, 0); ctx.lineTo(d.len * 0.45, 0); ctx.stroke();
      ctx.strokeStyle = d.color || '#FFFDF7'; ctx.lineWidth = 7.5;
      ctx.stroke();
      ctx.fillStyle = d.tipColor || '#FACC15';
      ctx.strokeStyle = d.outline || '#111827'; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.arc(d.len * 0.48, 0, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // 4. HILARIOUS ABSTRACT RUBBER-HOSE RAGDOLL CHARACTER!!
    if (phase !== 'dead') {
      drawAbstractRagdoll(ctx, skel, ev, box);
    }

    // 5. FOREGROUND LASER SWEEP PASSING IN FRONT OF CHARACTER (`waveZ >= 1.0`)!
    if (phase === 'sweep' && waveZ >= 1.0 && waveZ <= 1.24) {
      drawLaserWall(ctx, box, waveZ, false);
    }

    // Sparks & floating millimeter / sever callouts
    for (const s of sparks) {
      ctx.fillStyle = s.color;
      ctx.globalAlpha = clamp(s.life * 2, 0, 1);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const c of callouts) {
      ctx.save();
      ctx.globalAlpha = clamp(c.life / c.maxLife * 1.4, 0, 1);
      fillFittedText(ctx, c.text, clamp(c.x, 95, w - 95), c.y, w - 36, 16.5, {
        weight: 900, color: c.color, strokeColor: 'rgba(15, 23, 42, 0.90)', strokeWidth: 4,
      });
      ctx.restore();
    }

    juice.draw(ctx);
    ctx.restore();

    // Matrix Bullet-Time Cyan-Gold Extreme Graze Edge Vignette!
    if (grazeFlash > 0) {
      ctx.strokeStyle = `rgba(56, 189, 248, ${(grazeFlash * 0.72).toFixed(3)})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
    }
    if (alertFlash > 0) {
      ctx.strokeStyle = `rgba(239, 68, 68, ${(alertFlash * 0.72).toFixed(3)})`;
      ctx.lineWidth = 12;
      ctx.strokeRect(0, 0, w, h);
    }
    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 6. TOP HUD: ZERO-TEXT MINIMALIST NUMERIC CAPSULE (no unused top-left button!)
    let diceBtn = null;
    let goBtn = null;
    let endlessBtn = null;

    if (!isFeed && (phase === 'pose' || phase === 'sweep')) {
      const capW = 192;
      const capX = cx - capW * 0.5;
      const capH = 34;
      const capY = safe.top + 4;
      roundRectPath(ctx, capX, capY, capW, capH, 17);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.84)'; ctx.fill();
      ctx.strokeStyle = ev.anyHit ? 'rgba(239, 68, 68, 0.90)' : 'rgba(16, 185, 129, 0.90)';
      ctx.lineWidth = 1.8; ctx.stroke();

      const waveNum = endlessMode ? `∞ ${waveIdx + 1}` : `${waveIdx + 1}/${WAVES.length}`;
      const intPct = getIntegrityPct();
      fillFittedText(ctx, `${waveNum}  ·  ❤️ ${intPct}%`, capX + (capW - 34) * 0.5 + 4, capY + 17.5, capW - 44, 13.5, {
        weight: 900, color: '#FFFFFF',
      });

      // Live Safe (✓) / Danger (✕) glowing dot indicator — ZERO text!
      const dotX = capX + capW - 18;
      const dotY = capY + 17;
      ctx.save();
      ctx.fillStyle = ev.anyHit ? '#DC2626' : '#059669';
      ctx.shadowColor = ev.anyHit ? 'rgba(239, 68, 68, 0.7)' : 'rgba(16, 185, 129, 0.7)';
      ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(dotX, dotY, 11, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      fillFittedText(ctx, ev.anyHit ? '✕' : '✓', dotX, dotY + 0.5, 16, 13, {
        weight: 900, color: '#FFFFFF',
      });

      // Slim countdown bar ONLY right beneath capsule (+ numeric ⭐ score when > 0)
      if (phase === 'pose') {
        const tierInfo = TIER_META[activeWave.tier || 1] || TIER_META[4];
        const timerFrac = clamp(waveTimer / Math.max(0.1, waveDur), 0, 1);
        const bw = 166, bx = cx - bw * 0.5, by = capY + 42;
        roundRectPath(ctx, bx, by, bw, 7, 3.5);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.42)'; ctx.fill();
        roundRectPath(ctx, bx, by, Math.max(7, bw * timerFrac), 7, 3.5);
        ctx.fillStyle = timerFrac < 0.3 ? '#EF4444' : tierInfo.color; ctx.fill();

        if (score > 0) {
          fillFittedText(ctx, `⭐ ${score}`, cx, by + 20, 120, 13, {
            weight: 900, color: '#0F172A', strokeColor: 'rgba(255,255,255,0.92)', strokeWidth: 3.4,
          });
        }
      }

      // 7. BOTTOM FLOATING ICON-ONLY CONTROLS: 🎲 (Random Pose) + ⚡ (Instant Sweep) — ZERO TEXT!
      const ctrlCy = safe.bottom - 44;
      diceBtn = { cx: cx - 38, cy: ctrlCy, r: 32 };
      goBtn = { cx: cx + 44, cy: ctrlCy, r: 26 };

      // 🎲 Random Pose Circle Button (spins smoothly on every tap!)
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.42)';
      ctx.shadowBlur = 14;
      const dg = ctx.createRadialGradient(diceBtn.cx - 8, diceBtn.cy - 10, 4, diceBtn.cx, diceBtn.cy, diceBtn.r);
      dg.addColorStop(0, '#334155');
      dg.addColorStop(1, '#0F172A');
      ctx.fillStyle = dg;
      ctx.beginPath(); ctx.arc(diceBtn.cx, diceBtn.cy, diceBtn.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = diceSpin > 0.05 ? '#FACC15' : 'rgba(254, 240, 138, 0.78)';
      ctx.lineWidth = diceSpin > 0.05 ? 3 : 2;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(diceBtn.cx, diceBtn.cy);
      ctx.rotate(diceSpin * Math.PI * 2);
      const dScale = 1 + Math.sin(diceSpin * Math.PI) * 0.18;
      ctx.scale(dScale, dScale);
      fillFittedText(ctx, '🎲', 0, 1.5, 42, 30, { weight: 900, color: '#FFFFFF' });
      ctx.restore();

      // ⚡ Instant Pass Circle Button (glows bright emerald when safe!)
      ctx.save();
      if (!ev.anyHit) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 9);
        ctx.strokeStyle = `rgba(110, 231, 183, ${(0.35 + pulse * 0.5).toFixed(2)})`;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(goBtn.cx, goBtn.cy, goBtn.r + 4 + pulse * 3, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.shadowColor = ev.anyHit ? 'rgba(15, 23, 42, 0.32)' : 'rgba(16, 185, 129, 0.55)';
      ctx.shadowBlur = ev.anyHit ? 8 : 16;
      ctx.fillStyle = ev.anyHit ? 'rgba(51, 65, 85, 0.78)' : '#059669';
      ctx.beginPath(); ctx.arc(goBtn.cx, goBtn.cy, goBtn.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = ev.anyHit ? 'rgba(148, 163, 184, 0.45)' : '#6EE7B7';
      ctx.lineWidth = ev.anyHit ? 1.5 : 2.2;
      ctx.stroke();
      ctx.restore();
      fillFittedText(ctx, '⚡', goBtn.cx, goBtn.cy + 1, 32, 24, { weight: 900, color: '#FFFFFF' });
    }

    // 8. DEFEAT & VICTORY OVERLAYS (ULTRA-MINIMAL ICON + NUMERIC SCORE CARD, ZERO VERBOSE TEXT!)
    const btnCy = opts.btnCy ?? (safe.bottom - 56);
    if (!isFeed && phase === 'dead') {
      const cardW = Math.min(264, w - 48), cardH = 114;
      const cardX = cx - cardW * 0.5, cardY = h * 0.43 - cardH * 0.5;
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 22);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.90)'; ctx.fill();
      ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 2.2; ctx.stroke();

      fillFittedText(ctx, `💀  ${waveIdx + 1} / ${WAVES.length}`, cx, cardY + 38, cardW - 24, 30, { weight: 900, color: '#FCA5A5' });
      fillFittedText(ctx, `⭐ ${score}   ·   ⚡ ${cleanWaves}`, cx, cardY + 80, cardW - 24, 17, { weight: 900, color: '#E2E8F0' });

      if (phaseT >= 0.45) {
        ctx.save();
        ctx.shadowColor = 'rgba(239, 68, 68, 0.55)'; ctx.shadowBlur = 18;
        ctx.fillStyle = '#EF4444';
        ctx.beginPath(); ctx.arc(cx, btnCy, 32, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        drawRefreshIcon(ctx, cx, btnCy, 13, '#FFFFFF', 3.4);
      }
    } else if (!isFeed && phase === 'victory') {
      const intPct = getIntegrityPct();
      const cardW = Math.min(284, w - 40), cardH = 122;
      const cardX = cx - cardW * 0.5, cardY = safe.top + 54;
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 22);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.90)'; ctx.fill();
      ctx.strokeStyle = '#34D399'; ctx.lineWidth = 2.2; ctx.stroke();

      fillFittedText(ctx, `🏆  ${WAVES.length} / ${WAVES.length}`, cx, cardY + 38, cardW - 24, 30, { weight: 900, color: '#FEF08A' });
      fillFittedText(ctx, `${getSkin().icon}  ⭐ ${score}  ·  ❤️ ${intPct}%`, cx, cardY + 76, cardW - 24, 16.5, { weight: 900, color: '#FFFFFF' });
      if (closestGrazeMm < 900) {
        fillFittedText(ctx, `⚡ ${closestGrazeMm}mm`, cx, cardY + 104, cardW - 24, 14, { weight: 900, color: '#6EE7B7' });
      }

      if (phaseT >= 0.85) {
        const r1 = { x: cx - 74, y: btnCy - 28, w: 56, h: 56 };
        const r2 = { x: cx + 18, y: btnCy - 28, w: 56, h: 56 };
        endlessBtn = r2;

        ctx.save();
        ctx.shadowColor = 'rgba(16, 185, 129, 0.45)'; ctx.shadowBlur = 14;
        ctx.fillStyle = '#10B981';
        ctx.beginPath(); ctx.arc(r1.x + 28, btnCy, 28, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke();
        ctx.restore();
        drawRefreshIcon(ctx, r1.x + 28, btnCy, 12, '#FFFFFF', 3.2);

        ctx.save();
        ctx.shadowColor = 'rgba(220, 38, 38, 0.45)'; ctx.shadowBlur = 14;
        ctx.fillStyle = '#DC2626';
        ctx.beginPath(); ctx.arc(r2.x + 28, btnCy, 28, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 2; ctx.stroke();
        ctx.restore();
        fillFittedText(ctx, '∞', r2.x + 28, btnCy + 1, 34, 28, { weight: 900, color: '#FEF08A' });
      }
    }

    return { w, h, box, hipCenter: { x: skel.hip.x, y: skel.hip.y }, diceBtn, goBtn, endlessBtn };
  }

  startRun(false);

  return {
    audio: {
      ...audio,
      toggleMute() {
        const m = audio.toggleMute();
        syncBgm(!m && (phase === 'pose' || phase === 'sweep'));
        return m;
      },
    },
    update,
    draw,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    rollRandomPose,
    applyQuickPose,
    triggerInstantSweep,
    cycleSkin,
    reset() { startRun(false); },
    getState() {
      const tInfo = TIER_META[activeWave.tier || 1] || TIER_META[4];
      return {
        phase, waveIdx, waveCount: WAVES.length,
        tier: activeWave.tier || 1, tierLabel: tInfo.label, dur: activeWave.dur,
        lastPoseId, validPoses: activeWave.validPoses || [],
        rollProfile: getRollProfile(waveIdx),
        totalPoses: RANDOM_POSES.length,
        hasDraggedOnce,
        skinId: getSkin().id, skinName: getSkin().name,
        score, streak, wallBraced: isWallBraced(pose),
        integrity: getIntegrityPct(), cleanWaves, closestGrazeMm,
        pose: { hipX: pose.hipX, hipY: pose.hipY, tilt: pose.tilt, hl: [...pose.hl], hr: [...pose.hr], fl: [...pose.fl], fr: [...pose.fr] },
        limbsAlive: { ...limbsAlive },
      };
    },
    // Deterministic verification hooks for Playwright mobile & anti-cheese testing
    _testSkin(idx) { skinIdx = ((idx | 0) % ABSTRACT_SKINS.length + ABSTRACT_SKINS.length) % ABSTRACT_SKINS.length; },
    _testWave(idx, presetId, zOverride = null, severArm = false) {
      callouts.length = 0;
      startWave(idx);
      if (presetId === 'demo' && activeWave.demoPose) {
        clonePoseTo(activeWave.demoPose, targetPose);
        clonePoseTo(activeWave.demoPose, pose);
      } else if (presetId) {
        applyPoseById(presetId, false);
        clonePoseTo(targetPose, pose);
      } else {
        clonePoseTo(STAND_POSE, targetPose);
        clonePoseTo(STAND_POSE, pose);
      }
      limbsAlive.armL = !severArm;
      limbsAlive.armR = true;
      limbsAlive.legL = true;
      limbsAlive.legR = true;
      if (typeof zOverride === 'number') {
        waveZ = zOverride;
        waveTimer = Math.max(0.2, waveDur * (1 - clamp((zOverride - 0.04) / 0.64, 0, 1)));
      }
    },
    _testPose(posePatch, instant = true) {
      const merged = {
        hipX: posePatch.hipX ?? pose.hipX,
        hipY: posePatch.hipY ?? pose.hipY,
        tilt: posePatch.tilt ?? pose.tilt,
        hl: posePatch.hl ? [...posePatch.hl] : [...pose.hl],
        hr: posePatch.hr ? [...posePatch.hr] : [...pose.hr],
        fl: posePatch.fl ? [...posePatch.fl] : [...pose.fl],
        fr: posePatch.fr ? [...posePatch.fr] : [...pose.fr],
      };
      clonePoseTo(merged, targetPose);
      if (instant) clonePoseTo(merged, pose);
    },
    _testCheckHits(w = 390, h = 844) {
      const box = getCorridorBox(w, h, { left: 10, top: 44, right: w - 10, bottom: h - 12 });
      const skel = computeSkeleton(box);
      const ev = evaluateLaserHits(skel, box);
      return { ...ev, wallBraced: isWallBraced(pose), hipX: pose.hipX, hipY: pose.hipY };
    },
    _testDefeat() {
      callouts.length = 0;
      phase = 'dead'; phaseT = 0.8; score = 1850; cleanWaves = 5;
      syncBgm(false);
    },
    _testVictory(intMode = 'partial') {
      callouts.length = 0;
      limbsAlive.armL = intMode !== 'partial';
      limbsAlive.armR = true;
      limbsAlive.legL = true;
      limbsAlive.legR = intMode !== 'partial';
      const vicPose = { hipX: 0, hipY: 0.72, tilt: 0, hl: [-0.46, 0.36], hr: [0.46, 0.36], fl: [-0.22, 0.96], fr: [0.22, 0.96] };
      clonePoseTo(vicPose, targetPose);
      clonePoseTo(vicPose, pose);
      score = 5850;
      cleanWaves = 18; closestGrazeMm = 4; phase = 'victory'; phaseT = 1.2;
    },
  };
}
