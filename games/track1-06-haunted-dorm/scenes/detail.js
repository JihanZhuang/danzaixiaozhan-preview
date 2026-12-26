import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  createJuice,
  drawBadge,
  drawCachedBg,
  drawPillButton,
  drawResultCard,
  drawSprite,
  fillFittedText,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';
import { ensureHorrorAudio } from '../horror-audio.js';

// Authentic *猛鬼宿舍* 13x13 Exploration Square Dormitory Maze in High-Altitude 30° Oblique 2.5D Perspective!
// Center spawn at (6,6), 12 unknown rooms, 4 unknown outer exit doors, and true Fog-of-War minimap!
const GRID_N = 13;
const CELL = 68;
const PAD = 30;
const BLD_SIZE = GRID_N * CELL; // 884 x 884 large square dormitory building
const WORLD_W = BLD_SIZE + PAD * 2; // 944
const WORLD_H = BLD_SIZE + PAD * 2; // 944
const WALL_THICK = 7.5;
const WALL_HALF = WALL_THICK * 0.5;
const TILT_Y = 0.80;     // High-altitude ~30-35° oblique architectural tilt
const WALL_H = 18;       // Sleek 2.5D extruded vertical brick wall height (never covers tiles behind!)
const WORLD_ZOOM = 0.88; // High camera elevation showing spacious 13x13 corridor overview with Eggy dead-center!
const WORLD_VIEW_H = Math.ceil(WORLD_H * TILT_Y + WALL_H + 28);

const ROOM_DEFS = [
  // Inner Ring around Central Atrium (6, 6) — equidistant 2 steps N / E / W / S!
  { id: '201', c0: 4, r0: 3, c1: 5, r1: 4, door: [5, 4, 'E'], ring: 'inner' },
  { id: '202', c0: 8, r0: 4, c1: 9, r1: 5, door: [8, 5, 'S'], ring: 'inner' },
  { id: '203', c0: 3, r0: 7, c1: 4, r1: 8, door: [4, 7, 'N'], ring: 'inner' },
  { id: '204', c0: 7, r0: 8, c1: 8, r1: 9, door: [7, 8, 'W'], ring: 'inner' },
  // North Outer Wing
  { id: '301', c0: 1, r0: 1, c1: 2, r1: 2, door: [2, 2, 'S'], ring: 'outer' },
  { id: '302', c0: 7, r0: 1, c1: 8, r1: 2, door: [7, 2, 'W'], ring: 'outer' },
  { id: '303', c0: 10, r0: 1, c1: 11, r1: 2, door: [10, 2, 'S'], ring: 'outer' },
  // West & East Mid Wings
  { id: '101', c0: 1, r0: 4, c1: 2, r1: 5, door: [2, 5, 'E'], ring: 'outer' },
  { id: '104', c0: 10, r0: 7, c1: 11, r1: 8, door: [10, 7, 'W'], ring: 'outer' },
  // South Outer Wing
  { id: '102', c0: 1, r0: 10, c1: 2, r1: 11, door: [2, 10, 'N'], ring: 'outer' },
  { id: '103', c0: 4, r0: 10, c1: 5, r1: 11, door: [5, 10, 'E'], ring: 'outer' },
  { id: '105', c0: 10, r0: 10, c1: 11, r1: 11, door: [10, 10, 'N'], ring: 'outer' },
];

// BFS-Verified 169/169 Connected 13x13 Winding Corridor Baffle Walls (All 4 corner exits exactly 12 steps from center!)
const BAFFLE_EDGES = [
  [3, 0, 'E'], [9, 0, 'E'],
  [0, 3, 'S'], [12, 3, 'S'],
  [3, 3, 'S'], [6, 3, 'E'], [9, 3, 'E'],
  [0, 7, 'S'], [12, 6, 'S'],
  [3, 6, 'S'], [9, 6, 'S'],
  [3, 9, 'E'], [6, 9, 'E'], [9, 9, 'S'],
  [3, 12, 'E'], [8, 12, 'E'],
];

// 4 Unknown Outer Corner Emergency Exits (Each run randomly activates 1 TRUE EXIT and barricades the other 3 with wind clues!)
const EXIT_CANDIDATES = [
  { id: 'NW', label: '西北角', c: 0, r: 0 },
  { id: 'NE', label: '东北角', c: 12, r: 0 },
  { id: 'SW', label: '西南角', c: 0, r: 12 },
  { id: 'SE', label: '东南角', c: 12, r: 12 },
];

const PLAYER_R = 9.8;
const HUNTER_R = 13.5;
const PLAYER_BASE_SPEED = 138;    // Thrilling survival pace: noticeably slower than a chasing ghost!
const HUNTER_PATROL_SPEED = 112;  // Brisk menacing corridor patrol across the 4 wings
const HUNTER_CHASE_SPEED = 158;   // Faster than player -> MUST break LOS around corners or sprint into a bed room!
const HUNTER_RETREAT_SPEED = 150;
const VISION_RANGE = 136;
const VISION_HALF_ANGLE = 0.72;
const BEDSIDE_DIST = 64;          // Must physically walk right beside the bed inside the room to sleep!

const HUNTER_ROSTER = [
  ['clown', 'catgirl', 'heather'],
  ['stella', 'clown', 'belinda'],
  ['heather', 'catgirl', 'stella'],
];

const HUNTER_NAMES = {
  clown: '惊魂小丑',
  catgirl: '影爪·梵蒂娅',
  heather: '丧心护士',
  stella: '哑女·斯黛拉',
  belinda: '画中女郎',
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function toSy(wy) {
  return wy * TILT_Y;
}

function hypot2(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function cellCenter(c, r) {
  return { x: PAD + c * CELL + CELL * 0.5, y: PAD + r * CELL + CELL * 0.5 };
}

function worldToCell(x, y) {
  return {
    c: clamp(Math.floor((x - PAD) / CELL), 0, GRID_N - 1),
    r: clamp(Math.floor((y - PAD) / CELL), 0, GRID_N - 1),
  };
}

function dirNeighbor(c, r, d) {
  if (d === 'N') return { c, r: r - 1 };
  if (d === 'S') return { c, r: r + 1 };
  if (d === 'W') return { c: c - 1, r };
  return { c: c + 1, r };
}

function edgeKey(c1, r1, c2, r2) {
  if (r1 < r2 || (r1 === r2 && c1 < c2)) return `${c1},${r1}|${c2},${r2}`;
  return `${c2},${r2}|${c1},${r1}`;
}

function edgeToSegment(c1, r1, c2, r2) {
  if (c1 === c2) {
    const mr = Math.max(r1, r2);
    const y = PAD + mr * CELL;
    return { x1: PAD + c1 * CELL, y1: y, x2: PAD + (c1 + 1) * CELL, y2: y, horiz: true };
  }
  const mc = Math.max(c1, c2);
  const x = PAD + mc * CELL;
  return { x1: x, y1: PAD + r1 * CELL, x2: x, y2: PAD + (r1 + 1) * CELL, horiz: false };
}

function vibrateShortSafe() {
  try {
    if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') {
      dy.vibrateShort({});
    }
  } catch (_) {}
}

// Exact 2D Line-Segment Intersection fraction t along AB (returns null if no hit)
function segmentHitFraction(ax, ay, bx, by, cx, cy, dx, dy) {
  const rX = bx - ax;
  const rY = by - ay;
  const sX = dx - cx;
  const sY = dy - cy;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-8) return null;
  const qpx = cx - ax;
  const qpy = cy - ay;
  const t = (qpx * sY - qpy * sX) / denom;
  const u = (qpx * rY - qpy * rX) / denom;
  if (t >= 0 && t <= 1 && u >= -0.001 && u <= 1.001) return t;
  return null;
}

function drawCobweb(ctx, x, y, size, flipX = 1, flipY = 1) {
  ctx.save();
  ctx.translate(x, toSy(y));
  ctx.scale(flipX, flipY * TILT_Y);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.26)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i <= 3; i++) {
    const a = (i / 3) * (Math.PI * 0.5);
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * size, Math.sin(a) * size);
  }
  for (const r of [size * 0.44, size * 0.80]) {
    ctx.moveTo(r, 0);
    ctx.quadraticCurveTo(r * 0.65, r * 0.65, 0, r);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * High-Altitude 30° Oblique 2.5D Extruded Brick Partition Wall!
 * Renders crisp 18px front-facing brick facade, stone top roof cap, and grounded AO strip
 * without blocking tiles behind it.
 */
function drawBrickWall25D(ctx, seg, thick = WALL_THICK) {
  const half = thick * 0.5;
  ctx.save();
  if (seg.horiz) {
    const lx = Math.min(seg.x1, seg.x2) - half;
    const w = Math.abs(seg.x2 - seg.x1) + thick;
    const baseY = toSy(seg.y1);
    const roofY = baseY - WALL_H;

    // Ground ambient occlusion shadow cast southward onto floor
    ctx.fillStyle = 'rgba(6, 10, 22, 0.40)';
    ctx.fillRect(lx + 1, baseY, w, 5.5);

    // Front-Facing Vertical Brick Wall Facade (`WALL_H = 18px`)
    ctx.fillStyle = '#334563';
    ctx.fillRect(lx, roofY + half, w, WALL_H);
    ctx.fillStyle = '#24324A';
    ctx.fillRect(lx, baseY - 4, w, 4);

    // Staggered brick mortar lines
    ctx.fillStyle = '#1D293E';
    const row1 = roofY + half + 5;
    const row2 = roofY + half + 10.5;
    ctx.fillRect(lx, row1, w, 1.0);
    ctx.fillRect(lx, row2, w, 1.0);
    for (let bx = lx + 12; bx < lx + w - 5; bx += 16) {
      ctx.fillRect(bx, roofY + half, 1.0, 5);
      ctx.fillRect(bx, row2, 1.0, Math.max(2, baseY - 4 - row2));
    }
    for (let bx = lx + 4; bx < lx + w - 5; bx += 16) {
      ctx.fillRect(bx, row1, 1.0, 5.5);
    }

    // Moonlit Stone Top Roof Cap
    ctx.fillStyle = '#7E95B8';
    roundRectPath(ctx, lx, roofY - half, w, thick, 2.0);
    ctx.fill();
    ctx.fillStyle = '#AFC3E0';
    ctx.fillRect(lx + 1.5, roofY - half + 1, Math.max(2, w - 3), 1.8);
    ctx.fillStyle = '#4B6080';
    ctx.fillRect(lx, roofY + half - 1.3, w, 1.3);
  } else {
    const yTop = toSy(Math.min(seg.y1, seg.y2));
    const yBot = toSy(Math.max(seg.y1, seg.y2));
    const spanY = Math.max(4, yBot - yTop);
    const lx = seg.x1 - half;

    // Floor cast shadow on the East side
    ctx.fillStyle = 'rgba(6, 10, 22, 0.30)';
    ctx.fillRect(lx + thick, yTop - 2, 5, spanY + 4);

    // Vertical wall side extrusion
    ctx.fillStyle = '#2B3B56';
    ctx.fillRect(lx, yTop - WALL_H, thick, spanY + WALL_H);

    // South end-cap front brick face
    ctx.fillStyle = '#384C6C';
    ctx.fillRect(lx, yBot - WALL_H + half, thick, WALL_H);
    ctx.fillStyle = '#24324A';
    ctx.fillRect(lx, yBot - 4, thick, 4);

    // Moonlit Stone Top Cap ridge
    ctx.fillStyle = '#7E95B8';
    roundRectPath(ctx, lx, yTop - WALL_H - half, thick, spanY + thick, 2.0);
    ctx.fill();
    ctx.fillStyle = '#B0C4E0';
    ctx.fillRect(lx + 1.1, yTop - WALL_H - half + 1.5, 1.8, Math.max(2, spanY + thick - 3));
    ctx.fillStyle = '#4A5E7E';
    for (let by = yTop - WALL_H + 10; by < yBot - WALL_H - 4; by += 15) {
      ctx.fillRect(lx + 1, by, thick - 2, 1.0);
    }
  }
  ctx.restore();
}

/**
 * High-Altitude 30° Oblique 2.5D Dormitory Study Desk + Warm Brass Bedside Lamp!
 */
function drawDormDesk25D(ctx, x, y) {
  const sy = toSy(y);
  ctx.save();
  ctx.fillStyle = 'rgba(12, 8, 4, 0.34)';
  roundRectPath(ctx, x + 2, sy + 7, 30, 10, 3);
  ctx.fill();

  ctx.fillStyle = '#4E2E14';
  roundRectPath(ctx, x + 1, sy, 28, 12, 2.5);
  ctx.fill();
  ctx.fillStyle = '#D97706';
  ctx.fillRect(x + 11, sy + 6, 7, 1.8);

  ctx.fillStyle = '#85532B';
  roundRectPath(ctx, x, sy - 7, 30, 13, 3);
  ctx.fill();
  ctx.strokeStyle = '#B47B48';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(x + 4, sy - 4, 9, 7);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(x + 8, sy - 4, 1, 7);

  const lx = x + 22;
  const ly = sy - 3;
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(lx, ly);
  ctx.lineTo(lx, ly - 8);
  ctx.stroke();
  ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
  ctx.beginPath();
  ctx.arc(lx, ly - 9, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.moveTo(lx - 4, ly - 13);
  ctx.lineTo(lx + 4, ly - 13);
  ctx.lineTo(lx + 6, ly - 7);
  ctx.lineTo(lx - 6, ly - 7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

/**
 * High-Altitude 30° Oblique 2.5D Wooden Dormitory Bed (Sleek proportioned single bed!)
 */
function drawDormBed25D(ctx, bed, room, sleepingHere, isPlayerBeside, t, assets) {
  const w = 42;
  const flatH = 40;
  const x = bed.x - w * 0.5;
  const sy = toSy(bed.y);
  const topY = sy - flatH * 0.5 - 5;
  const botY = topY + flatH;
  ctx.save();

  ctx.fillStyle = 'rgba(8, 10, 20, 0.42)';
  roundRectPath(ctx, x + 2, topY + 9, w, flatH + 5, 6);
  ctx.fill();

  // Pulsing golden bedside highlight ONLY when standing beside the bed
  if (!sleepingHere && isPlayerBeside) {
    const pulse = 0.68 + Math.sin(t * 9) * 0.28;
    ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
    ctx.lineWidth = 2.6;
    roundRectPath(ctx, x - 4, topY - 10, w + 8, flatH + 21, 9);
    ctx.stroke();
  }

  // Tall 3D Wooden Headboard
  ctx.fillStyle = '#5C2D0C';
  roundRectPath(ctx, x - 1, topY - 10, w + 2, 15, 4.5);
  ctx.fill();
  ctx.fillStyle = '#92400E';
  roundRectPath(ctx, x + 2, topY - 8, w - 4, 9, 3);
  ctx.fill();
  ctx.fillStyle = '#B45309';
  ctx.fillRect(x + 4, topY - 7, w - 8, 2);

  // 3D Footboard / Front Side
  ctx.fillStyle = '#4A240B';
  roundRectPath(ctx, x, botY - 3, w, 10, 4.5);
  ctx.fill();
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(x + 3, botY - 5, w - 6, 6);

  // Mattress
  ctx.fillStyle = '#5C2D0C';
  roundRectPath(ctx, x, topY + 2, w, flatH - 2, 5.5);
  ctx.fill();
  ctx.fillStyle = '#F1F5F9';
  roundRectPath(ctx, x + 3, topY + 4, w - 6, flatH - 6, 4);
  ctx.fill();

  // Pillow
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, bed.x - 13, topY + 5, 26, 9, 3.5);
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.stroke();

  if (sleepingHere && assets) {
    drawSprite(ctx, assets.getEggy('green', 'sleep'), bed.x, topY + 15, 30, 30);
  }

  // Cozy Draped Blue Quilt
  const qTop = sleepingHere ? topY + 18 : topY + 17;
  ctx.fillStyle = sleepingHere ? '#0284C7' : '#2563EB';
  roundRectPath(ctx, x + 3, qTop, w - 6, botY - qTop + 2, 4);
  ctx.fill();
  ctx.fillStyle = sleepingHere ? '#0369A1' : '#1D4ED8';
  roundRectPath(ctx, x + 3, botY - 2, w - 6, 5.5, 2.5);
  ctx.fill();
  ctx.fillStyle = '#7DD3FC';
  roundRectPath(ctx, x + 5, qTop + 1.5, w - 10, 4, 2);
  ctx.fill();

  if (sleepingHere) {
    const zFloat = (t * 18) % 14;
    fillFittedText(ctx, 'Zzz...', bed.x + 18, topY - 4 - zFloat * 0.45, 50, 11.8, {
      weight: 900,
      color: '#BAE6FD',
      strokeColor: '#0F172A',
      strokeWidth: 3,
    });
  } else if (isPlayerBeside) {
    fillFittedText(ctx, '🛏️ 可上床!', bed.x, topY - 16, 62, 10.5, {
      weight: 900,
      color: '#FEF08A',
      strokeColor: '#2A180C',
      strokeWidth: 3,
    });
  }
  ctx.restore();
}

/**
 * High-Altitude 30° Oblique 2.5D Extruded Iron Dormitory Door
 */
function drawDormIronDoor25D(ctx, rm) {
  const seg = rm.doorSeg;
  const closed = rm.doorAnim;
  ctx.save();
  if (seg.horiz) {
    const lx = Math.min(seg.x1, seg.x2);
    const baseY = toSy(seg.y1);
    const roofY = baseY - WALL_H;
    drawBrickWall25D(ctx, { x1: lx, y1: seg.y1, x2: lx + 9, y2: seg.y1, horiz: true });
    drawBrickWall25D(ctx, { x1: lx + CELL - 9, y1: seg.y1, x2: lx + CELL, y2: seg.y1, horiz: true });
    ctx.fillStyle = '#334155';
    ctx.fillRect(lx + 9, baseY - 2, CELL - 18, 4.2);

    if (closed <= 0.08) {
      const inY = rm.outDirY > 0 ? -12 : 12;
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(lx + 10, baseY);
      ctx.lineTo(lx + 24, baseY + inY);
      ctx.lineTo(lx + 24, roofY + inY + 3);
      ctx.lineTo(lx + 10, roofY + 3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else {
      const span = (CELL - 18) * closed;
      ctx.fillStyle = '#0369A1';
      ctx.fillRect(lx + 9, roofY + 1.5, span, WALL_H - 1.5);
      ctx.fillStyle = '#0284C7';
      ctx.fillRect(lx + 11, roofY + 3, Math.max(0, span - 4), WALL_H - 7);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(lx + 9, roofY + 6.5, span, 2.0);
      ctx.fillRect(lx + 9, roofY + 12.5, span, 2.0);
      ctx.fillStyle = '#BAE6FD';
      ctx.fillRect(lx + 9, roofY, span, 3.0);
      if (closed > 0.72) {
        fillFittedText(ctx, '🔒锁死', lx + CELL * 0.5, roofY - 7, 46, 9.8, {
          weight: 900,
          color: '#BAE6FD',
          strokeColor: '#0F172A',
          strokeWidth: 3,
        });
      }
    }
  } else {
    const x = seg.x1;
    const yTop = toSy(Math.min(seg.y1, seg.y2));
    const yBot = toSy(Math.max(seg.y1, seg.y2));
    const cellSy = yBot - yTop;
    const jambY = 8.5;
    drawBrickWall25D(ctx, { x1: x, y1: seg.y1, x2: x, y2: seg.y1 + 10, horiz: false });
    drawBrickWall25D(ctx, { x1: x, y1: seg.y2 - 10, x2: x, y2: seg.y2, horiz: false });
    ctx.fillStyle = '#334155';
    ctx.fillRect(x - 2.5, yTop + jambY, 5, cellSy - jambY * 2);

    if (closed <= 0.08) {
      const inX = rm.outDirX > 0 ? -14 : 14;
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(x, yTop + jambY);
      ctx.lineTo(x + inX, yTop + jambY + 9);
      ctx.lineTo(x + inX, yTop + jambY + 9 - WALL_H + 3);
      ctx.lineTo(x, yTop + jambY - WALL_H + 3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else {
      const spanSy = (cellSy - jambY * 2) * closed;
      ctx.fillStyle = '#0369A1';
      ctx.fillRect(x - 4, yTop + jambY - WALL_H + 1.5, 8, spanSy + WALL_H - 1.5);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(x - 3, yTop + jambY - WALL_H + 1, 6, spanSy + 2.5);
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(x - 3.5, yTop + jambY - WALL_H + 1, 7, spanSy + 2.5);
      if (closed > 0.72) {
        fillFittedText(ctx, '🔒', x, yTop + cellSy * 0.5 - WALL_H * 0.55, 22, 11, {
          weight: 900,
          color: '#FEF08A',
          strokeColor: '#0F172A',
          strokeWidth: 3,
        });
      }
    }
  }
  ctx.restore();
}

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const horrorAudio = ensureHorrorAudio(progress, audio);
  audio.preloadDetail?.();
  horrorAudio.preloadDetail?.();
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_std'],
    ['eggies', 'yellow_walk'],
    ['eggies', 'yellow_pose'],
    ['eggies', 'red_run1'],
    ['eggies', 'red_run2'],
    ['eggies', 'red_run3'],
    ['eggies', 'red_angry'],
    ['eggies', 'green_sleep'],
    ['eggies', 'green_happy'],
    ['hunters', 'clown'],
    ['hunters', 'catgirl'],
    ['hunters', 'heather'],
    ['hunters', 'stella'],
    ['hunters', 'belinda'],
    ['props', 'prop_fish'],
  ]);

  let viewW = 390;
  let viewH = 844;
  let t = 0;
  let runIndex = 0;

  let gameState = 'playing';
  let timerStarted = false;
  let elapsedSec = 0;
  let bestTimeSec = typeof progress.bestDormEscapeSec === 'number' ? progress.bestDormEscapeSec : null;
  let brokeRecord = false;
  let foolCount = 0;
  let usedFishSlap = false;
  let caughtByName = '惊魂小丑';
  let caughtById = 'clown';
  let banner = { text: '', color: '#FEF08A', border: '#FACC15', timer: 0 };

  const wallEdgeSet = new Set(); // canonical "c1,r1|c2,r2"
  const doorEdgeMap = new Map(); // canonical "c1,r1|c2,r2" -> room
  const wallSegments = []; // static thin brick wall segments (perimeter + room walls + baffles)
  const pillarPoints = []; // masonry intersection caps
  const roomCellOwner = new Array(GRID_N * GRID_N).fill(null);
  const rooms = [];
  const items = [];
  const hunters = [];
  const exitAlcoves = [];
  const explored = new Uint8Array(GRID_N * GRID_N);
  let exploredCount = 0;
  const dustPuffs = [];
  let sonarTimer = 0;
  let sealedChecksCount = 0;
  let minimapWallCache = null;

  // Zero-closure pooled 2.5D depth-sort buffer (eliminates ~140 closure allocations/frame!)
  const solidPool = [];
  let solidCount = 0;
  function pushSolid(sortY, kind, ref, idx = 0) {
    if (solidCount < solidPool.length) {
      const rec = solidPool[solidCount++];
      rec.sortY = sortY;
      rec.kind = kind;
      rec.ref = ref;
      rec.idx = idx;
    } else {
      solidPool.push({ sortY, kind, ref, idx });
      solidCount++;
    }
  }

  function markCellExplored(c, r) {
    const idx = r * GRID_N + c;
    if (explored[idx] === 0) {
      explored[idx] = 1;
      exploredCount++;
    }
  }

  const mistParticles = Array.from({ length: 18 }, (_, i) => ({
    x: PAD + ((i * 197) % (BLD_SIZE - 80)) + 40,
    y: PAD + ((i * 251) % (BLD_SIZE - 80)) + 40,
    r: 18 + (i % 4) * 7,
    vx: (i % 2 === 0 ? 1 : -1) * (8 + (i % 3) * 3),
    vy: -4 - (i % 3) * 2.5,
    phase: i * 0.9,
  }));

  // Dynamic True EXIT Gate (randomly assigned among 4 unknown outer corners each run!)
  const exitZone = {
    x: PAD + 12 * CELL + 6,
    y: PAD + 0 * CELL + 6,
    w: CELL - 12,
    h: CELL - 12,
    cx: PAD + 12.5 * CELL,
    cy: PAD + 0.5 * CELL,
    label: '东北角',
    discovered: false,
  };
  // Center Atrium Spawn dead-center inside 13x13 maze at cell (6, 6) — full 4-way exploration!
  const startPos = cellCenter(6, 6);

  const player = {
    x: startPos.x,
    y: startPos.y,
    vx: 0,
    vy: 0,
    facingX: 1,
    runAnim: 0,
    sleeping: false,
    sleepRoom: null,
    speedBoostTimer: 0,
    hasFishShield: false,
    invulnTimer: 0,
  };

  let camX = 0;
  let camY = 0;
  let heartbeatCooldown = 0;
  let footstepCooldown = 0;
  let ambientCreakCooldown = 4.8;
  let lightningFlash = 0;

  const joy = {
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
    dx: 0,
    dy: 0,
    moved: false,
  };

  let actionBtnRect = { x: 95, y: 740, w: 200, h: 54 };
  let soundBtnRect = { x: 348, y: 18, w: 32, h: 32 };
  let resultBtns = null;

  function showBanner(text, color = '#FEF08A', border = '#FACC15', duration = 2.1) {
    banner = { text, color, border, timer: duration };
  }

  function isEdgeBlocked(c1, r1, c2, r2, includeLockedDoors = true) {
    if (c2 < 0 || c2 >= GRID_N || r2 < 0 || r2 >= GRID_N) return true;
    const ek = edgeKey(c1, r1, c2, r2);
    if (wallEdgeSet.has(ek)) return true;
    if (includeLockedDoors) {
      const rm = doorEdgeMap.get(ek);
      if (rm && rm.doorLocked) return true;
    }
    return false;
  }

  /**
   * Exact 9x9 Thin-Wall Edge-Graph BFS Shortest-Path Solver (< 0.005ms for 81 cells!).
   * Guarantees Fierce Ghosts NEVER get stuck on thin partition walls or doorways!
   */
  const bfsVisited = new Int16Array(GRID_N * GRID_N);
  const bfsFirstStep = new Int16Array(GRID_N * GRID_N);
  const bfsParent = new Int16Array(GRID_N * GRID_N);
  const bfsQueue = new Int16Array(GRID_N * GRID_N);

  function getBfsNextCellCenter(fromX, fromY, toX, toY) {
    const s = worldToCell(fromX, fromY);
    let g = worldToCell(toX, toY);

    const gRoom = roomCellOwner[g.r * GRID_N + g.c];
    if (gRoom && gRoom.doorLocked) {
      g = { c: gRoom.outCell.c, r: gRoom.outCell.r };
    }

    const startIdx = s.r * GRID_N + s.c;
    const goalIdx = g.r * GRID_N + g.c;
    if (startIdx === goalIdx) {
      return { x: toX, y: toY, sameCell: true };
    }

    bfsVisited.fill(-1);
    bfsFirstStep.fill(-1);
    let head = 0;
    let tail = 0;
    bfsVisited[startIdx] = 0;
    bfsQueue[tail++] = startIdx;

    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (head < tail) {
      const cur = bfsQueue[head++];
      if (cur === goalIdx) break;
      const cr = Math.floor(cur / GRID_N);
      const cc = cur % GRID_N;
      for (let d = 0; d < 4; d++) {
        const nc = cc + dirs[d][0];
        const nr = cr + dirs[d][1];
        if (isEdgeBlocked(cc, cr, nc, nr, true)) continue;
        const nIdx = nr * GRID_N + nc;
        if (bfsVisited[nIdx] !== -1) continue;
        bfsVisited[nIdx] = bfsVisited[cur] + 1;
        bfsFirstStep[nIdx] = cur === startIdx ? nIdx : bfsFirstStep[cur];
        bfsQueue[tail++] = nIdx;
      }
    }

    const stepIdx = bfsFirstStep[goalIdx];
    if (stepIdx !== -1) {
      const sr = Math.floor(stepIdx / GRID_N);
      const sc = stepIdx % GRID_N;
      const cc = cellCenter(sc, sr);
      return { x: cc.x, y: cc.y, sameCell: false };
    }
    const fb = cellCenter(s.c, s.r);
    return { x: fb.x, y: fb.y, sameCell: true };
  }

  function shuffleArray(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function buildThinWallDormitory() {
    wallEdgeSet.clear();
    doorEdgeMap.clear();
    wallSegments.length = 0;
    pillarPoints.length = 0;
    roomCellOwner.fill(null);
    rooms.length = 0;
    items.length = 0;
    hunters.length = 0;
    exitAlcoves.length = 0;
    dustPuffs.length = 0;
    explored.fill(0);
    exploredCount = 0;
    sonarTimer = 0;
    sealedChecksCount = 0;
    minimapWallCache = null;

    // 4 Outer Building Perimeter Thin Brick Walls (split vertical walls per row for exact 2.5D depth sorting!)
    const L = PAD;
    const T = PAD;
    const R = PAD + BLD_SIZE;
    const B = PAD + BLD_SIZE;
    wallSegments.push(
      { x1: L, y1: T, x2: R, y2: T, horiz: true },
      { x1: L, y1: B, x2: R, y2: B, horiz: true },
    );
    for (let r = 0; r < GRID_N; r++) {
      const y1 = PAD + r * CELL;
      const y2 = PAD + (r + 1) * CELL;
      wallSegments.push(
        { x1: L, y1, x2: L, y2, horiz: false },
        { x1: R, y1, x2: R, y2, horiz: false },
      );
    }

    // Randomized Unknown Exit among 4 Outer Corners!
    const trueExitIdx = Math.floor(Math.random() * EXIT_CANDIDATES.length);
    for (let i = 0; i < EXIT_CANDIDATES.length; i++) {
      const ec = EXIT_CANDIDATES[i];
      const isTrue = i === trueExitIdx;
      const alc = {
        id: ec.id,
        label: ec.label,
        c: ec.c,
        r: ec.r,
        x: PAD + ec.c * CELL + 6,
        y: PAD + ec.r * CELL + 6,
        w: CELL - 12,
        h: CELL - 12,
        cx: PAD + (ec.c + 0.5) * CELL,
        cy: PAD + (ec.r + 0.5) * CELL,
        isTrueExit: isTrue,
        discovered: false,
      };
      exitAlcoves.push(alc);
      if (isTrue) {
        exitZone.x = alc.x;
        exitZone.y = alc.y;
        exitZone.w = alc.w;
        exitZone.h = alc.h;
        exitZone.cx = alc.cx;
        exitZone.cy = alc.cy;
        exitZone.label = alc.label;
        exitZone.discovered = false;
      }
    }

    // Balanced Bed Placement: 2 beds among 4 inner rooms + 4 beds among 8 outer rooms = 6 safe beds + 6 supply/empty rooms!
    // Every room starts UNKNOWN (`discovered: false`) until explored!
    const bedRoomIds = new Set();
    const innerIds = ROOM_DEFS.filter((d) => d.ring === 'inner').map((d) => d.id);
    if (runIndex === 0) {
      // First run guarantees 201室 (2 cells north of center) + 1 random other inner room have beds for fair first discovery
      bedRoomIds.add('201');
      const otherInner = shuffleArray(innerIds.filter((id) => id !== '201'));
      bedRoomIds.add(otherInner[0]);
    } else {
      const pickedInner = shuffleArray(innerIds);
      bedRoomIds.add(pickedInner[0]);
      bedRoomIds.add(pickedInner[1]);
    }
    const outerIds = shuffleArray(ROOM_DEFS.filter((d) => d.ring === 'outer').map((d) => d.id));
    for (let i = 0; i < 4; i++) bedRoomIds.add(outerIds[i]);

    // Loot pool for the 6 non-bed rooms (5 rewarding escape props + 1 tense empty decoy room!)
    const nonBedLootPool = shuffleArray(['shoes', 'fish', 'sonar', 'shoes', 'fish', null]);
    let nonBedIdx = 0;

    for (let i = 0; i < ROOM_DEFS.length; i++) {
      const def = ROOM_DEFS[i];
      const [dc, dr, dd] = def.door;
      const outNb = dirNeighbor(dc, dr, dd);
      const dKey = edgeKey(dc, dr, outNb.c, outNb.r);
      const dSeg = edgeToSegment(dc, dr, outNb.c, outNb.r);

      const rx = PAD + def.c0 * CELL;
      const ry = PAD + def.r0 * CELL;
      const rw = (def.c1 - def.c0 + 1) * CELL;
      const rh = (def.r1 - def.r0 + 1) * CELL;

      const hasBed = bedRoomIds.has(def.id);
      const outDirX = outNb.c - dc;
      const outDirY = outNb.r - dr;
      const centerX = rx + rw * 0.5;
      const centerY = ry + rh * 0.5;

      // Place cozy single bed neatly on the inner side away from the doorway, leaving wide bedside walking space!
      const bedPos = hasBed
        ? {
            x: centerX + (outDirX > 0 ? -24 : outDirX < 0 ? 24 : -24),
            y: centerY + (outDirY > 0 ? -4 : 12),
          }
        : null;
      // Place 3D study desk + brass lamp neatly against the north wall opposite the bed
      const deskPos = {
        x: outDirX > 0 ? rx + 82 : rx + 16,
        y: ry + 26,
      };

      const doorMid = {
        x: (dSeg.x1 + dSeg.x2) * 0.5,
        y: (dSeg.y1 + dSeg.y2) * 0.5,
      };

      const rm = {
        id: def.id,
        ring: def.ring,
        c0: def.c0,
        r0: def.r0,
        c1: def.c1,
        r1: def.r1,
        x: rx,
        y: ry,
        w: rw,
        h: rh,
        hasBed,
        bedBroken: false,
        wasScratched: false,
        discovered: false, // ALL rooms start veiled in fog until Eggy explores near them!
        bed: bedPos,
        desk: deskPos,
        doorEdgeKey: dKey,
        doorSeg: dSeg,
        doorMid,
        doorInside: cellCenter(dc, dr),
        doorOutside: cellCenter(outNb.c, outNb.r),
        outCell: outNb,
        outDirX,
        outDirY,
        doorLocked: false,
        doorAnim: 0,
      };
      rooms.push(rm);
      doorEdgeMap.set(dKey, rm);

      for (let rr = def.r0; rr <= def.r1; rr++) {
        for (let cc = def.c0; cc <= def.c1; cc++) {
          roomCellOwner[rr * GRID_N + cc] = rm;
          for (const d of ['N', 'S', 'W', 'E']) {
            const nb = dirNeighbor(cc, rr, d);
            if (nb.c < 0 || nb.c >= GRID_N || nb.r < 0 || nb.r >= GRID_N) continue;
            const insideSame = nb.c >= def.c0 && nb.c <= def.c1 && nb.r >= def.r0 && nb.r <= def.r1;
            if (!insideSame) {
              const ek = edgeKey(cc, rr, nb.c, nb.r);
              if (ek !== dKey && !wallEdgeSet.has(ek)) {
                wallEdgeSet.add(ek);
                wallSegments.push(edgeToSegment(cc, rr, nb.c, nb.r));
              }
            }
          }
        }
      }

      if (!hasBed) {
        const itemKind = nonBedLootPool[nonBedIdx++] || null;
        if (itemKind) {
          const lootObj = {
            kind: itemKind,
            x: centerX,
            y: centerY + 8,
            roomId: def.id,
            room: rm,
            taken: false,
          };
          rm.loot = lootObj;
          items.push(lootObj);
        }
      }
    }

    // Add Thin Corridor Chicane Baffle Walls
    for (let i = 0; i < BAFFLE_EDGES.length; i++) {
      const [c, r, d] = BAFFLE_EDGES[i];
      const nb = dirNeighbor(c, r, d);
      const ek = edgeKey(c, r, nb.c, nb.r);
      if (!wallEdgeSet.has(ek) && !doorEdgeMap.has(ek)) {
        wallEdgeSet.add(ek);
        wallSegments.push(edgeToSegment(c, r, nb.c, nb.r));
      }
    }

    // Compute unique masonry corner/junction pillar coordinates
    const pSeen = new Set();
    for (let i = 0; i < wallSegments.length; i++) {
      const s = wallSegments[i];
      for (const [px, py] of [[s.x1, s.y1], [s.x2, s.y2]]) {
        const pk = `${px},${py}`;
        if (!pSeen.has(pk)) {
          pSeen.add(pk);
          pillarPoints.push({ x: px, y: py });
        }
      }
    }

    const trio = HUNTER_ROSTER[runIndex % HUNTER_ROSTER.length];
    runIndex++;

    // 3 Fierce Ghosts patrolling NW, NE, and South outer wings (all spawn >= 6 cells away from center (6,6)!)
    const makeHunter = (id, startCell, wpCells, initAng) => {
      const st = cellCenter(startCell[0], startCell[1]);
      return {
        id,
        name: HUNTER_NAMES[id] || '惊魂小丑',
        x: st.x,
        y: st.y,
        angle: initAng,
        facingX: -1,
        state: 'patrol',
        wpIdx: 0,
        waypoints: wpCells.map(([wc, wr]) => cellCenter(wc, wr)),
        targetRoom: null,
        inspectTimer: 0,
        inspectWalkWatchdog: 0,
        scratchCount: 0,
        retreatTimer: 0,
        retreatWpIdx: 0,
        stunTimer: 0,
        lastSeenX: st.x,
        lastSeenY: st.y,
        loseSightTimer: 0,
        alertPop: 0,
        trail: [],
      };
    };

    // Hunter 1: NW & West Wing Stalker
    hunters.push(makeHunter(
      trio[0],
      [3, 0],
      [[0, 0], [0, 3], [3, 3], [3, 5], [5, 5], [5, 2], [3, 1]],
      Math.PI,
    ));

    // Hunter 2: NE & East Wing Stalker
    hunters.push(makeHunter(
      trio[1],
      [12, 3],
      [[12, 0], [9, 0], [9, 2], [6, 2], [6, 5], [9, 6], [12, 6]],
      -Math.PI * 0.5,
    ));

    // Hunter 3: South & Lower Ring Stalker
    hunters.push(makeHunter(
      trio[2],
      [6, 12],
      [[0, 12], [0, 9], [3, 9], [6, 9], [9, 9], [12, 9], [12, 12], [9, 12]],
      Math.PI,
    ));
  }

  function worldToScreen(wx, wy, extraSy = 0) {
    return {
      x: (wx - camX) * WORLD_ZOOM,
      y: (toSy(wy) + extraSy - camY) * WORLD_ZOOM,
    };
  }

  function updateCamera() {
    // Always keep the controlled Eggy dead-center on screen for effortless thumb steering!
    camX = player.x - (viewW * 0.5) / WORLD_ZOOM;
    camY = toSy(player.y) - (viewH * 0.50) / WORLD_ZOOM;
  }

  function getColdWindClueText(sealedAlc) {
    const trueAlc = exitAlcoves.find((a) => a.isTrueExit);
    if (!trueAlc) return `🚧 ${sealedAlc.label}安全门已焊死！快去探索其他角落`;
    const dx = trueAlc.c - sealedAlc.c;
    const dy = trueAlc.r - sealedAlc.r;
    const ns = trueAlc.r === 0 ? '北侧' : '南侧';
    const ew = trueAlc.c === 0 ? '西侧' : '东侧';
    if (sealedChecksCount >= 2) {
      return `🌬️ ${sealedAlc.label}门已封死！强冷风指向【${trueAlc.label}】方向!`;
    }
    const axisHint = Math.abs(dx) >= Math.abs(dy) ? ew : ns;
    return `🌬️ ${sealedAlc.label}门已封死！冷风从【${axisHint}】吹来，去那边搜寻!`;
  }

  function revealNearbyRooms() {
    const pt = worldToCell(player.x, player.y);
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const nc = pt.c + dc;
        const nr = pt.r + dr;
        if (nc >= 0 && nc < GRID_N && nr >= 0 && nr < GRID_N) {
          if (dc * dc + dr * dr <= 5) {
            markCellExplored(nc, nr);
          }
        }
      }
    }

    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      const insideRoom = player.x >= rm.x && player.x <= rm.x + rm.w && player.y >= rm.y && player.y <= rm.y + rm.h;
      if (!rm.discovered && (insideRoom || hypot2(player.x, player.y, rm.doorMid.x, rm.doorMid.y) <= 94)) {
        rm.discovered = true;
        // Mark all 4 cells of the discovered room as explored on minimap!
        for (let rr = rm.r0; rr <= rm.r1; rr++) {
          for (let cc = rm.c0; cc <= rm.c1; cc++) {
            markCellExplored(cc, rr);
          }
        }
        audio.play(rm.hasBed ? 'pop' : 'click', 0.50, rm.hasBed ? 1.15 : 0.85);
        const roomItem = rm.loot && !rm.loot.taken ? rm.loot : null;
        const emptyMsg = roomItem
          ? `⚡ ${rm.id}室无床但有道具！快捡了撤离`
          : `🕯️ ${rm.id}室是空房！这里没有床，别久留`;
        showBanner(
          rm.hasBed ? `🛏️ ${rm.id}室有床！走进床边即可锁门装睡` : emptyMsg,
          rm.hasBed ? '#7DD3FC' : '#FCA5A5',
          rm.hasBed ? '#38BDF8' : '#EF4444',
          2.0,
        );
      }
    }

    // Discover unknown outer corner exits when Eggy approaches within sightline!
    for (let i = 0; i < exitAlcoves.length; i++) {
      const alc = exitAlcoves[i];
      if (!alc.discovered && hypot2(player.x, player.y, alc.cx, alc.cy) <= 145) {
        alc.discovered = true;
        markCellExplored(alc.c, alc.r);
        if (alc.isTrueExit) {
          exitZone.discovered = true;
          vibrateShortSafe();
          audio.play('coin', 0.78, 1.18);
          showBanner(`🚪 发现真逃生出口（${alc.label}）！全速冲进去脱身！`, '#6EE7B7', '#10B981', 3.0);
        } else {
          sealedChecksCount++;
          horrorAudio.playSfx('lock', 0.70, 0.82);
          showBanner(getColdWindClueText(alc), '#FEF08A', '#F59E0B', 3.2);
        }
      }
    }
  }

  function resetRun() {
    gameState = 'playing';
    timerStarted = false;
    elapsedSec = 0;
    brokeRecord = false;
    foolCount = 0;
    usedFishSlap = false;
    resultBtns = null;

    player.x = startPos.x;
    player.y = startPos.y;
    player.vx = 0;
    player.vy = 0;
    player.facingX = 1;
    player.runAnim = 0;
    player.sleeping = false;
    player.sleepRoom = null;
    player.speedBoostTimer = 0;
    player.hasFishShield = false;
    player.invulnTimer = 0;

    joy.active = false;
    joy.dx = 0;
    joy.dy = 0;

    juice.clear();
    buildThinWallDormitory();
    updateCamera();
    revealNearbyRooms();
    horrorAudio.ensureBgm(0.74);
    showBanner('🧭 中心开局！迷雾寻未知出口 · 遇鬼锁门装睡', '#FEF08A', '#DC2626', 3.0);
  }

  function pushCircleFromSegment(ent, seg, minDist) {
    const dx = seg.x2 - seg.x1;
    const dy = seg.y2 - seg.y1;
    const len2 = dx * dx + dy * dy;
    let tProj = 0;
    if (len2 > 1e-6) {
      tProj = clamp(((ent.x - seg.x1) * dx + (ent.y - seg.y1) * dy) / len2, 0, 1);
    }
    const qx = seg.x1 + tProj * dx;
    const qy = seg.y1 + tProj * dy;
    const vx = ent.x - qx;
    const vy = ent.y - qy;
    const d2 = vx * vx + vy * vy;
    if (d2 < minDist * minDist) {
      const d = Math.sqrt(d2);
      if (d > 0.0001) {
        const push = minDist - d;
        ent.x += (vx / d) * push;
        ent.y += (vy / d) * push;
      } else if (seg.horiz) {
        ent.y += (ent.y >= seg.y1 ? 1 : -1) * minDist;
      } else {
        ent.x += (ent.x >= seg.x1 ? 1 : -1) * minDist;
      }
    }
  }

  function resolveCircleThinWalls(ent, radius, includeLockedDoors = true) {
    const minDist = radius + WALL_HALF;
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < wallSegments.length; i++) {
        pushCircleFromSegment(ent, wallSegments[i], minDist);
      }
      if (includeLockedDoors) {
        for (let i = 0; i < rooms.length; i++) {
          if (rooms[i].doorLocked) {
            pushCircleFromSegment(ent, rooms[i].doorSeg, minDist);
          }
        }
      }
    }
  }

  function hasLineOfSight(x0, y0, x1, y1) {
    for (let i = 0; i < wallSegments.length; i++) {
      const s = wallSegments[i];
      if (segmentHitFraction(x0, y0, x1, y1, s.x1, s.y1, s.x2, s.y2) !== null) return false;
    }
    for (let i = 0; i < rooms.length; i++) {
      if (rooms[i].doorLocked) {
        const s = rooms[i].doorSeg;
        if (segmentHitFraction(x0, y0, x1, y1, s.x1, s.y1, s.x2, s.y2) !== null) return false;
      }
    }
    return true;
  }

  function castVisionRay(x0, y0, ang, maxDist) {
    const x1 = x0 + Math.cos(ang) * maxDist;
    const y1 = y0 + Math.sin(ang) * maxDist;
    let bestT = 1.0;
    for (let i = 0; i < wallSegments.length; i++) {
      const s = wallSegments[i];
      const hitT = segmentHitFraction(x0, y0, x1, y1, s.x1, s.y1, s.x2, s.y2);
      if (hitT !== null && hitT < bestT) bestT = hitT;
    }
    for (let i = 0; i < rooms.length; i++) {
      if (rooms[i].doorLocked) {
        const s = rooms[i].doorSeg;
        const hitT = segmentHitFraction(x0, y0, x1, y1, s.x1, s.y1, s.x2, s.y2);
        if (hitT !== null && hitT < bestT) bestT = hitT;
      }
    }
    return {
      x: x0 + (x1 - x0) * bestT,
      y: y0 + (y1 - y0) * bestT,
    };
  }

  function isPlayerBesideBed(rm) {
    if (!rm || !rm.hasBed || !rm.bed) return false;
    const insideRoom = player.x >= rm.x + 2 && player.x <= rm.x + rm.w - 2
      && player.y >= rm.y + 2 && player.y <= rm.y + rm.h - 2;
    if (!insideRoom) return false;
    return hypot2(player.x, player.y, rm.bed.x, rm.bed.y) <= BEDSIDE_DIST;
  }

  function findBedsideRoom() {
    for (let i = 0; i < rooms.length; i++) {
      if (isPlayerBesideBed(rooms[i])) return rooms[i];
    }
    return null;
  }

  function enterBedSleep(rm) {
    if (!rm || !rm.hasBed || player.sleeping) return;
    if (!isPlayerBesideBed(rm)) return;
    if (!timerStarted) timerStarted = true;

    rm.discovered = true;
    rm.wasScratched = false;
    player.sleeping = true;
    player.sleepRoom = rm;
    player.x = rm.bed.x;
    player.y = rm.bed.y;
    player.vx = 0;
    player.vy = 0;
    rm.doorLocked = true;
    updateCamera();

    vibrateShortSafe();
    horrorAudio.playSfx('lock', 0.92, 1.0);
    juice.punch(5.5, 0, -1, 0.012);

    for (let i = 0; i < hunters.length; i++) {
      const h = hunters[i];
      if (
        h.x >= rm.x - 10 && h.x <= rm.x + rm.w + 10
        && h.y >= rm.y - 10 && h.y <= rm.y + rm.h + 10
      ) {
        h.x = rm.doorOutside.x;
        h.y = rm.doorOutside.y;
      }
      const dRoom = hypot2(h.x, h.y, rm.doorOutside.x, rm.doorOutside.y);
      if (h.state === 'chase' || dRoom < 170) {
        h.state = 'inspect_door';
        h.targetRoom = rm;
        h.inspectTimer = 1.05;
        h.inspectWalkWatchdog = 0;
        h.scratchCount = 0;
      }
    }

    showBanner(`🔒 锁死 ${rm.id}室 装睡中！猛鬼查房后即离开`, '#7DD3FC', '#38BDF8', 2.2);
  }

  function wakeUpFromBed() {
    if (!player.sleeping) return;
    const rm = player.sleepRoom;
    player.sleeping = false;
    player.sleepRoom = null;

    if (rm) {
      rm.doorLocked = false;
      rm.wasScratched = false; // Bed stays reusable unlimited times!
      player.x = rm.doorInside.x;
      player.y = rm.doorInside.y;
    }
    updateCamera();
    player.speedBoostTimer = Math.max(player.speedBoostTimer, 0.95);
    player.invulnTimer = Math.max(player.invulnTimer, 0.85);
    vibrateShortSafe();
    horrorAudio.playSfx('lock', 0.68, 1.24);
    audio.play('jump', 0.56, 1.15);
    showBanner(
      exitZone.discovered
        ? `⚡ 起床出门！直奔【${exitZone.label}】真出口！`
        : '⚡ 起床出门！趁猛鬼走远继续探索未知出口',
      '#6EE7B7',
      '#10B981',
      1.8,
    );
  }

  function pickFarthestWaypoint(h, fromX, fromY) {
    let bestIdx = 0;
    let bestD = -1;
    for (let i = 0; i < h.waypoints.length; i++) {
      const wp = h.waypoints[i];
      const d = hypot2(fromX, fromY, wp.x, wp.y);
      if (d > bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  function moveHunterBfs(h, tx, ty, speed, dt, smoothTurn = true) {
    const nextStep = getBfsNextCellCenter(h.x, h.y, tx, ty);
    const steerX = nextStep.sameCell ? tx : nextStep.x;
    const steerY = nextStep.sameCell ? ty : nextStep.y;

    const dx = steerX - h.x;
    const dy = steerY - h.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.5) return;

    const desiredAng = Math.atan2(dy, dx);
    if (smoothTurn) {
      const turn = angleDiff(h.angle, desiredAng);
      h.angle += clamp(turn, -9.5 * dt, 9.5 * dt);
    } else {
      h.angle = desiredAng;
    }
    if (Math.abs(dx) > 1.5) h.facingX = dx >= 0 ? 1 : -1;

    const step = Math.min(dist, speed * dt);
    const prevX = h.x;
    const prevY = h.y;
    h.x += (dx / dist) * step;
    h.y += (dy / dist) * step;
    resolveCircleThinWalls(h, HUNTER_R, true);

    // Self-centering micro-assist around thin brick corner tips
    if (hypot2(prevX, prevY, h.x, h.y) < step * 0.35 && step > 0.01) {
      const curC = worldToCell(h.x, h.y);
      const cc = cellCenter(curC.c, curC.r);
      h.x += (cc.x - h.x) * Math.min(1, dt * 12);
      h.y += (cc.y - h.y) * Math.min(1, dt * 12);
    }
  }

  function updateHunters(dt) {
    let anyChasing = false;
    let minHunterDist = Infinity;

    for (let i = 0; i < hunters.length; i++) {
      const h = hunters[i];
      if (h.alertPop > 0) h.alertPop = Math.max(0, h.alertPop - dt * 2.8);

      if (h.state === 'chase') {
        h.trail.push({ x: h.x, y: h.y, life: 0.28, flipX: h.facingX < 0 });
        if (h.trail.length > 6) h.trail.shift();
      }
      for (let tr = h.trail.length - 1; tr >= 0; tr--) {
        h.trail[tr].life -= dt;
        if (h.trail[tr].life <= 0) h.trail.splice(tr, 1);
      }

      const distToPlayer = hypot2(h.x, h.y, player.x, player.y);
      if (distToPlayer < minHunterDist) minHunterDist = distToPlayer;

      if (h.state === 'stunned') {
        h.stunTimer -= dt;
        h.angle += dt * 9;
        if (h.stunTimer <= 0) {
          h.state = 'retreat';
          h.retreatTimer = 2.6;
          h.retreatWpIdx = pickFarthestWaypoint(h, player.x, player.y);
        }
        continue;
      }

      if (h.state === 'inspect_door') {
        const rm = h.targetRoom;
        if (!player.sleeping || !rm || player.sleepRoom !== rm) {
          h.state = 'chase';
          h.lastSeenX = player.x;
          h.lastSeenY = player.y;
          h.loseSightTimer = 1.8;
          continue;
        }
        h.inspectWalkWatchdog += dt;
        const tx = rm.doorOutside.x;
        const ty = rm.doorOutside.y;
        const dDoor = hypot2(h.x, h.y, tx, ty);
        if (dDoor > 14 && h.inspectWalkWatchdog < 3.0) {
          moveHunterBfs(h, tx, ty, HUNTER_PATROL_SPEED * 1.35, dt, true);
        } else {
          h.angle = Math.atan2(rm.doorMid.y - h.y, rm.doorMid.x - h.x);
          if (Math.abs(rm.outDirX) > 0) h.facingX = -rm.outDirX;
          h.inspectTimer -= dt;
          const doorSc = worldToScreen(rm.doorMid.x, rm.doorMid.y, -WALL_H * 0.45);
          const dsx = doorSc.x;
          const dsy = doorSc.y;
          if (h.scratchCount === 0 && h.inspectTimer <= 0.85) {
            h.scratchCount = 1;
            rm.wasScratched = true;
            lightningFlash = 0.55;
            horrorAudio.playSfx('claw', 0.92, 1.0);
            juice.hitStop(0.028);
            juice.punch(6.0, 1, 0, 0.014);
            juice.slash(dsx, dsy, -0.35, 38, '#FDE047', 4.5, true);
            juice.burst(dsx, dsy, 12, ['#FDE047', '#FB923C', '#EF4444', '#FFFFFF'], 165, 4.2);
          } else if (h.scratchCount === 1 && h.inspectTimer <= 0.36) {
            h.scratchCount = 2;
            horrorAudio.playSfx('claw', 0.86, 0.92);
            juice.hitStop(0.026);
            juice.punch(5.5, -1, 0, 0.013);
            juice.slash(dsx, dsy, 0.32, 34, '#FB923C', 4.2, true);
            juice.burst(dsx, dsy, 10, ['#FDE047', '#FB923C', '#FFFFFF'], 150, 3.8);
          }
          if (h.inspectTimer <= 0) {
            foolCount++;
            h.state = 'retreat';
            h.retreatTimer = 3.4;
            h.retreatWpIdx = pickFarthestWaypoint(h, rm.doorOutside.x, rm.doorOutside.y);
            audio.play('coin', 0.62, 1.12);
            showBanner('✅ 装睡瞒过猛鬼！它已走远，快起床逃生', '#6EE7B7', '#10B981', 2.4);
          }
        }
        continue;
      }

      if (h.state === 'retreat') {
        h.retreatTimer -= dt;
        const wp = h.waypoints[h.retreatWpIdx] || h.waypoints[0];
        if (hypot2(h.x, h.y, wp.x, wp.y) > 12) {
          moveHunterBfs(h, wp.x, wp.y, HUNTER_RETREAT_SPEED, dt, true);
        } else {
          h.retreatWpIdx = (h.retreatWpIdx + 1) % h.waypoints.length;
        }
        if (h.retreatTimer <= 0) {
          h.state = 'patrol';
          h.wpIdx = (h.retreatWpIdx + 1) % h.waypoints.length;
        }
        continue;
      }

      // Line-of-Sight check against awake player across thin brick walls!
      let canSeePlayer = false;
      if (!player.sleeping && player.invulnTimer <= 0 && distToPlayer <= VISION_RANGE) {
        const toPlayerAng = Math.atan2(player.y - h.y, player.x - h.x);
        const diff = Math.abs(angleDiff(h.angle, toPlayerAng));
        const sixthSense = distToPlayer <= 36;
        if ((diff <= VISION_HALF_ANGLE || sixthSense) && hasLineOfSight(h.x, h.y, player.x, player.y)) {
          canSeePlayer = true;
        }
      }

      if (canSeePlayer) {
        if (h.state !== 'chase') {
          h.state = 'chase';
          h.alertPop = 1.0;
          lightningFlash = 0.72;
          vibrateShortSafe();
          horrorAudio.playSfx('spot', 0.94, 1.0);
          juice.punch(7.0, 0, 1, 0.016);
          showBanner(`🚨 【${h.name}】疾速追来！快拐弯或冲到床边装睡`, '#FCA5A5', '#DC2626', 2.4);
        }
        h.lastSeenX = player.x;
        h.lastSeenY = player.y;
        h.loseSightTimer = 2.0;
      }

      if (h.state === 'chase') {
        if (player.sleeping) {
          h.state = 'inspect_door';
          h.targetRoom = player.sleepRoom;
          h.inspectTimer = 1.05;
          h.inspectWalkWatchdog = 0;
          h.scratchCount = 0;
          continue;
        }
        anyChasing = true;
        if (!canSeePlayer) {
          h.loseSightTimer -= dt;
          if (h.loseSightTimer <= 0) {
            h.state = 'patrol';
            showBanner('😮‍💨 隔墙拐弯甩掉猛鬼了！继续搜寻逃生出口', '#FDE047', '#FACC15', 1.7);
            continue;
          }
        }
        const tx = canSeePlayer ? player.x : h.lastSeenX;
        const ty = canSeePlayer ? player.y : h.lastSeenY;
        if (hypot2(h.x, h.y, tx, ty) > 6) {
          moveHunterBfs(h, tx, ty, HUNTER_CHASE_SPEED, dt, false);
        } else if (!canSeePlayer) {
          h.loseSightTimer = Math.min(h.loseSightTimer, 0.25);
        }
      } else {
        const wp = h.waypoints[h.wpIdx];
        if (hypot2(h.x, h.y, wp.x, wp.y) <= 13) {
          h.wpIdx = (h.wpIdx + 1) % h.waypoints.length;
        } else {
          moveHunterBfs(h, wp.x, wp.y, HUNTER_PATROL_SPEED, dt, true);
        }
      }

      // Catch collision check
      if (!player.sleeping && player.invulnTimer <= 0 && hypot2(h.x, h.y, player.x, player.y) < PLAYER_R + HUNTER_R - 3) {
        if (player.hasFishShield) {
          player.hasFishShield = false;
          usedFishSlap = true;
          player.invulnTimer = 1.5;
          player.speedBoostTimer = Math.max(player.speedBoostTimer, 1.5);
          h.state = 'stunned';
          h.stunTimer = 2.8;
          vibrateShortSafe();
          audio.play('fish_slap', 0.92, 1.04);
          juice.punch(9.5, 0, -1, 0.02);
          const hSc = worldToScreen(h.x, h.y);
          juice.ring(hSc.x, hSc.y, 78, '#FACC15');
          juice.burst(hSc.x, hSc.y, 16, ['#FACC15', '#38BDF8', '#FFFFFF'], 220, 5.5);
          showBanner(`🐟 护身咸鱼反手拍晕【${h.name}】2.8秒！快冲向出口！`, '#FEF08A', '#FACC15', 2.3);
        } else {
          gameState = 'lost';
          caughtByName = h.name;
          caughtById = h.id;
          lightningFlash = 1.0;
          joy.active = false;
          vibrateShortSafe();
          horrorAudio.playSfx('spot', 0.95, 0.86);
          audio.play('fail', 0.82, 0.94);
          juice.punch(12, 0, 1, 0.026);
          const pSc = worldToScreen(player.x, player.y);
          juice.burst(pSc.x, pSc.y, 18, ['#DC2626', '#991B1B', '#FFFFFF'], 230, 6);
          return;
        }
      }
    }

    // Eerie Ghost Breath Double-Heartbeat & Distant Haunted Floor Creaks
    if (!player.sleeping && (anyChasing || minHunterDist < 230)) {
      heartbeatCooldown -= dt;
      if (heartbeatCooldown <= 0) {
        horrorAudio.playSfx('heart', anyChasing ? 0.88 : 0.62, anyChasing ? 1.18 : 0.96);
        heartbeatCooldown = anyChasing ? 0.56 : 0.92;
      }
    }
    ambientCreakCooldown -= dt;
    if (ambientCreakCooldown <= 0) {
      ambientCreakCooldown = 6.2 + Math.random() * 4.5;
      lightningFlash = Math.max(lightningFlash, 0.28);
      horrorAudio.playSfx('claw', 0.26, 0.72);
    }
  }

  function update(dt) {
    t += dt;
    if (banner.timer > 0) banner.timer = Math.max(0, banner.timer - dt);
    if (lightningFlash > 0) lightningFlash = Math.max(0, lightningFlash - dt * 2.2);
    const simDt = juice.consumeDt(dt);
    juice.update(dt);

    for (let i = 0; i < mistParticles.length; i++) {
      const mp = mistParticles[i];
      mp.x += mp.vx * simDt;
      mp.y += mp.vy * simDt;
      if (mp.x < PAD + 20) mp.x = PAD + BLD_SIZE - 25;
      if (mp.x > PAD + BLD_SIZE - 20) mp.x = PAD + 25;
      if (mp.y < PAD + 20) mp.y = PAD + BLD_SIZE - 25;
    }

    for (let i = dustPuffs.length - 1; i >= 0; i--) {
      const dp = dustPuffs[i];
      dp.life -= simDt * 2.4;
      dp.r += simDt * 8;
      if (dp.life <= 0) dustPuffs.splice(i, 1);
    }

    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      const target = rm.doorLocked ? 1 : 0;
      rm.doorAnim += (target - rm.doorAnim) * (1 - Math.exp(-16 * simDt));
    }

    if (gameState !== 'playing') return;

    if (!timerStarted && t >= 1.4) timerStarted = true;
    if (timerStarted) elapsedSec += simDt;

    if (player.speedBoostTimer > 0) player.speedBoostTimer = Math.max(0, player.speedBoostTimer - simDt);
    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - simDt);
    if (sonarTimer > 0) sonarTimer = Math.max(0, sonarTimer - simDt);

    if (!player.sleeping) {
      // 100% Manual Steering ONLY (Zero auto-pathfinding!)
      let mx = 0;
      let my = 0;
      if (joy.active && (Math.abs(joy.dx) > 0.03 || Math.abs(joy.dy) > 0.03)) {
        mx = joy.dx;
        my = joy.dy;
      }

      const len = Math.hypot(mx, my);
      if (len > 0.01) {
        if (!timerStarted) timerStarted = true;
        // Shoes grant 1.42x burst; short wake-up sprint grants 1.28x; normal base speed is slower than chasing ghost!
        const boostMult = player.speedBoostTimer > 1.0 ? 1.42 : (player.speedBoostTimer > 0 ? 1.28 : 1.0);
        const spd = PLAYER_BASE_SPEED * boostMult;
        player.vx = (mx / len) * spd;
        player.vy = (my / len) * spd;
        if (Math.abs(player.vx) > 8) player.facingX = player.vx >= 0 ? 1 : -1;
        player.runAnim += simDt * (player.speedBoostTimer > 0 ? 15 : 11);
        const prevPx = player.x;
        const prevPy = player.y;
        player.x += player.vx * simDt;
        player.y += player.vy * simDt;
        resolveCircleThinWalls(player, PLAYER_R, true);

        // AAA doorway corner-slide assist: glide smoothly past doorframe jambs instead of snagging when rushing into a room!
        const movedDist = hypot2(prevPx, prevPy, player.x, player.y);
        if (movedDist < spd * simDt * 0.65) {
          const dirX = mx / len;
          const dirY = my / len;
          for (let i = 0; i < rooms.length; i++) {
            const rm = rooms[i];
            if (rm.doorLocked) continue;
            const dDoor = hypot2(player.x, player.y, rm.doorMid.x, rm.doorMid.y);
            if (dDoor > 46) continue;
            // Check if player is pushing roughly perpendicular across this doorway plane (entering or exiting)
            const pushHorizWall = rm.doorSeg.horiz && Math.abs(dirY) > 0.35;
            const pushVertWall = !rm.doorSeg.horiz && Math.abs(dirX) > 0.35;
            if (pushVertWall && Math.abs(player.y - rm.doorMid.y) > 4) {
              const slideDir = Math.sign(rm.doorMid.y - player.y);
              player.y += slideDir * Math.min(Math.abs(rm.doorMid.y - player.y), spd * 0.85 * simDt);
              resolveCircleThinWalls(player, PLAYER_R, true);
              break;
            } else if (pushHorizWall && Math.abs(player.x - rm.doorMid.x) > 4) {
              const slideDir = Math.sign(rm.doorMid.x - player.x);
              player.x += slideDir * Math.min(Math.abs(rm.doorMid.x - player.x), spd * 0.85 * simDt);
              resolveCircleThinWalls(player, PLAYER_R, true);
              break;
            }
          }
        }
        // Subtle stealth footstep taps & crisp dust puffs behind Eggy's feet
        footstepCooldown -= simDt;
        if (footstepCooldown <= 0) {
          audio.play('click', 0.14, 0.72 + Math.random() * 0.14);
          footstepCooldown = player.speedBoostTimer > 0 ? 0.17 : 0.25;
          if (dustPuffs.length < 14) {
            dustPuffs.push({
              x: player.x - (mx / len) * 6,
              y: player.y - (my / len) * 6,
              r: player.speedBoostTimer > 0 ? 5.2 : 3.8,
              life: 1,
              boost: player.speedBoostTimer > 0,
            });
          }
        }
      } else {
        player.vx = 0;
        player.vy = 0;
        footstepCooldown = Math.min(footstepCooldown, 0.08);
      }

      revealNearbyRooms();

      // Pickup escape props inside empty rooms
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.taken) continue;
        if (hypot2(player.x, player.y, it.x, it.y) <= 28) {
          it.taken = true;
          vibrateShortSafe();
          const itSc = worldToScreen(it.x, it.y);
          if (it.kind === 'shoes') {
            player.speedBoostTimer = 4.5;
            audio.play('rocket', 0.65, 1.15);
            juice.ring(itSc.x, itSc.y, 48, '#FACC15');
            showBanner('⚡ 捡到【惊魂溜溜鞋】！移速暴增 4.5 秒，反超猛鬼！', '#FEF08A', '#FACC15', 2.2);
          } else if (it.kind === 'sonar') {
            sonarTimer = 6.5;
            audio.play('coin', 0.78, 1.24);
            juice.ring(itSc.x, itSc.y, 64, '#22D3EE');
            showBanner(`📡 灵异声呐启动！已透视全图猛鬼 6.5 秒 · 真出口在【${exitZone.label}】方向!`, '#67E8F9', '#06B6D4', 3.2);
          } else {
            player.hasFishShield = true;
            audio.play('coin', 0.75, 1.08);
            juice.ring(itSc.x, itSc.y, 50, '#38BDF8');
            showBanner('🐟 捡到【护身咸鱼】！被猛鬼抓到时自动反手拍晕它一次！', '#7DD3FC', '#38BDF8', 2.2);
          }
        }
      }

      // Check Escape Victory at Top-Right EXIT!
      if (
        player.x >= exitZone.x && player.x <= exitZone.x + exitZone.w
        && player.y >= exitZone.y && player.y <= exitZone.y + exitZone.h
      ) {
        gameState = 'won';
        joy.active = false;
        const finalSec = Math.max(0.5, Number(elapsedSec.toFixed(2)));
        if (bestTimeSec === null || finalSec < bestTimeSec) {
          bestTimeSec = finalSec;
          progress.bestDormEscapeSec = finalSec;
          brokeRecord = true;
        }
        vibrateShortSafe();
        audio.play('win', 0.85, 1.02);
        audio.play('firework', 0.65, 1.05);
        const winSc = worldToScreen(player.x, player.y);
        juice.ring(winSc.x, winSc.y, 96, '#34D399');
        juice.burst(winSc.x, winSc.y, 24, ['#34D399', '#FDE047', '#38BDF8', '#FFFFFF'], 260, 6.5);
        return;
      }
    }

    updateHunters(simDt);
    updateCamera();
  }

  function computeHudRects() {
    const safe = bridge.getSafeRect();
    const cx = viewW * 0.5;
    const btnH = 52;
    const btnY = Math.round(safe.bottom - btnH - 12);
    const symW = bridge.getSymSafeWidth(btnY + btnH * 0.5, 48);
    const btnW = Math.min(220, Math.max(168, symW));
    actionBtnRect = { x: Math.round(cx - btnW * 0.5), y: btnY, w: btnW, h: btnH };
  }

  function pointer(type, pt) {
    if (type === 'pointerdown') {
      audio.unlock();
      horrorAudio.ensureBgm(0.74);
      computeHudRects();

      if (gameState !== 'playing') {
        if (resultBtns?.btnRect && hitRect(pt, resultBtns.btnRect)) {
          audio.play('click', 0.65);
          resetRun();
        }
        return;
      }

      const bedsideRoom = findBedsideRoom();
      if ((player.sleeping || bedsideRoom) && hitRect(pt, actionBtnRect)) {
        if (player.sleeping) wakeUpFromBed();
        else if (bedsideRoom) enterBedSleep(bedsideRoom);
        return;
      }

      if (player.sleeping) {
        wakeUpFromBed();
      }

      joy.active = true;
      joy.pointerId = pt.id ?? 0;
      joy.startX = pt.x;
      joy.startY = pt.y;
      joy.curX = pt.x;
      joy.curY = pt.y;
      joy.dx = 0;
      joy.dy = 0;
      joy.moved = false;
      return;
    }

    if (type === 'pointermove') {
      if (!joy.active || (pt.id ?? 0) !== joy.pointerId) return;
      joy.curX = pt.x;
      joy.curY = pt.y;
      const rawDx = pt.x - joy.startX;
      const rawDy = pt.y - joy.startY;
      const dist = Math.hypot(rawDx, rawDy);
      if (dist > 4) {
        joy.moved = true;
        if (player.sleeping) wakeUpFromBed();
        const maxR = 34;
        const clamped = Math.min(maxR, dist);
        joy.dx = (rawDx / dist) * (clamped / maxR);
        joy.dy = (rawDy / dist) * (clamped / maxR);
      }
      return;
    }

    if (type === 'pointerup' || type === 'pointercancel') {
      if (!joy.active || (pt.id ?? 0) !== joy.pointerId) return;
      const wasTap = !joy.moved;
      joy.active = false;
      joy.dx = 0;
      joy.dy = 0;

      // Zero auto-pathfinding! Tapping a bed ONLY works when already standing right beside it!
      if (wasTap && gameState === 'playing' && !player.sleeping) {
        const wx = pt.x / WORLD_ZOOM + camX;
        const wy = (pt.y / WORLD_ZOOM + camY) / TILT_Y;
        for (let i = 0; i < rooms.length; i++) {
          const rm = rooms[i];
          if (!rm.hasBed || !rm.bed) continue;
          if (hypot2(wx, wy, rm.bed.x, rm.bed.y) <= 46) {
            if (isPlayerBesideBed(rm)) {
              enterBedSleep(rm);
            } else {
              showBanner(`🛏️ 请先拖动走到 ${rm.id}室 单人床旁边再上床！`, '#FEF08A', '#F59E0B', 1.8);
            }
            break;
          }
        }
      }
    }
  }

  function drawWorld(ctx, flicker) {
    ctx.save();
    ctx.scale(WORLD_ZOOM, WORLD_ZOOM);
    ctx.translate(-camX, -camY);

    // Viewport Frustum Bounds in World Space (culls ~70% offscreen tiles, walls, rooms & props!)
    const visMinX = camX - 88;
    const visMaxX = camX + viewW / WORLD_ZOOM + 88;
    const visMinSy = camY - 88;
    const visMaxSy = camY + viewH / WORLD_ZOOM + 88;
    const visMinY = visMinSy / TILT_Y;
    const visMaxY = visMaxSy / TILT_Y;

    const cellH = CELL * TILT_Y;
    const bldSy = toSy(PAD);
    const bldSH = BLD_SIZE * TILT_Y;

    // 0. Midnight Moonlit Dormitory Campus Courtyard Surroundings (batched single-stroke grid!)
    const yardPadX = 520;
    const yardPadY = 680;
    ctx.fillStyle = '#0D1526';
    ctx.fillRect(Math.max(PAD - yardPadX, visMinX - 24), Math.max(bldSy - yardPadY, visMinSy - 24), (visMaxX - visMinX) + 48, (visMaxSy - visMinSy) + 48);
    // Subtle midnight campus courtyard grid tiles (single batched stroke over visible region!)
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.20)';
    ctx.lineWidth = 1;
    const gridStepX = 68;
    const gridStepY = cellH;
    const gxStart = PAD - 476 + Math.max(0, Math.floor((visMinX - (PAD - 476)) / gridStepX)) * gridStepX;
    const gxEnd = Math.min(PAD + BLD_SIZE + 476, visMaxX + gridStepX);
    const gyStart = bldSy - gridStepY * 12 + Math.max(0, Math.floor((visMinSy - (bldSy - gridStepY * 12)) / gridStepY)) * gridStepY;
    const gyEnd = Math.min(bldSy + bldSH + gridStepY * 12, visMaxSy + gridStepY);
    ctx.beginPath();
    for (let gx = gxStart; gx <= gxEnd; gx += gridStepX) {
      ctx.moveTo(gx, gyStart);
      ctx.lineTo(gx, gyEnd);
    }
    for (let gy = gyStart; gy <= gyEnd; gy += gridStepY) {
      ctx.moveTo(gxStart, gy);
      ctx.lineTo(gxEnd, gy);
    }
    ctx.stroke();

    // Concrete sidewalk apron wrapping the dormitory building
    ctx.fillStyle = '#182438';
    roundRectPath(ctx, PAD - 32, bldSy - 24, BLD_SIZE + 64, bldSH + 54, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Moonlit campus courtyard landscaping (only when south/side perimeter is within frustum!)
    const southEdgeY = bldSy + bldSH + 30;
    const walkwayX = PAD + CELL * 2 + 12;
    if (visMaxSy >= southEdgeY - 24) {
      ctx.fillStyle = '#1D2C44';
      ctx.fillRect(walkwayX, southEdgeY, CELL - 24, 240);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let sySlab = southEdgeY + 28; sySlab < southEdgeY + 230; sySlab += 34) {
        ctx.moveTo(walkwayX + 2, sySlab);
        ctx.lineTo(walkwayX + CELL - 26, sySlab);
      }
      ctx.stroke();
    }

    const drawHedgeRow = (hx, hy, hw, hh) => {
      if (hx + hw < visMinX || hx > visMaxX || hy + hh < visMinSy || hy > visMaxSy) return;
      ctx.fillStyle = '#0D2329';
      roundRectPath(ctx, hx, hy + 4, hw, hh, 12);
      ctx.fill();
      ctx.fillStyle = '#14343B';
      roundRectPath(ctx, hx, hy, hw, hh - 4, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 197, 212, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(167, 243, 208, 0.08)';
      ctx.beginPath();
      for (let bx = hx + 16; bx < hx + hw - 12; bx += 26) {
        ctx.moveTo(bx + 9, hy + hh * 0.38);
        ctx.arc(bx, hy + hh * 0.38, 9, 0, Math.PI * 2);
      }
      ctx.fill();
    };
    drawHedgeRow(PAD - 24, southEdgeY + 14, CELL * 2 + 18, 28);
    drawHedgeRow(walkwayX + CELL - 12, southEdgeY + 14, BLD_SIZE - (walkwayX - PAD) - CELL + 36, 28);
    drawHedgeRow(PAD - 68, bldSy + 20, 26, bldSH - 20);
    drawHedgeRow(PAD + BLD_SIZE + 42, bldSy + 20, 26, bldSH - 20);

    // Subtle moonlit wrought-iron courtyard fence along the south lawn edge
    const fenceY = southEdgeY + 86;
    if (visMaxSy >= fenceY - 24 && visMinSy <= fenceY + 24) {
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.34)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(PAD - 140, fenceY);
      ctx.lineTo(walkwayX - 8, fenceY);
      ctx.moveTo(walkwayX + CELL - 16, fenceY);
      ctx.lineTo(PAD + BLD_SIZE + 140, fenceY);
      ctx.stroke();
      ctx.fillStyle = '#334155';
      for (let fx = PAD - 120; fx <= PAD + BLD_SIZE + 120; fx += 44) {
        if (fx > walkwayX - 10 && fx < walkwayX + CELL - 14) continue;
        ctx.fillRect(fx - 2.5, fenceY - 8, 5, 13);
      }
    }

    // 3D Foundation Slab & Outer Shadow under the Tilted Dormitory Building
    ctx.fillStyle = 'rgba(4, 7, 16, 0.64)';
    roundRectPath(ctx, PAD - 7, bldSy - WALL_H + 5, BLD_SIZE + 16, bldSH + WALL_H + 12, 9);
    ctx.fill();
    ctx.fillStyle = '#141E30';
    ctx.fillRect(PAD - 4, bldSy + bldSH, BLD_SIZE + 8, 10);

    // =========================================================================
    // PASS 1: HIGH-ALTITUDE 30° OBLIQUE FORESHORTENED GROUND PLANE (FRUSTUM-CULLED!)
    // =========================================================================
    const rStart = clamp(Math.floor((visMinY - PAD) / CELL), 0, GRID_N - 1);
    const rEnd = clamp(Math.floor((visMaxY - PAD) / CELL), 0, GRID_N - 1);
    const cStart = clamp(Math.floor((visMinX - PAD) / CELL), 0, GRID_N - 1);
    const cEnd = clamp(Math.floor((visMaxX - PAD) / CELL), 0, GRID_N - 1);

    // 1A. Clean Cold-Moonlit Dormitory Corridor Checkerboard Tile Floor (ONLY visible cells!)
    for (let r = rStart; r <= rEnd; r++) {
      const ty = toSy(PAD + r * CELL);
      const rowOff = r * GRID_N;
      for (let c = cStart; c <= cEnd; c++) {
        if (roomCellOwner[rowOff + c]) continue;
        const tx = PAD + c * CELL;
        const isExplored = explored[rowOff + c] === 1;
        const checker = (c + r) % 2 === 0;
        ctx.fillStyle = isExplored
          ? (checker ? '#253957' : '#20324C')
          : (checker ? '#182438' : '#141F30');
        ctx.fillRect(tx, ty, CELL, cellH + 0.6);
        ctx.strokeStyle = isExplored ? '#142034' : '#0E1726';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx, ty, CELL, cellH);

        // Subtle pale moonlight window shafts across select explored corridor rows
        if (isExplored && (r === 2 || r === 6 || r === 10) && (c === 3 || c === 6 || c === 9)) {
          ctx.fillStyle = 'rgba(186, 230, 253, 0.065)';
          ctx.beginPath();
          ctx.moveTo(tx + 8, ty + 2);
          ctx.lineTo(tx + 44, ty + 2);
          ctx.lineTo(tx + 64, ty + cellH - 2);
          ctx.lineTo(tx + 28, ty + cellH - 2);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // 1B. 4 Outer Corner Emergency Exit Alcoves (Frustum-culled!)
    const exitPulse = 0.62 + Math.sin(t * 5) * 0.30;
    for (let i = 0; i < exitAlcoves.length; i++) {
      const alc = exitAlcoves[i];
      if (alc.x + alc.w < visMinX || alc.x > visMaxX || alc.y + alc.h < visMinY || alc.y > visMaxY) continue;
      const exSy = toSy(alc.y);
      const exSH = alc.h * TILT_Y;
      if (!alc.discovered) {
        ctx.fillStyle = 'rgba(30, 41, 59, 0.55)';
        roundRectPath(ctx, alc.x, exSy, alc.w, exSH, 7);
        ctx.fill();
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        fillFittedText(ctx, '❓安全门', alc.cx, exSy + exSH * 0.52, alc.w - 6, 10.2, {
          weight: 900,
          color: '#94A3B8',
          strokeColor: '#0F172A',
          strokeWidth: 2.5,
        });
      } else if (alc.isTrueExit) {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.30)';
        roundRectPath(ctx, alc.x, exSy, alc.w, exSH, 7);
        ctx.fill();
        ctx.strokeStyle = `rgba(52, 211, 153, ${exitPulse})`;
        ctx.lineWidth = 2.6;
        ctx.stroke();
        fillFittedText(ctx, '🚪 EXIT', alc.cx, exSy + exSH * 0.35, alc.w - 6, 11.8, {
          weight: 900,
          color: '#A7F3D0',
          strokeColor: '#022C22',
          strokeWidth: 3.2,
        });
        fillFittedText(ctx, '逃生出口', alc.cx, exSy + exSH * 0.72, alc.w - 6, 10.2, {
          weight: 900,
          color: '#6EE7B7',
          strokeColor: '#022C22',
          strokeWidth: 2.8,
        });
      } else {
        // Barricaded Sealed Emergency Door
        ctx.fillStyle = 'rgba(51, 65, 85, 0.42)';
        roundRectPath(ctx, alc.x, exSy, alc.w, exSH, 7);
        ctx.fill();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.48)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(alc.x + 8, exSy + 8);
        ctx.lineTo(alc.x + alc.w - 8, exSy + exSH - 8);
        ctx.moveTo(alc.x + alc.w - 8, exSy + 8);
        ctx.lineTo(alc.x + 8, exSy + exSH - 8);
        ctx.stroke();
        fillFittedText(ctx, '已封死', alc.cx, exSy + exSH * 0.52, alc.w - 6, 10.5, {
          weight: 900,
          color: '#FCA5A5',
          strokeColor: '#1E1B24',
          strokeWidth: 2.8,
        });
      }
    }

    // 1C. Furnished 2x2 Dormitory Room Floors (Frustum-culled + single batched plank stroke!)
    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      if (rm.x + rm.w < visMinX || rm.x > visMaxX || rm.y + rm.h < visMinY || rm.y > visMaxY) continue;
      const sleepingHere = player.sleeping && player.sleepRoom === rm;
      const rSy = toSy(rm.y);
      const rSH = rm.h * TILT_Y;

      if (!rm.discovered) {
        ctx.fillStyle = '#1B273B';
        ctx.fillRect(rm.x, rSy, rm.w, rSH + 0.6);
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let py = rSy + 13; py < rSy + rSH; py += 13) {
          ctx.moveTo(rm.x + 4, py);
          ctx.lineTo(rm.x + rm.w - 4, py);
        }
        ctx.stroke();
      } else if (rm.hasBed) {
        ctx.fillStyle = sleepingHere ? '#473324' : '#573E2B';
        ctx.fillRect(rm.x, rSy, rm.w, rSH + 0.6);
        ctx.strokeStyle = 'rgba(36, 20, 10, 0.40)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let py = rSy + 12; py < rSy + rSH; py += 12) {
          ctx.moveTo(rm.x + 3, py);
          ctx.lineTo(rm.x + rm.w - 3, py);
        }
        ctx.stroke();
        // Room-bounded warm tungsten glow
        ctx.fillStyle = sleepingHere ? 'rgba(251, 191, 36, 0.09)' : 'rgba(251, 191, 36, 0.14)';
        roundRectPath(ctx, rm.x + 4, rSy + 4, rm.w - 8, rSH - 8, 5);
        ctx.fill();
        const lampGx = clamp(rm.desk.x + 20, rm.x + 24, rm.x + rm.w - 24);
        const lampGy = clamp(toSy(rm.desk.y) + 8, rSy + 20, rSy + rSH - 20);
        ctx.fillStyle = sleepingHere ? 'rgba(254, 240, 138, 0.08)' : 'rgba(254, 240, 138, 0.15)';
        ctx.beginPath();
        ctx.ellipse(lampGx, lampGy, 26, 20, 0, 0, Math.PI * 2);
        ctx.fill();

        // Cozy amber-terracotta dorm bedside rug
        ctx.fillStyle = sleepingHere ? 'rgba(56, 189, 248, 0.20)' : 'rgba(245, 158, 11, 0.24)';
        roundRectPath(ctx, rm.x + rm.w * 0.5 - 18, rSy + rSH * 0.5 - 12, 42, 36, 6);
        ctx.fill();
        ctx.strokeStyle = sleepingHere ? 'rgba(125, 211, 252, 0.32)' : 'rgba(253, 224, 71, 0.30)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        drawCobweb(ctx, rm.x + 5, rm.y + 5, 15, 1, 1);
      } else {
        // Clean Haunted Cold Teal-Slate Empty Supply Dormitory Room
        ctx.fillStyle = '#1B3140';
        ctx.fillRect(rm.x, rSy, rm.w, rSH + 0.6);
        ctx.strokeStyle = 'rgba(10, 24, 34, 0.48)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let py = rSy + 12; py < rSy + rSH; py += 12) {
          ctx.moveTo(rm.x + 3, py);
          ctx.lineTo(rm.x + rm.w - 3, py);
        }
        ctx.stroke();
        drawCobweb(ctx, rm.x + 5, rm.y + 5, 20, 1, 1);
        drawCobweb(ctx, rm.x + rm.w - 5, rm.y + rm.h - 5, 16, -1, -1);
      }

      // Subtle Doorway Light Spill for instant entrance readability
      if (!rm.doorLocked) {
        const dmX = rm.doorMid.x;
        const dmSy = toSy(rm.doorMid.y);
        ctx.fillStyle = (rm.discovered && rm.hasBed)
          ? 'rgba(251, 191, 36, 0.22)'
          : 'rgba(148, 163, 184, 0.16)';
        if (rm.doorSeg.horiz) {
          roundRectPath(ctx, dmX - 16, dmSy - 7, 32, 14, 4);
        } else {
          roundRectPath(ctx, dmX - 9, dmSy - 14, 18, 28, 4);
        }
        ctx.fill();
      }
    }

    // 1D. Subtle Sprint Dust Puffs on the Floor behind Eggy's Feet
    for (let i = 0; i < dustPuffs.length; i++) {
      const dp = dustPuffs[i];
      ctx.fillStyle = dp.boost
        ? `rgba(253, 224, 71, ${(dp.life * 0.36).toFixed(3)})`
        : `rgba(203, 213, 225, ${(dp.life * 0.28).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(dp.x, toSy(dp.y) + 2, dp.r, dp.r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const isHunterPerceived = (h) => {
      if (sonarTimer > 0 || h.state === 'chase' || h.state === 'inspect_door') return true;
      const d = hypot2(h.x, h.y, player.x, player.y);
      if (d <= 125) return true;
      return d <= 220 && hasLineOfSight(player.x, player.y, h.x, h.y);
    };

    // 1E. Shorter Raycast-Occluded Crimson Vision Cones (10 rays, frustum-culled!)
    for (let i = 0; i < hunters.length; i++) {
      const h = hunters[i];
      if (h.state === 'stunned' || h.state === 'retreat' || !isHunterPerceived(h)) continue;
      if (h.x + VISION_RANGE < visMinX || h.x - VISION_RANGE > visMaxX || h.y + VISION_RANGE < visMinY || h.y - VISION_RANGE > visMaxY) continue;
      const rays = 10;
      ctx.fillStyle = h.state === 'chase' ? 'rgba(239, 68, 68, 0.25)' : 'rgba(220, 38, 38, 0.15)';
      ctx.beginPath();
      ctx.moveTo(h.x, toSy(h.y));
      for (let s = 0; s <= rays; s++) {
        const a = h.angle - VISION_HALF_ANGLE + (s / rays) * (VISION_HALF_ANGLE * 2);
        const hit = castVisionRay(h.x, h.y, a, VISION_RANGE);
        ctx.lineTo(hit.x, toSy(hit.y));
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = h.state === 'chase' ? 'rgba(248, 113, 113, 0.55)' : 'rgba(248, 113, 113, 0.30)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    // =========================================================================
    // PASS 2: ZERO-CLOSURE POOLED PAINTER'S ALGORITHM 2.5D SOLIDS (FRUSTUM-CULLED!)
    // =========================================================================
    solidCount = 0;

    // 2A. 3D Extruded Brick Walls (Frustum-culled!)
    for (let i = 0; i < wallSegments.length; i++) {
      const seg = wallSegments[i];
      const maxX = seg.x1 > seg.x2 ? seg.x1 : seg.x2;
      const minX = seg.x1 < seg.x2 ? seg.x1 : seg.x2;
      const maxY = seg.y1 > seg.y2 ? seg.y1 : seg.y2;
      const minY = seg.y1 < seg.y2 ? seg.y1 : seg.y2;
      if (maxX < visMinX || minX > visMaxX || maxY < visMinY || minY > visMaxY) continue;
      pushSolid(seg.horiz ? seg.y1 : maxY - 2, 0, seg);
    }

    // 2B. 3D Extruded Iron Doors, 3D Desks + Brass Lamps, and 3D Beds (Frustum-culled!)
    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      if (rm.x + rm.w < visMinX || rm.x > visMaxX || rm.y + rm.h < visMinY || rm.y > visMaxY) continue;
      const dSeg = rm.doorSeg;
      pushSolid(dSeg.horiz ? dSeg.y1 + 0.1 : Math.max(dSeg.y1, dSeg.y2) - 1.5, 1, rm);

      if (rm.discovered && rm.hasBed) {
        pushSolid(rm.desk.y + 10, 2, rm);
        if (rm.bed) {
          pushSolid(rm.bed.y - 14, 3, rm);
        }
      }
    }

    // 2C. Pickup Escape Props inside Empty Rooms (Frustum-culled!)
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.taken) continue;
      if (it.room && !it.room.discovered) continue;
      if (it.x < visMinX || it.x > visMaxX || it.y < visMinY || it.y > visMaxY) continue;
      pushSolid(it.y, 4, it, i);
    }

    // 2D. Nimble Upright Eggy Protagonist
    if (!player.sleeping) {
      pushSolid(player.y, 5, player);
    }

    // 2E. Imposing Upright Fierce Ghosts (Frustum-culled + fog-hidden!)
    for (let i = 0; i < hunters.length; i++) {
      const h = hunters[i];
      if (!isHunterPerceived(h)) continue;
      if (h.x < visMinX || h.x > visMaxX || h.y < visMinY || h.y > visMaxY) continue;
      pushSolid(h.y, 6, h, i);
    }

    // Insertion sort on small active visible list (~35 items, zero array splice/slice GC!)
    for (let i = 1; i < solidCount; i++) {
      const cur = solidPool[i];
      const curY = cur.sortY;
      let j = i - 1;
      while (j >= 0 && solidPool[j].sortY > curY) {
        solidPool[j + 1] = solidPool[j];
        j--;
      }
      solidPool[j + 1] = cur;
    }

    for (let i = 0; i < solidCount; i++) {
      const s = solidPool[i];
      switch (s.kind) {
        case 0:
          drawBrickWall25D(ctx, s.ref, WALL_THICK);
          break;
        case 1:
          drawDormIronDoor25D(ctx, s.ref);
          break;
        case 2:
          drawDormDesk25D(ctx, s.ref.desk.x, s.ref.desk.y);
          break;
        case 3: {
          const rm = s.ref;
          const sleepingHere = player.sleeping && player.sleepRoom === rm;
          const besideHere = !player.sleeping && isPlayerBesideBed(rm);
          drawDormBed25D(ctx, rm.bed, rm, sleepingHere, besideHere, t, assets);
          break;
        }
        case 4: {
          const it = s.ref;
          const isy = toSy(it.y);
          const bob = Math.sin(t * 5 + s.idx) * 2.5;
          ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
          ctx.beginPath();
          ctx.ellipse(it.x, isy + 3, 13, 5.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = it.kind === 'fish'
            ? 'rgba(56, 189, 248, 0.24)'
            : (it.kind === 'sonar' ? 'rgba(34, 211, 238, 0.28)' : 'rgba(250, 204, 21, 0.24)');
          ctx.beginPath();
          ctx.arc(it.x, isy - 7 + bob, 16, 0, Math.PI * 2);
          ctx.fill();
          if (it.kind === 'fish') {
            drawSprite(ctx, assets.getProp('prop_fish'), it.x, isy - 7 + bob, 28, 28);
            fillFittedText(ctx, '护身咸鱼', it.x, isy + 13, 56, 9.6, {
              weight: 900,
              color: '#7DD3FC',
              strokeColor: '#0F172A',
              strokeWidth: 2.5,
            });
          } else if (it.kind === 'sonar') {
            fillFittedText(ctx, '📡', it.x, isy - 7 + bob, 24, 17.0, { weight: 900, color: '#67E8F9' });
            fillFittedText(ctx, '灵异声呐', it.x, isy + 13, 56, 9.6, {
              weight: 900,
              color: '#67E8F9',
              strokeColor: '#0F172A',
              strokeWidth: 2.5,
            });
          } else {
            fillFittedText(ctx, '⚡', it.x, isy - 7 + bob, 24, 17.5, { weight: 900, color: '#FDE047' });
            fillFittedText(ctx, '疾跑鞋', it.x, isy + 13, 52, 9.6, {
              weight: 900,
              color: '#FDE047',
              strokeColor: '#0F172A',
              strokeWidth: 2.5,
            });
          }
          break;
        }
        case 5: {
          const psy = toSy(player.y);
          const eggyPose = Math.hypot(player.vx, player.vy) > 12
            ? ['red', ['run1', 'run2', 'run3'][Math.floor(player.runAnim) % 3]]
            : ['yellow', 'std'];
          ctx.fillStyle = 'rgba(4, 8, 18, 0.44)';
          ctx.beginPath();
          ctx.ellipse(player.x, psy + 2, 11, 5.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = player.speedBoostTimer > 0 ? 'rgba(250, 204, 21, 0.30)' : 'rgba(254, 240, 138, 0.20)';
          ctx.beginPath();
          ctx.ellipse(player.x, psy + 1.5, 13.5, 6.8, 0, 0, Math.PI * 2);
          ctx.fill();
          if (player.hasFishShield) {
            ctx.strokeStyle = '#38BDF8';
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.ellipse(player.x, psy + 1.5, 18 + Math.sin(t * 7) * 1.8, 9.5, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          drawSprite(ctx, assets.getEggy(eggyPose[0], eggyPose[1]), player.x, psy + 3, 32, 32, {
            flipX: player.facingX < 0,
            anchorY: 0.86,
          });
          break;
        }
        case 6: {
          const h = s.ref;
          const hsy = toSy(h.y);
          for (let tr = 0; tr < h.trail.length; tr++) {
            const ghost = h.trail[tr];
            drawSprite(ctx, assets.getHunter(h.id), ghost.x, toSy(ghost.y) + 4, 44, 44, {
              flipX: ghost.flipX,
              alpha: ghost.life * 0.65,
              anchorY: 0.85,
            });
          }
          ctx.fillStyle = 'rgba(4, 6, 14, 0.48)';
          ctx.beginPath();
          ctx.ellipse(h.x, hsy + 3, 16, 7.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = h.state === 'chase' ? 'rgba(239, 68, 68, 0.30)' : 'rgba(185, 28, 28, 0.18)';
          ctx.beginPath();
          ctx.ellipse(h.x, hsy + 2, 19 + Math.sin(t * 7 + s.idx) * 2.0, 9.5, 0, 0, Math.PI * 2);
          ctx.fill();

          drawSprite(ctx, assets.getHunter(h.id), h.x, hsy + 4, 48, 48, {
            flipX: h.facingX < 0,
            rot: h.state === 'stunned' ? t * 8 : Math.sin(t * 6 + s.idx) * 0.06,
            anchorY: 0.85,
          });

          const eyeDir = h.facingX < 0 ? -1 : 1;
          ctx.fillStyle = h.state === 'stunned' ? '#FDE047' : '#FF1E42';
          ctx.beginPath();
          ctx.arc(h.x + eyeDir * 2.5 - 3.2, hsy - 23, 2.2, 0, Math.PI * 2);
          ctx.arc(h.x + eyeDir * 2.5 + 2.6, hsy - 23, 2.2, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
      }
    }

    // =========================================================================
    // PASS 3: TOP ROOF CORNICE CAPS, DOOR SPARKS & ROOM SIGNBOARDS (FRUSTUM-CULLED!)
    // =========================================================================
    for (let i = 0; i < pillarPoints.length; i++) {
      const p = pillarPoints[i];
      if (p.x < visMinX || p.x > visMaxX || p.y < visMinY || p.y > visMaxY) continue;
      const py = toSy(p.y) - WALL_H;
      ctx.fillStyle = '#52688A';
      roundRectPath(ctx, p.x - 4.2, py - 3.2, 8.4, 8.4, 2.0);
      ctx.fill();
      ctx.fillStyle = '#9BB1D1';
      roundRectPath(ctx, p.x - 4.0, py - 4.2, 8.0, 7.6, 2.0);
      ctx.fill();
    }

    // Crisp Room Signboards (mounted neatly along each room's north cornice — Frustum-culled!)
    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      if (rm.x + rm.w < visMinX || rm.x > visMaxX || rm.y + rm.h < visMinY || rm.y > visMaxY) continue;
      const sleepingHere = player.sleeping && player.sleepRoom === rm;
      const rSy = toSy(rm.y);
      const rSH = rm.h * TILT_Y;
      if (!rm.discovered) {
        fillFittedText(ctx, `? ${rm.id}寝室`, rm.x + rm.w * 0.5, rSy + rSH * 0.44, rm.w - 16, 12.5, {
          weight: 900,
          color: '#CBD5E1',
          strokeColor: '#0F172A',
          strokeWidth: 3,
        });
        fillFittedText(ctx, '走近门口探看', rm.x + rm.w * 0.5, rSy + rSH * 0.64, rm.w - 16, 9.8, {
          weight: 800,
          color: '#94A3B8',
        });
      } else if (rm.hasBed) {
        fillFittedText(
          ctx,
          sleepingHere ? `🔒 ${rm.id}室 · 装睡中` : `🛏️ ${rm.id}室 · 有床安全房`,
          rm.x + rm.w * 0.5,
          rSy - WALL_H - 8,
          rm.w - 6,
          10.6,
          {
            weight: 900,
            color: sleepingHere ? '#BAE6FD' : '#FEF08A',
            strokeColor: '#1E120A',
            strokeWidth: 3.0,
          },
        );
      } else {
        const hasLoot = !!(rm.loot && !rm.loot.taken);
        fillFittedText(ctx, hasLoot ? `⚡ ${rm.id}室 · 无床有道具` : `🕯️ ${rm.id}室 · 空房无床`, rm.x + rm.w * 0.5, rSy - WALL_H - 8, rm.w - 6, 10.4, {
          weight: 900,
          color: hasLoot ? '#FDE047' : '#FCA5A5',
          strokeColor: '#0F172A',
          strokeWidth: 3.0,
        });
      }
    }

    // Floating Ghost State Tags & Clean Metallic Door-Bang Sparks (NO confusing circle on doors!)
    for (let i = 0; i < hunters.length; i++) {
      const h = hunters[i];
      if (!isHunterPerceived(h)) continue;
      if (h.x < visMinX || h.x > visMaxX || h.y < visMinY || h.y > visMaxY) continue;
      const hsy = toSy(h.y);
      if (
        h.state === 'inspect_door'
        && h.inspectTimer > 0
        && h.targetRoom
        && hypot2(h.x, h.y, h.targetRoom.doorOutside.x, h.targetRoom.doorOutside.y) <= 24
      ) {
        const dm = h.targetRoom.doorMid;
        const dsy = toSy(dm.y) - WALL_H * 0.45;
        if (Math.sin(t * 28 + i) > 0.25) {
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 1.6;
          for (let sp = 0; sp < 3; sp++) {
            const ang = (sp * 2.05) + (t * 9);
            const r1 = 3;
            const r2 = 9 + (sp % 2) * 4;
            ctx.beginPath();
            ctx.moveTo(dm.x + Math.cos(ang) * r1, dsy + Math.sin(ang) * r1);
            ctx.lineTo(dm.x + Math.cos(ang) * r2, dsy + Math.sin(ang) * r2);
            ctx.stroke();
          }
        }
      }

      const tag = h.state === 'stunned'
        ? '💫 拍晕中!'
        : (h.state === 'inspect_door'
          ? `🚪 查房 ${Math.max(0, h.inspectTimer).toFixed(1)}s`
          : (h.state === 'chase' ? `🚨 ${h.name}·追击!` : (h.state === 'retreat' ? '离开中…' : `👁️ ${h.name}`)));
      drawBadge(ctx, h.x, hsy - 46, tag, {
        bg: h.state === 'chase'
          ? 'rgba(153, 27, 27, 0.95)'
          : (h.state === 'inspect_door' ? 'rgba(146, 64, 14, 0.95)' : 'rgba(15, 23, 42, 0.90)'),
        color: h.state === 'chase' || h.state === 'inspect_door' ? '#FEF08A' : '#FCA5A5',
        border: h.state === 'chase' ? '#EF4444' : (h.state === 'inspect_door' ? '#F59E0B' : '#7F1D1D'),
        fontSize: 9.8,
        padX: 6,
        h: 18,
        maxWidth: 112,
        noClamp: true,
      });
    }

    // Subtle Drifting Pale Moonlight Mist (Frustum-culled!)
    for (let i = 0; i < mistParticles.length; i++) {
      const mp = mistParticles[i];
      if (mp.x + mp.r < visMinX || mp.x - mp.r > visMaxX || mp.y + mp.r < visMinY || mp.y - mp.r > visMaxY) continue;
      const a = 0.035 + Math.sin(t * 1.4 + mp.phase) * 0.015;
      ctx.fillStyle = `rgba(186, 230, 253, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mp.x, toSy(mp.y) - 8, mp.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Clear Cold-Moonlight Horror Atmosphere Overlay (NO heavy dark shroud!).
   * Keeps the entire dormitory crystal-clear while adding crimson heartbeat edge pulse & thunder flash!
   */
  function drawHorrorAtmosphereFrame(ctx, w, h) {
    ctx.save();
    ctx.strokeStyle = 'rgba(8, 13, 26, 0.20)';
    ctx.lineWidth = 16;
    ctx.strokeRect(0, 0, w, h);

    let minD = Infinity;
    let chasing = false;
    for (let i = 0; i < hunters.length; i++) {
      const d = hypot2(hunters[i].x, hunters[i].y, player.x, player.y);
      if (d < minD) minD = d;
      if (hunters[i].state === 'chase') chasing = true;
    }
    if (!player.sleeping && (chasing || minD < 210)) {
      const intensity = chasing ? (0.34 + Math.abs(Math.sin(t * 7)) * 0.22) : clamp((210 - minD) / 210, 0, 1) * 0.24;
      ctx.strokeStyle = `rgba(220, 38, 38, ${intensity.toFixed(3)})`;
      ctx.lineWidth = 22;
      ctx.strokeRect(0, 0, w, h);
    }

    if (lightningFlash > 0.05) {
      ctx.fillStyle = `rgba(186, 230, 253, ${(lightningFlash * 0.14).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  /**
   * 13x13 Fog-of-War Architectural Blueprint Minimap (ZERO red ghost dots!).
   * - Always shows faint cached blueprint outlines for rooms & corridors
   * - Unexplored tiles stay shrouded in fog (ZERO ghost or exit spoilers!)
   * - Explored tiles brighten; discovered rooms show gold (bed) or muted slate (empty/checked)
   * - ZERO red ghost dots ever! Only a rare cyan sonar radar pulse briefly appears while Spirit Sonar is active!
   */
  function drawThinWallMinimap(ctx, safe) {
    const cell = 6.8;
    const mapSz = Math.round(GRID_N * cell); // 88x88
    const mx = Math.round(safe.right - mapSz - 10);
    const my = Math.round(safe.top + 42);
    const scale = mapSz / BLD_SIZE;

    // Pre-render static architectural blueprint wall strokes once per run onto an offscreen canvas!
    if (!minimapWallCache && typeof document !== 'undefined' && document.createElement) {
      const oc = document.createElement('canvas');
      oc.width = mapSz;
      oc.height = mapSz;
      const octx = oc.getContext('2d');
      octx.strokeStyle = 'rgba(148, 163, 184, 0.48)';
      octx.lineWidth = 1.0;
      octx.beginPath();
      for (let i = 0; i < wallSegments.length; i++) {
        const s = wallSegments[i];
        octx.moveTo((s.x1 - PAD) * scale, (s.y1 - PAD) * scale);
        octx.lineTo((s.x2 - PAD) * scale, (s.y2 - PAD) * scale);
      }
      octx.stroke();
      minimapWallCache = oc;
    }

    ctx.save();
    // Outer sleek slate frame
    ctx.fillStyle = 'rgba(8, 13, 24, 0.92)';
    roundRectPath(ctx, mx - 4, my - 4, mapSz + 8, mapSz + 8, 8);
    ctx.fill();
    ctx.strokeStyle = sonarTimer > 0 ? 'rgba(34, 211, 238, 0.78)' : 'rgba(148, 163, 184, 0.42)';
    ctx.lineWidth = sonarTimer > 0 ? 1.6 : 1.2;
    ctx.stroke();

    // 1. Dark Fog Base (Unexplored areas)
    ctx.fillStyle = '#0A101E';
    ctx.fillRect(mx, my, mapSz, mapSz);

    // 2. Illuminated Explored Corridor Cells (Fog cleared where Eggy has walked!)
    ctx.fillStyle = '#243957';
    for (let r = 0; r < GRID_N; r++) {
      const rowOff = r * GRID_N;
      const ry = my + r * cell;
      for (let c = 0; c < GRID_N; c++) {
        if (explored[rowOff + c] === 1 && !roomCellOwner[rowOff + c]) {
          ctx.fillRect(mx + c * cell, ry, cell + 0.3, cell + 0.3);
        }
      }
    }

    // 3. Room Blueprint Boxes: Undiscovered = faint shadowed outline; Discovered = gold (bed) vs slate (empty/checked)
    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      const rx = mx + rm.c0 * cell;
      const ry = my + rm.r0 * cell;
      const rw = (rm.c1 - rm.c0 + 1) * cell;
      const rh = (rm.r1 - rm.r0 + 1) * cell;
      if (!rm.discovered) {
        ctx.fillStyle = 'rgba(22, 33, 52, 0.78)';
        ctx.fillRect(rx, ry, rw, rh);
      } else if (rm.hasBed) {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.80)';
        ctx.fillRect(rx, ry, rw, rh);
      } else {
        ctx.fillStyle = 'rgba(71, 85, 105, 0.68)';
        ctx.fillRect(rx, ry, rw, rh);
      }
    }

    // 4. Discovered Exit Alcoves ONLY (Zero spoilers for undiscovered corners!)
    for (let i = 0; i < exitAlcoves.length; i++) {
      const alc = exitAlcoves[i];
      if (!alc.discovered) continue;
      const ax = mx + alc.c * cell;
      const ay = my + alc.r * cell;
      if (alc.isTrueExit) {
        ctx.fillStyle = '#10B981';
        ctx.fillRect(ax, ay, cell, cell);
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(ax + cell * 0.5, ay + cell * 0.5, 3.6 + Math.sin(t * 6) * 1.2, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.72)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(ax + 1.5, ay + 1.5);
        ctx.lineTo(ax + cell - 1.5, ay + cell - 1.5);
        ctx.moveTo(ax + cell - 1.5, ay + 1.5);
        ctx.lineTo(ax + 1.5, ay + cell - 1.5);
        ctx.stroke();
      }
    }

    // 5. Cached Blueprint Architectural Wall Outlines (1 drawImage instead of 105 strokes/frame!)
    if (minimapWallCache) {
      ctx.drawImage(minimapWallCache, mx, my);
    }

    // 6. Spirit Sonar Radar Sweep + Subtle Cyan Echo Ring ONLY while Spirit Sonar prop is active (ZERO red ghost dots!)
    if (sonarTimer > 0) {
      const px = mx + (player.x - PAD) * scale;
      const py = my + (player.y - PAD) * scale;
      const sweepR = ((t * 54) % (mapSz * 0.85));
      ctx.strokeStyle = `rgba(34, 211, 238, ${(1 - sweepR / (mapSz * 0.85)) * 0.65})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(px, py, sweepR, 0, Math.PI * 2);
      ctx.stroke();

      const ex = mx + (exitZone.cx - PAD) * scale;
      const ey = my + (exitZone.cy - PAD) * scale;
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ex, ey, 3.2 + Math.sin(t * 9) * 1.4, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle cyan sonar wave echo (NEVER a red dot!)
      const echoR = 2.2 + ((t * 6) % 2.4);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < hunters.length; i++) {
        const hu = hunters[i];
        ctx.beginPath();
        ctx.arc(mx + (hu.x - PAD) * scale, my + (hu.y - PAD) * scale, echoR, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 7. Eggy Position Beacon (Always crisp & centered at game start!)
    const pMx = mx + (player.x - PAD) * scale;
    const pMy = my + (player.y - PAD) * scale;
    ctx.fillStyle = 'rgba(253, 224, 71, 0.34)';
    ctx.beginPath();
    ctx.arc(pMx, pMy, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(pMx, pMy, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Off-screen Danger Alerts ONLY when a ghost is actively chasing Eggy (ZERO fog spoilers!).
   */
  function drawOffscreenGhostArrows(ctx, w, h, safe) {
    const minX = safe.left + 32;
    const maxX = safe.right - 32;
    const minY = safe.top + 88;
    const maxY = safe.bottom - 56;
    const midX = w * 0.5;
    const midY = (minY + maxY) * 0.5;

    for (let i = 0; i < hunters.length; i++) {
      const hu = hunters[i];
      if (hu.state !== 'chase') continue;
      const hPt = worldToScreen(hu.x, hu.y);
      const sx = hPt.x;
      const sy = hPt.y;
      const onScreen = sx >= safe.left + 8 && sx <= safe.right - 8 && sy >= safe.top + 42 && sy <= safe.bottom - 28;
      if (onScreen) continue;

      const dist = hypot2(hu.x, hu.y, player.x, player.y);
      const isChase = true;

      const ang = Math.atan2(sy - midY, sx - midX);
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      let tEdge = 1e9;
      if (cos > 0.001) tEdge = Math.min(tEdge, (maxX - midX) / cos);
      else if (cos < -0.001) tEdge = Math.min(tEdge, (minX - midX) / cos);
      if (sin > 0.001) tEdge = Math.min(tEdge, (maxY - midY) / sin);
      else if (sin < -0.001) tEdge = Math.min(tEdge, (minY - midY) / sin);

      let ax = clamp(midX + cos * tEdge, minX, maxX);
      let ay = clamp(midY + sin * tEdge, minY, maxY);
      // Keep clear of top-right 88x88 Fog-of-War minimap
      if (ax > safe.right - 112 && ay < safe.top + 142) {
        ay = safe.top + 148;
      }

      const meters = Math.max(1, Math.round(dist / 28));
      const pulse = 0.78 + Math.sin(t * 11 + i) * 0.22;

      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(3, -8);
      ctx.lineTo(3, 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      const bx = clamp(ax - cos * 22, safe.left + 44, safe.right - 44);
      const by = clamp(ay - sin * 18, safe.top + 88, safe.bottom - 56);
      drawBadge(ctx, bx, by, `🚨 ${meters}m`, {
        bg: 'rgba(153, 27, 27, 0.94)',
        color: '#FEF08A',
        border: '#EF4444',
        fontSize: 9.8,
        h: 19,
        padX: 6,
        maxWidth: 68,
      });
      ctx.restore();
    }
  }

  function drawHud(ctx, w, h) {
    const safe = bridge.getSafeRect();
    const cx = w * 0.5;
    computeHudRects();

    // Top HUD header scrim
    ctx.fillStyle = 'rgba(10, 15, 28, 0.88)';
    ctx.fillRect(0, 0, w, safe.top + 38);

    const hudY = safe.top + 18;
    drawBadge(ctx, safe.left + 48, hudY, `⏱ ${elapsedSec.toFixed(2)}s`, {
      bg: 'rgba(15, 23, 42, 0.95)',
      color: '#FDE047',
      border: '#FACC15',
      fontSize: 12.5,
      h: 26,
      padX: 8,
      maxWidth: 94,
    });

    // Center Badge: Exploration Progress % until True EXIT is discovered (O(1) incremental count!)
    const expPct = clamp(Math.round((exploredCount / explored.length) * 100), 1, 100);
    const exitMeters = Math.max(1, Math.round(hypot2(player.x, player.y, exitZone.cx, exitZone.cy) / 28));
    drawBadge(
      ctx,
      cx - 6,
      hudY,
      exitZone.discovered ? `🚪 出口 ${exitMeters}m` : `🗺️ 探索 ${expPct}%`,
      {
        bg: exitZone.discovered ? 'rgba(6, 78, 59, 0.94)' : 'rgba(30, 41, 59, 0.92)',
        color: exitZone.discovered ? '#A7F3D0' : '#E2E8F0',
        border: exitZone.discovered ? '#10B981' : '#64748B',
        fontSize: 12,
        h: 26,
        padX: 9,
        maxWidth: 112,
      },
    );

    const anyChase = hunters.some((hu) => hu.state === 'chase');
    const stText = player.sleeping
      ? '🔒 装睡中'
      : (anyChase ? '🚨 追击!' : (sonarTimer > 0 ? `📡 ${Math.ceil(sonarTimer)}s` : '🌙 潜行'));
    drawBadge(ctx, safe.right - 64, hudY, stText, {
      bg: player.sleeping
        ? 'rgba(12, 74, 110, 0.92)'
        : (anyChase ? 'rgba(153, 27, 27, 0.95)' : (sonarTimer > 0 ? 'rgba(8, 145, 178, 0.92)' : 'rgba(15, 23, 42, 0.92)')),
      color: player.sleeping ? '#BAE6FD' : (anyChase ? '#FEF08A' : (sonarTimer > 0 ? '#ECFEFF' : '#CBD5E1')),
      border: player.sleeping ? '#38BDF8' : (anyChase ? '#EF4444' : (sonarTimer > 0 ? '#22D3EE' : '#475569')),
      fontSize: 11,
      h: 26,
      padX: 8,
      maxWidth: 82,
    });

    // 13x13 Fog-of-War Architectural Minimap
    drawThinWallMinimap(ctx, safe);

    // Close-range / Active-chase offscreen warning arrows (Zero fog spoilers!)
    if (gameState === 'playing') {
      drawOffscreenGhostArrows(ctx, w, h, safe);
    }

    // Floating Guidance Banner positioned cleanly to the left of the 88x88 top-right minimap
    if (banner.timer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, banner.timer * 2.2);
      const availLeftW = Math.max(142, safe.width - 122);
      const banCx = safe.left + availLeftW * 0.5;
      drawBadge(ctx, banCx, safe.top + 56, banner.text, {
        bg: 'rgba(12, 18, 34, 0.94)',
        color: banner.color,
        border: banner.border,
        fontSize: 10.4,
        h: 25,
        padX: 7,
        maxWidth: availLeftW,
      });
      ctx.restore();
    }

    // Sleek Tactile Virtual Joystick visual feedback
    if (joy.active && joy.moved) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
      ctx.beginPath();
      ctx.arc(joy.startX, joy.startY, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.80)';
      ctx.beginPath();
      ctx.arc(joy.startX + joy.dx * 30, joy.startY + joy.dy * 30, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // Floating Bedside Action Pill ONLY appears when standing beside a bed or sleeping (zero wasted bottom hint bar!)
    const bedsideRoom = findBedsideRoom();
    if (player.sleeping) {
      drawPillButton(ctx, actionBtnRect, '起床冲向迷宫出口', {
        subLabel: '点击或拖动屏幕立即冲出房门',
        bg: '#10B981',
        bgBottom: '#047857',
        text: '#FFFFFF',
        border: '#A7F3D0',
        fontSize: 16.5,
        shimmer: t,
      });
    } else if (bedsideRoom) {
      drawPillButton(ctx, actionBtnRect, `上床装睡 (${bedsideRoom.id}室)`, {
        subLabel: '点击锁门装睡退鬼（可多次使用）',
        bg: '#2563EB',
        bgBottom: '#1E3A8A',
        text: '#FEF08A',
        border: '#60A5FA',
        fontSize: 16.5,
        shimmer: t,
      });
    }
  }

  function buildEndingInfo() {
    if (gameState === 'won') {
      if (usedFishSlap) {
        return {
          title: '🐟 结局：咸鱼反杀·惊魂破局者!',
          badge: `${brokeRecord ? '🏆 刷新最快纪录 · ' : ''}最佳 ${bestTimeSec.toFixed(2)}s · 骗退猛鬼 ${foolCount} 次`,
          subtitle: '隐藏台词：「谁说逃生蛋只会装睡？这尾咸鱼专治查房！」',
          img: assets.getEggy('yellow', 'pose'),
          accent: '#FACC15',
        };
      }
      if (foolCount >= 2) {
        return {
          title: '🛏️ 结局：戏精睡神·瞒天过海!',
          badge: `${brokeRecord ? '🏆 刷新最快纪录 · ' : ''}最佳 ${bestTimeSec.toFixed(2)}s · 装睡退鬼 ${foolCount} 次`,
          subtitle: '隐藏台词：「只要我铁门锁得够快，追捕者就拿我没办法！」',
          img: assets.getEggy('green', 'sleep'),
          accent: '#38BDF8',
        };
      }
      return {
        title: elapsedSec <= 20 ? '👑 结局：猛鬼宿舍闪电逃生王!' : '🚪 结局：冲出宿舍·重见黎明!',
        badge: `${brokeRecord ? '🏆 新纪录! ' : ''}最佳纪录 ${(bestTimeSec || elapsedSec).toFixed(2)}s · 装睡退鬼 ${foolCount} 次`,
        subtitle: '隐藏台词：「摸清薄墙迷宫路线，午夜猛鬼也拦不住本蛋！」',
        img: assets.getEggy('green', 'happy'),
        accent: '#34D399',
      };
    }

    return {
      title: `🌙 结局：被【${caughtByName}】抓获!`,
      badge: `存活 ${elapsedSec.toFixed(2)}s · 装睡骗退猛鬼 ${foolCount} 次`,
      subtitle: '隐藏台词：「嘘……下次被盯上先隔墙拐弯进【有床】寝室锁门睡觉！」',
      img: assets.getHunter(caughtById),
      accent: '#EF4444',
    };
  }

  resetRun();

  return {
    playable() { return true; },
    layout(w, h) {
      viewW = w;
      viewH = h;
      computeHudRects();
      updateCamera();
    },
    update,
    pointer,
    draw(ctx, w, h) {
      viewW = w;
      viewH = h;
      drawCachedBg(ctx, w, h, '#0E1525', '#152036', '#0D1422');

      const flicker = (Math.sin(t * 17) > 0.93 || Math.sin(t * 8.1) < -0.95) ? 0.45 : 1.0;

      ctx.save();
      juice.applyShake(ctx, w, h);
      drawWorld(ctx, flicker);
      drawHorrorAtmosphereFrame(ctx, w, h);
      juice.draw(ctx);
      ctx.restore();

      drawHud(ctx, w, h);

      if (gameState !== 'playing') {
        const end = buildEndingInfo();
        resultBtns = drawResultCard(ctx, w, h, {
          title: end.title,
          scoreText: gameState === 'won' ? `逃生用时 ${elapsedSec.toFixed(2)} 秒` : '猛鬼宿舍失陷',
          badge: end.badge,
          subtitle: end.subtitle,
          img: end.img,
          accent: end.accent,
          btnLabel: gameState === 'won' ? '再刷极限逃生纪录!' : '重新潜入猛鬼宿舍!',
        });
      } else {
        resultBtns = null;
      }
    },
    restart() {
      resetRun();
    },
    cancel() {
      joy.active = false;
      horrorAudio.stopBgm();
    },
  };
}
