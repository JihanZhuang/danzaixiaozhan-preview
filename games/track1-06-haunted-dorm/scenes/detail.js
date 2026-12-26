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

// Authentic *猛鬼宿舍* 9x9 Thin-Wall Square Dormitory Maze in 30° Oblique 2.5D Perspective!
// Every cell is full walkable floor (CELL = 68px), foreshortened by TILT_Y = 0.78 with 26px extruded 3D brick walls!
const GRID_N = 9;
const CELL = 68;
const PAD = 30;
const BLD_SIZE = GRID_N * CELL; // 612 x 612 square dormitory building
const WORLD_W = BLD_SIZE + PAD * 2; // 672
const WORLD_H = BLD_SIZE + PAD * 2; // 672
const WALL_THICK = 8.5;
const WALL_HALF = WALL_THICK * 0.5;
const TILT_Y = 0.78;   // ~30-35° oblique architectural tilt foreshortening
const WALL_H = 26;     // Extruded vertical 3D brick wall height in screen px
const WORLD_VIEW_H = Math.ceil(WORLD_H * TILT_Y + WALL_H + 28);

const ROOM_DEFS = [
  { id: '101', c0: 0, r0: 6, c1: 1, r1: 7, door: [1, 7, 'E'], tier: 1, starterBed: true },
  { id: '102', c0: 6, r0: 6, c1: 7, r1: 7, door: [6, 7, 'W'], tier: 1, starterEmpty: true },
  { id: '201', c0: 1, r0: 3, c1: 2, r1: 4, door: [2, 3, 'E'], tier: 2 },
  { id: '202', c0: 5, r0: 3, c1: 6, r1: 4, door: [5, 4, 'S'], tier: 2 },
  { id: '301', c0: 0, r0: 0, c1: 1, r1: 1, door: [1, 1, 'S'], tier: 3 },
  { id: '302', c0: 4, r0: 0, c1: 5, r1: 1, door: [5, 1, 'E'], tier: 3 },
];

// Mathematically Proven 18-Step Winding S-Curve Corridor Baffle Walls (57/57 corridors & 81/81 cells connected!)
const BAFFLE_EDGES = [
  [2, 7, 'E'], [3, 8, 'E'],
  [2, 5, 'S'], [3, 5, 'S'], [4, 5, 'S'],
  [7, 4, 'S'], [7, 5, 'E'],
  [0, 4, 'S'],
  [3, 3, 'E'], [4, 2, 'S'],
  [6, 1, 'S'], [8, 2, 'S'],
  [6, 0, 'E'],
];

const PLAYER_R = 11.5;
const HUNTER_R = 14.5;
const PLAYER_BASE_SPEED = 136;    // Thrilling survival pace: noticeably slower than a chasing ghost!
const HUNTER_PATROL_SPEED = 110;  // Brisk menacing corridor patrol
const HUNTER_CHASE_SPEED = 158;   // +16% faster than player -> MUST break LOS or sprint to bed & lock door!
const HUNTER_RETREAT_SPEED = 148;
const VISION_RANGE = 205;
const VISION_HALF_ANGLE = 0.88;
const BEDSIDE_DIST = 56;          // Must physically walk right beside the bed inside the room to sleep!

const HUNTER_ROSTER = [
  ['clown', 'catgirl'],
  ['heather', 'stella'],
  ['clown', 'belinda'],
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

function drawClawScratch(ctx, x, y, rot = -0.3) {
  ctx.save();
  ctx.translate(x, toSy(y));
  ctx.scale(1, TILT_Y);
  ctx.rotate(rot);
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    ctx.moveTo(-9, i * 4);
    ctx.lineTo(9, i * 4 + 1.5);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * 30° Oblique 2.5D Extruded Brick Partition Wall!
 * Renders real front-facing staggered brick facade (WALL_H = 26px tall), stone top roof cap,
 * and subtle floor ambient-occlusion shadow strip so every room reads like a 3D miniature stage.
 */
function drawBrickWall25D(ctx, seg, thick = WALL_THICK) {
  const half = thick * 0.5;
  ctx.save();
  if (seg.horiz) {
    const lx = Math.min(seg.x1, seg.x2) - half;
    const w = Math.abs(seg.x2 - seg.x1) + thick;
    const baseY = toSy(seg.y1);
    const roofY = baseY - WALL_H;

    // Ground ambient occlusion shadow cast southward onto corridor/room floor
    ctx.fillStyle = 'rgba(6, 10, 22, 0.44)';
    ctx.fillRect(lx + 1, baseY, w, 7.5);

    // Tall Front-Facing Vertical Brick Wall Facade (`WALL_H` px tall!)
    ctx.fillStyle = '#334563';
    ctx.fillRect(lx, roofY + half, w, WALL_H);
    // Lower wall baseboard darkening
    ctx.fillStyle = '#24324A';
    ctx.fillRect(lx, baseY - 5.5, w, 5.5);

    // Staggered 3-course brick masonry mortar lines on front facade
    ctx.fillStyle = '#1D293E';
    const row1 = roofY + half + 7;
    const row2 = roofY + half + 14;
    ctx.fillRect(lx, row1, w, 1.2);
    ctx.fillRect(lx, row2, w, 1.2);
    for (let bx = lx + 12; bx < lx + w - 5; bx += 16) {
      ctx.fillRect(bx, roofY + half, 1.2, 7);
      ctx.fillRect(bx, row2, 1.2, Math.max(2, baseY - 5.5 - row2));
    }
    for (let bx = lx + 4; bx < lx + w - 5; bx += 16) {
      ctx.fillRect(bx, row1, 1.2, 7);
    }

    // Raised Moonlit Stone Top Roof Cap (beveled bright cornice!)
    ctx.fillStyle = '#7E95B8';
    roundRectPath(ctx, lx, roofY - half, w, thick, 2.0);
    ctx.fill();
    ctx.fillStyle = '#AFC3E0';
    ctx.fillRect(lx + 1.5, roofY - half + 1, Math.max(2, w - 3), 2.1);
    ctx.fillStyle = '#4B6080';
    ctx.fillRect(lx, roofY + half - 1.5, w, 1.5);
  } else {
    const yTop = toSy(Math.min(seg.y1, seg.y2));
    const yBot = toSy(Math.max(seg.y1, seg.y2));
    const spanY = Math.max(4, yBot - yTop);
    const lx = seg.x1 - half;

    // Floor cast shadow on the East side of the vertical wall
    ctx.fillStyle = 'rgba(6, 10, 22, 0.34)';
    ctx.fillRect(lx + thick, yTop - 2, 6, spanY + 4);

    // Vertical East-facing dark side wall extrusion (gives unmistakable 30° oblique thickness!)
    ctx.fillStyle = '#2B3B56';
    ctx.fillRect(lx, yTop - WALL_H, thick, spanY + WALL_H);

    // South end-cap front brick face (`WALL_H` tall at bottom end of segment)
    ctx.fillStyle = '#384C6C';
    ctx.fillRect(lx, yBot - WALL_H + half, thick, WALL_H);
    ctx.fillStyle = '#24324A';
    ctx.fillRect(lx, yBot - 5.5, thick, 5.5);

    // Raised Moonlit Stone Top Cap running along the top ridge of the vertical wall
    ctx.fillStyle = '#7E95B8';
    roundRectPath(ctx, lx, yTop - WALL_H - half, thick, spanY + thick, 2.0);
    ctx.fill();
    ctx.fillStyle = '#B0C4E0';
    ctx.fillRect(lx + 1.2, yTop - WALL_H - half + 1.5, 2.1, Math.max(2, spanY + thick - 3));
    ctx.fillStyle = '#4A5E7E';
    for (let by = yTop - WALL_H + 10; by < yBot - WALL_H - 4; by += 15) {
      ctx.fillRect(lx + 1, by, thick - 2, 1.2);
    }
  }
  ctx.restore();
}

/**
 * 30° Oblique 2.5D Dormitory Study Desk + Glowing Brass Bedside Lamp!
 */
function drawDormDesk25D(ctx, x, y) {
  const sy = toSy(y);
  ctx.save();
  // Ground contact shadow
  ctx.fillStyle = 'rgba(12, 8, 4, 0.36)';
  roundRectPath(ctx, x + 2, sy + 9, 36, 12, 3);
  ctx.fill();

  // 3D Desk Front Wooden Cabinet Apron & Legs (11px vertical height!)
  ctx.fillStyle = '#4E2E14';
  roundRectPath(ctx, x + 1, sy + 1, 34, 15, 2.5);
  ctx.fill();
  // Drawer handle detail
  ctx.fillStyle = '#D97706';
  ctx.fillRect(x + 14, sy + 8, 8, 2);

  // Desk Tabletop (elevated -9px above base!)
  ctx.fillStyle = '#85532B';
  roundRectPath(ctx, x, sy - 9, 36, 15, 3.5);
  ctx.fill();
  ctx.strokeStyle = '#B47B48';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Open white study notebook on tabletop
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(x + 5, sy - 5, 11, 8);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(x + 10, sy - 5, 1, 8);

  // Standing 3D Warm Tungsten Bedside Lamp rising vertically!
  const lx = x + 26;
  const ly = sy - 4;
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lx, ly);
  ctx.lineTo(lx, ly - 10);
  ctx.stroke();
  // Warm bulb aura
  ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
  ctx.beginPath();
  ctx.arc(lx, ly - 11, 13, 0, Math.PI * 2);
  ctx.fill();
  // Tapered 3D lampshade
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.moveTo(lx - 4.5, ly - 15);
  ctx.lineTo(lx + 4.5, ly - 15);
  ctx.lineTo(lx + 7, ly - 8);
  ctx.lineTo(lx - 7, ly - 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

/**
 * 30° Oblique 2.5D Wooden Dormitory Bed (Tall Raised Oak Headboard + 3D Mattress + Cozy Quilt!)
 * Optionally renders the sleeping green Eggy snugly tucked under the 3D quilt + bedside prompt ring!
 */
function drawDormBed25D(ctx, bed, room, sleepingHere, isPlayerBeside, t, assets) {
  const w = 48;
  const flatH = 46; // Foreshortened 2.5D mattress top length
  const x = bed.x - w * 0.5;
  const sy = toSy(bed.y);
  const topY = sy - flatH * 0.5 - 6;
  const botY = topY + flatH;
  ctx.save();

  // Floor drop shadow under 3D bed frame
  ctx.fillStyle = 'rgba(8, 10, 20, 0.44)';
  roundRectPath(ctx, x + 2, topY + 12, w, flatH + 6, 7);
  ctx.fill();

  if (room.bedBroken) {
    ctx.fillStyle = '#3B1810';
    roundRectPath(ctx, x, topY + 6, w, flatH, 7);
    ctx.fill();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x + 6, topY + 12);
    ctx.lineTo(x + w - 6, botY);
    ctx.moveTo(x + w - 6, topY + 12);
    ctx.lineTo(x + 6, botY);
    ctx.stroke();
    fillFittedText(ctx, '床已毁', bed.x, topY + flatH * 0.55, 44, 10, { weight: 900, color: '#FCA5A5' });
    ctx.restore();
    return;
  }

  // Pulsing golden bedside glow ring when player walks right beside the bed!
  if (!sleepingHere && isPlayerBeside) {
    const pulse = 0.65 + Math.sin(t * 9) * 0.30;
    ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
    ctx.lineWidth = 2.8;
    roundRectPath(ctx, x - 5, topY - 12, w + 10, flatH + 26, 11);
    ctx.stroke();
  } else if (!sleepingHere) {
    const pulse = 0.36 + Math.sin(t * 4.5) * 0.18;
    ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, x - 3, topY - 9, w + 6, flatH + 21, 9);
    ctx.stroke();
  }

  // Tall 3D Wooden Headboard rising vertically at north end of bed!
  ctx.fillStyle = '#5C2D0C';
  roundRectPath(ctx, x - 1, topY - 12, w + 2, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#92400E';
  roundRectPath(ctx, x + 2, topY - 10, w - 4, 11, 3.5);
  ctx.fill();
  ctx.fillStyle = '#B45309';
  ctx.fillRect(x + 4, topY - 9, w - 8, 2.5);

  // 3D Bed Front Footboard / Vertical Mattress Side Face (10px extruded depth!)
  ctx.fillStyle = '#4A240B';
  roundRectPath(ctx, x, botY - 4, w, 13, 5);
  ctx.fill();
  // Vertical mattress side edge
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(x + 3, botY - 6, w - 6, 7);

  // Mattress Top Surface
  ctx.fillStyle = '#5C2D0C';
  roundRectPath(ctx, x, topY + 2, w, flatH - 2, 6);
  ctx.fill();
  ctx.fillStyle = '#F1F5F9';
  roundRectPath(ctx, x + 3, topY + 4, w - 6, flatH - 6, 4.5);
  ctx.fill();

  // Puffy 3D Pillow
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, bed.x - 16, topY + 6, 32, 10, 4);
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Sleeping Eggy tucked snugly onto the pillow BEFORE drawing the top blanket flap!
  if (sleepingHere && assets) {
    drawSprite(ctx, assets.getEggy('green', 'sleep'), bed.x, topY + 18, 36, 36);
  }

  // Cozy Draped Blue Quilt (with 3D front fold hanging over the footboard!)
  const qTop = sleepingHere ? topY + 21 : topY + 20;
  ctx.fillStyle = sleepingHere ? '#0284C7' : '#2563EB';
  roundRectPath(ctx, x + 3, qTop, w - 6, botY - qTop + 3, 4.5);
  ctx.fill();
  // Darker front fold overhanging footboard
  ctx.fillStyle = sleepingHere ? '#0369A1' : '#1D4ED8';
  roundRectPath(ctx, x + 3, botY - 2, w - 6, 7, 3);
  ctx.fill();
  // Bright folded blanket cuff
  ctx.fillStyle = '#7DD3FC';
  roundRectPath(ctx, x + 5, qTop + 1.5, w - 10, 4.5, 2);
  ctx.fill();

  if (sleepingHere) {
    const zFloat = (t * 18) % 14;
    fillFittedText(ctx, 'Zzz...', bed.x + 20, topY - 4 - zFloat * 0.45, 54, 12.5, {
      weight: 900,
      color: '#BAE6FD',
      strokeColor: '#0F172A',
      strokeWidth: 3,
    });
  } else if (isPlayerBeside) {
    fillFittedText(ctx, '🛏️ 可上床!', bed.x, topY - 18, 66, 10.5, {
      weight: 900,
      color: '#FEF08A',
      strokeColor: '#2A180C',
      strokeWidth: 3,
    });
  }
  ctx.restore();
}

/**
 * 30° Oblique 2.5D Extruded Iron Dormitory Door (26px tall armored steel leaf + glowing lock!)
 */
function drawDormIronDoor25D(ctx, rm) {
  const seg = rm.doorSeg;
  const closed = rm.doorAnim;
  ctx.save();
  if (seg.horiz) {
    const lx = Math.min(seg.x1, seg.x2);
    const baseY = toSy(seg.y1);
    const roofY = baseY - WALL_H;
    // Left & right 3D brick doorjambs
    drawBrickWall25D(ctx, { x1: lx, y1: seg.y1, x2: lx + 10, y2: seg.y1, horiz: true });
    drawBrickWall25D(ctx, { x1: lx + CELL - 10, y1: seg.y1, x2: lx + CELL, y2: seg.y1, horiz: true });
    // Steel threshold sill on floor
    ctx.fillStyle = '#334155';
    ctx.fillRect(lx + 10, baseY - 2.5, CELL - 20, 5);

    if (closed <= 0.08) {
      // Swung-open 3D iron door leaf leaning into room
      const inY = rm.outDirY > 0 ? -13 : 13;
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(lx + 11, baseY);
      ctx.lineTo(lx + 26, baseY + inY);
      ctx.lineTo(lx + 26, roofY + inY + 4);
      ctx.lineTo(lx + 11, roofY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else {
      const span = (CELL - 20) * closed;
      // 26px Tall Armored Cyan-Steel Security Door Panel
      ctx.fillStyle = '#0369A1';
      ctx.fillRect(lx + 10, roofY + 2, span, WALL_H - 2);
      ctx.fillStyle = '#0284C7';
      ctx.fillRect(lx + 12, roofY + 4, Math.max(0, span - 4), WALL_H - 9);
      // Steel reinforcement cross-bars
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(lx + 10, roofY + 9, span, 2.2);
      ctx.fillRect(lx + 10, roofY + 18, span, 2.2);
      // Top frame rail
      ctx.fillStyle = '#BAE6FD';
      ctx.fillRect(lx + 10, roofY, span, 3.5);
      if (closed > 0.72) {
        fillFittedText(ctx, '🔒锁死', lx + CELL * 0.5, roofY - 8, 46, 9.8, {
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
    const jambY = 9;
    drawBrickWall25D(ctx, { x1: x, y1: seg.y1, x2: x, y2: seg.y1 + 11, horiz: false });
    drawBrickWall25D(ctx, { x1: x, y1: seg.y2 - 11, x2: x, y2: seg.y2, horiz: false });
    // Threshold bar
    ctx.fillStyle = '#334155';
    ctx.fillRect(x - 3, yTop + jambY, 6, cellSy - jambY * 2);

    if (closed <= 0.08) {
      const inX = rm.outDirX > 0 ? -16 : 16;
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(x, yTop + jambY);
      ctx.lineTo(x + inX, yTop + jambY + 10);
      ctx.lineTo(x + inX, yTop + jambY + 10 - WALL_H + 3);
      ctx.lineTo(x, yTop + jambY - WALL_H + 3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else {
      const spanSy = (cellSy - jambY * 2) * closed;
      ctx.fillStyle = '#0369A1';
      ctx.fillRect(x - 4.5, yTop + jambY - WALL_H + 2, 9, spanSy + WALL_H - 2);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(x - 3.5, yTop + jambY - WALL_H + 1, 7, spanSy + 3);
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x - 4, yTop + jambY - WALL_H + 1, 8, spanSy + 3);
      if (closed > 0.72) {
        fillFittedText(ctx, '🔒', x, yTop + cellSy * 0.5 - WALL_H * 0.55, 22, 11.5, {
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
  const explored = new Uint8Array(GRID_N * GRID_N);
  const lamps = [];

  const mistParticles = Array.from({ length: 18 }, (_, i) => ({
    x: PAD + ((i * 173) % (BLD_SIZE - 80)) + 40,
    y: PAD + ((i * 229) % (BLD_SIZE - 80)) + 40,
    r: 18 + (i % 4) * 7,
    vx: (i % 2 === 0 ? 1 : -1) * (8 + (i % 3) * 3),
    vy: -4 - (i % 3) * 2.5,
    phase: i * 0.9,
  }));

  // Top-Right Emergency EXIT Gate at cell (8, 0)
  const exitZone = {
    x: PAD + 8 * CELL + 6,
    y: PAD + 0 * CELL + 6,
    w: CELL - 12,
    h: CELL - 12,
    cx: PAD + 8.5 * CELL,
    cy: PAD + 0.5 * CELL,
  };
  // 1F Foyer Start at upper half of cell (2, 8) — fully clear above the extruded 3D foreground south wall!
  const startPos = { x: PAD + 2.5 * CELL, y: PAD + 8 * CELL + 15 };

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

  function getBfsEscapeTrail(fromX, fromY, toX, toY, maxSteps = 4) {
    const s = worldToCell(fromX, fromY);
    const g = worldToCell(toX, toY);
    const startIdx = s.r * GRID_N + s.c;
    const goalIdx = g.r * GRID_N + g.c;
    if (startIdx === goalIdx) return [];

    bfsVisited.fill(-1);
    bfsParent.fill(-1);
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
        bfsParent[nIdx] = cur;
        bfsQueue[tail++] = nIdx;
      }
    }
    if (bfsParent[goalIdx] === -1) return [];
    const rev = [];
    let cur = goalIdx;
    while (cur !== -1 && cur !== startIdx) {
      rev.push(cur);
      cur = bfsParent[cur];
    }
    rev.reverse();
    const out = [];
    const lim = Math.min(maxSteps, rev.length);
    for (let i = 0; i < lim; i++) {
      const idx = rev[i];
      out.push(cellCenter(idx % GRID_N, Math.floor(idx / GRID_N)));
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
    lamps.length = 0;
    explored.fill(0);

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

    const tier2BedId = Math.random() < 0.5 ? '201' : '202';
    const tier3BedId = Math.random() < 0.5 ? '301' : '302';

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

      let hasBed = false;
      if (def.starterBed) hasBed = true;
      else if (def.starterEmpty) hasBed = false;
      else if (def.tier === 2) hasBed = (def.id === tier2BedId);
      else if (def.tier === 3) hasBed = (def.id === tier3BedId);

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
        tier: def.tier,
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
        discovered: def.tier === 1, // 101 & 102 start revealed; 201/202/301/302 veiled in twilight mist!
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
        const itemKind = def.tier === 2 ? 'fish' : 'shoes';
        items.push({
          kind: itemKind,
          x: centerX,
          y: centerY + 8,
          roomId: def.id,
          taken: false,
        });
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

    // Eerie corridor wall lanterns at key intersections
    const lampCells = [[2, 6], [5, 6], [3, 4], [7, 4], [3, 2], [7, 1]];
    for (let i = 0; i < lampCells.length; i++) {
      const [lc, lr] = lampCells[i];
      const pt = cellCenter(lc, lr);
      lamps.push({ x: pt.x, y: pt.y - CELL * 0.36, seed: lc * 2.7 + lr * 1.9 });
    }

    const pair = HUNTER_ROSTER[runIndex % HUNTER_ROSTER.length];
    runIndex++;

    // Hunter 1: East & Lower Dormitory Corridor Stalker (starts in East wing (7,5) so 1F foyer has a fair ~4.5s stealth window!)
    const h1Start = cellCenter(7, 5);
    hunters.push({
      id: pair[0],
      name: HUNTER_NAMES[pair[0]] || '惊魂小丑',
      x: h1Start.x,
      y: h1Start.y,
      angle: Math.PI * 0.5,
      facingX: -1,
      state: 'patrol',
      wpIdx: 0,
      waypoints: [
        cellCenter(7, 6),
        cellCenter(8, 8),
        cellCenter(5, 8),
        cellCenter(5, 6),
        cellCenter(3, 6),
        cellCenter(2, 7),
        cellCenter(2, 6),
        cellCenter(5, 5),
        cellCenter(7, 5),
      ],
      targetRoom: null,
      inspectTimer: 0,
      inspectWalkWatchdog: 0,
      scratchCount: 0,
      retreatTimer: 0,
      retreatWpIdx: 0,
      stunTimer: 0,
      lastSeenX: h1Start.x,
      lastSeenY: h1Start.y,
      loseSightTimer: 0,
      alertPop: 0,
      trail: [],
    });

    // Hunter 2: Upper & Exit Corridor Stalker
    const h2Start = cellCenter(6, 2);
    hunters.push({
      id: pair[1],
      name: HUNTER_NAMES[pair[1]] || '影爪·梵蒂娅',
      x: h2Start.x,
      y: h2Start.y,
      angle: Math.PI,
      facingX: -1,
      state: 'patrol',
      wpIdx: 0,
      waypoints: [
        cellCenter(4, 2),
        cellCenter(3, 2),
        cellCenter(3, 4),
        cellCenter(4, 5),
        cellCenter(3, 2),
        cellCenter(1, 2),
        cellCenter(3, 1),
        cellCenter(7, 2),
        cellCenter(7, 0),
        cellCenter(7, 2),
      ],
      targetRoom: null,
      inspectTimer: 0,
      inspectWalkWatchdog: 0,
      scratchCount: 0,
      retreatTimer: 0,
      retreatWpIdx: 0,
      stunTimer: 0,
      lastSeenX: h2Start.x,
      lastSeenY: h2Start.y,
      loseSightTimer: 0,
      alertPop: 0,
      trail: [],
    });
  }

  function updateCamera() {
    const safe = bridge.getSafeRect();
    const minCamY = -(safe.top + WALL_H + 18);
    const maxCamY = Math.max(minCamY, WORLD_VIEW_H - viewH + 74);
    const targetX = clamp(player.x - viewW * 0.5, 0, Math.max(0, WORLD_W - viewW));
    const targetY = clamp(toSy(player.y) - viewH * 0.54, minCamY, maxCamY);
    camX += (targetX - camX) * 0.20;
    camY += (targetY - camY) * 0.20;
  }

  function revealNearbyRooms() {
    const pt = worldToCell(player.x, player.y);
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const nc = pt.c + dc;
        const nr = pt.r + dr;
        if (nc >= 0 && nc < GRID_N && nr >= 0 && nr < GRID_N) {
          if (dc * dc + dr * dr <= 6) {
            explored[nr * GRID_N + nc] = 1;
          }
        }
      }
    }
    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      if (!rm.discovered && hypot2(player.x, player.y, rm.doorMid.x, rm.doorMid.y) <= 88) {
        rm.discovered = true;
        audio.play(rm.hasBed ? 'pop' : 'click', 0.50, rm.hasBed ? 1.15 : 0.85);
        showBanner(
          rm.hasBed
            ? `🛏️ ${rm.id}室有床！走进床边即可锁门装睡`
            : `⚡ ${rm.id}室无床！快捡道具别久留`,
          rm.hasBed ? '#7DD3FC' : '#FCA5A5',
          rm.hasBed ? '#38BDF8' : '#EF4444',
          1.9,
        );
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
    const safe = bridge.getSafeRect();
    const minCamY = -(safe.top + WALL_H + 18);
    const maxCamY = Math.max(minCamY, WORLD_VIEW_H - viewH + 74);
    camX = clamp(player.x - viewW * 0.5, 0, Math.max(0, WORLD_W - viewW));
    camY = clamp(toSy(player.y) - viewH * 0.54, minCamY, maxCamY);
    revealNearbyRooms();
    horrorAudio.ensureBgm(0.74);
    showBanner('🌙 拖动走位冲右上【EXIT】· 遇鬼走到床旁锁门装睡', '#FEF08A', '#DC2626', 2.8);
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
    if (!rm || !rm.hasBed || rm.bedBroken || !rm.bed) return false;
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

  function findCurrentBedRoom() {
    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      if (!rm.hasBed || rm.bedBroken) continue;
      if (player.x >= rm.x + 2 && player.x <= rm.x + rm.w - 2
        && player.y >= rm.y + 2 && player.y <= rm.y + rm.h - 2) {
        return rm;
      }
    }
    return null;
  }

  function enterBedSleep(rm) {
    if (!rm || !rm.hasBed || rm.bedBroken || player.sleeping) return;
    if (!isPlayerBesideBed(rm)) return;
    if (!timerStarted) timerStarted = true;

    rm.discovered = true;
    player.sleeping = true;
    player.sleepRoom = rm;
    player.x = rm.bed.x;
    player.y = rm.bed.y;
    player.vx = 0;
    player.vy = 0;
    rm.doorLocked = true;

    vibrateShortSafe();
    horrorAudio.playSfx('lock', 0.92, 1.0);
    juice.punch(5.5, 0, -1, 0.012);
    juice.ring(rm.bed.x - camX, toSy(rm.bed.y) - camY, 54, '#38BDF8');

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
      if (h.state === 'chase' || dRoom < 250) {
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
      player.x = rm.doorInside.x;
      player.y = rm.doorInside.y;
      if (rm.wasScratched) {
        rm.bedBroken = true;
      }
    }
    player.speedBoostTimer = Math.max(player.speedBoostTimer, 0.95);
    vibrateShortSafe();
    horrorAudio.playSfx('lock', 0.68, 1.24);
    audio.play('jump', 0.56, 1.15);
    juice.ring(player.x - camX, toSy(player.y) - camY, 46, '#34D399');
    showBanner('⚡ 起床出门！趁猛鬼走远拖动冲向【EXIT】', '#6EE7B7', '#10B981', 1.7);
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
          h.loseSightTimer = 2.5;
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
          const dsx = rm.doorMid.x - camX;
          const dsy = toSy(rm.doorMid.y) - WALL_H * 0.45 - camY;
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
        const sixthSense = distToPlayer <= 56;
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
        h.loseSightTimer = 3.0;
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
            showBanner('😮‍💨 隔墙拐弯甩掉猛鬼了！继续冲向右上【EXIT】', '#FDE047', '#FACC15', 1.7);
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
          juice.ring(h.x - camX, toSy(h.y) - camY, 78, '#FACC15');
          juice.burst(h.x - camX, toSy(h.y) - camY, 16, ['#FACC15', '#38BDF8', '#FFFFFF'], 220, 5.5);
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
          juice.burst(player.x - camX, toSy(player.y) - camY, 18, ['#DC2626', '#991B1B', '#FFFFFF'], 230, 6);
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

    if (!player.sleeping) {
      // 100% Manual Steering ONLY (Zero auto-pathfinding!)
      let mx = 0;
      let my = 0;
      if (joy.active && (Math.abs(joy.dx) > 0.04 || Math.abs(joy.dy) > 0.04)) {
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
        player.x += player.vx * simDt;
        player.y += player.vy * simDt;
        resolveCircleThinWalls(player, PLAYER_R, true);
        // Subtle stealth footstep taps on dormitory corridor tiles
        footstepCooldown -= simDt;
        if (footstepCooldown <= 0) {
          audio.play('click', 0.14, 0.72 + Math.random() * 0.14);
          footstepCooldown = player.speedBoostTimer > 0 ? 0.19 : 0.27;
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
          if (it.kind === 'shoes') {
            player.speedBoostTimer = 4.5;
            audio.play('rocket', 0.65, 1.15);
            juice.ring(it.x - camX, toSy(it.y) - camY, 48, '#FACC15');
            showBanner('⚡ 捡到【惊魂溜溜鞋】！移速暴增 4.5 秒，反超猛鬼！', '#FEF08A', '#FACC15', 2.0);
          } else {
            player.hasFishShield = true;
            audio.play('coin', 0.75, 1.08);
            juice.ring(it.x - camX, toSy(it.y) - camY, 50, '#38BDF8');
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
        juice.ring(player.x - camX, toSy(player.y) - camY, 96, '#34D399');
        juice.burst(player.x - camX, toSy(player.y) - camY, 24, ['#34D399', '#FDE047', '#38BDF8', '#FFFFFF'], 260, 6.5);
        return;
      }
    }

    updateHunters(simDt);
    updateCamera();
  }

  function computeHudRects() {
    const safe = bridge.getSafeRect();
    const cx = viewW * 0.5;
    const btnH = 54;
    const btnY = Math.round(safe.bottom - btnH - 16);
    const symW = bridge.getSymSafeWidth(btnY + btnH * 0.5, 48);
    const btnW = Math.min(224, Math.max(168, symW));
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
      if (dist > 6) {
        joy.moved = true;
        if (player.sleeping) wakeUpFromBed();
        const maxR = 40;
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
        const wx = pt.x + camX;
        const wy = (pt.y + camY) / TILT_Y;
        for (let i = 0; i < rooms.length; i++) {
          const rm = rooms[i];
          if (!rm.hasBed || rm.bedBroken || !rm.bed) continue;
          if (hypot2(wx, wy, rm.bed.x, rm.bed.y) <= 44) {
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
    ctx.translate(-camX, -camY);

    const cellH = CELL * TILT_Y;
    const bldSy = toSy(PAD);
    const bldSH = BLD_SIZE * TILT_Y;

    // 3D Foundation Slab & Outer Moonlit Courtyard Shadow under the 30° Tilted Dormitory Building
    ctx.fillStyle = 'rgba(4, 7, 16, 0.62)';
    roundRectPath(ctx, PAD - 8, bldSy - WALL_H + 6, BLD_SIZE + 18, bldSH + WALL_H + 14, 10);
    ctx.fill();
    // South building concrete plinth lip (gives unmistakable 3D tabletop diorama depth!)
    ctx.fillStyle = '#141E30';
    ctx.fillRect(PAD - 4, bldSy + bldSH, BLD_SIZE + 8, 12);

    // =========================================================================
    // PASS 1: 30° OBLIQUE FORESHORTENED GROUND PLANE (`sy = wy * TILT_Y`)
    // =========================================================================
    // 1A. Cold-Moonlit Institutional Dormitory Corridor Checkerboard Tile Floor
    for (let r = 0; r < GRID_N; r++) {
      for (let c = 0; c < GRID_N; c++) {
        if (roomCellOwner[r * GRID_N + c]) continue;
        const tx = PAD + c * CELL;
        const ty = toSy(PAD + r * CELL);
        const checker = (c + r) % 2 === 0;
        ctx.fillStyle = checker ? '#23344F' : '#1E2D44';
        ctx.fillRect(tx, ty, CELL, cellH + 0.6);
        ctx.strokeStyle = '#152033';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx, ty, CELL, cellH);

        // Diagonal pale moonlight window shafts across corridor rows (cold silver-blue contrast)
        if ((r === 2 || r === 5 || r === 8) && (c === 2 || c === 4 || c === 7)) {
          ctx.fillStyle = 'rgba(186, 230, 253, 0.085)';
          ctx.beginPath();
          ctx.moveTo(tx + 8, ty + 2);
          ctx.lineTo(tx + 44, ty + 2);
          ctx.lineTo(tx + 64, ty + cellH - 2);
          ctx.lineTo(tx + 28, ty + cellH - 2);
          ctx.closePath();
          ctx.fill();
        }

        // Architectural floor cracks & eerie hallway scratch details
        if ((c * 5 + r * 9) % 7 === 0) {
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
          ctx.beginPath();
          ctx.moveTo(tx + 14, ty + 14);
          ctx.lineTo(tx + 34, ty + 26);
          ctx.lineTo(tx + 28, ty + 40);
          ctx.stroke();
        } else if ((c * 11 + r * 3) % 13 === 0) {
          drawClawScratch(ctx, tx + CELL * 0.52, PAD + r * CELL + CELL * 0.52, (c - r) * 0.25);
        }
      }
    }

    // 1B. 1F Start Foyer Mat at upper visible half of cell (2, 8) (clear of extruded south wall)
    const stX = PAD + 2 * CELL;
    const stSy = toSy(PAD + 8 * CELL);
    const stVisH = Math.max(22, cellH - WALL_H - 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
    roundRectPath(ctx, stX + 6, stSy + 2, CELL - 12, stVisH, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.48)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    fillFittedText(ctx, '1F 起点', stX + CELL * 0.5, stSy + stVisH * 0.52, CELL - 12, 10.2, {
      weight: 900,
      color: '#BAE6FD',
      strokeColor: '#0F172A',
      strokeWidth: 3,
    });

    // 1C. Top-Right Glowing Emergency EXIT Gate at cell (8, 0)
    const exitPulse = 0.62 + Math.sin(t * 5) * 0.30;
    const exSy = toSy(exitZone.y);
    const exSH = exitZone.h * TILT_Y;
    ctx.fillStyle = 'rgba(16, 185, 129, 0.30)';
    roundRectPath(ctx, exitZone.x, exSy, exitZone.w, exSH, 8);
    ctx.fill();
    ctx.strokeStyle = `rgba(52, 211, 153, ${exitPulse})`;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    fillFittedText(ctx, '🚪 EXIT', exitZone.cx, exSy + exSH * 0.34, exitZone.w - 6, 12, {
      weight: 900,
      color: '#A7F3D0',
      strokeColor: '#022C22',
      strokeWidth: 3.5,
    });
    fillFittedText(ctx, '逃生出口', exitZone.cx, exSy + exSH * 0.72, exitZone.w - 6, 10.5, {
      weight: 900,
      color: '#6EE7B7',
      strokeColor: '#022C22',
      strokeWidth: 3,
    });

    // 1D. Opening & Boost Emerald Corridor Direction Chevrons (visual wayfinding only — zero auto-walk!)
    if (!player.sleeping && (elapsedSec < 5.2 || player.speedBoostTimer > 0)) {
      const trail = getBfsEscapeTrail(player.x, player.y, exitZone.cx, exitZone.cy, 4);
      const trailFade = player.speedBoostTimer > 0
        ? 0.90
        : clamp(1 - Math.max(0, elapsedSec - 3.6) / 1.6, 0.15, 0.82);
      for (let k = 0; k < trail.length; k++) {
        const pt = trail[k];
        const prev = k === 0 ? { x: player.x, y: player.y } : trail[k - 1];
        const ang = Math.atan2((pt.y - prev.y) * TILT_Y, pt.x - prev.x);
        const pulse = 0.52 + Math.sin(t * 6.5 - k * 1.1) * 0.35;
        ctx.save();
        ctx.translate(pt.x, toSy(pt.y));
        ctx.rotate(ang);
        ctx.strokeStyle = `rgba(52, 211, 153, ${(pulse * trailFade).toFixed(3)})`;
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-6, -6);
        ctx.lineTo(3, 0);
        ctx.lineTo(-6, 6);
        ctx.stroke();
        ctx.strokeStyle = `rgba(167, 243, 208, ${(pulse * trailFade * 0.72).toFixed(3)})`;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(1, -4.8);
        ctx.lineTo(8, 0);
        ctx.lineTo(1, 4.8);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 1E. Furnished 2x2 Dormitory Room Floors (Cold-Moon Corridor vs Warm Honey-Oak Safe Room Lighting!)
    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      const sleepingHere = player.sleeping && player.sleepRoom === rm;
      const rSy = toSy(rm.y);
      const rSH = rm.h * TILT_Y;

      if (!rm.discovered) {
        ctx.fillStyle = '#1B273B';
        ctx.fillRect(rm.x, rSy, rm.w, rSH + 0.6);
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.18)';
        for (let py = rSy + 13; py < rSy + rSH; py += 13) {
          ctx.beginPath();
          ctx.moveTo(rm.x + 4, py);
          ctx.lineTo(rm.x + rm.w - 4, py);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(148, 163, 184, 0.10)';
        ctx.beginPath();
        ctx.ellipse(rm.x + rm.w * 0.5, rSy + rSH * 0.5, 42, 32, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (rm.hasBed) {
        // Warm Honey-Oak Safe Dormitory Floor bathed in room-bounded tungsten glow!
        ctx.fillStyle = sleepingHere ? '#473324' : '#573E2B';
        ctx.fillRect(rm.x, rSy, rm.w, rSH + 0.6);
        ctx.strokeStyle = 'rgba(36, 20, 10, 0.42)';
        ctx.lineWidth = 1;
        for (let py = rSy + 12; py < rSy + rSH; py += 12) {
          ctx.beginPath();
          ctx.moveTo(rm.x + 3, py);
          ctx.lineTo(rm.x + rm.w - 3, py);
          ctx.stroke();
        }
        // Room-bounded warm tungsten illumination (never bleeds past outer masonry!)
        ctx.fillStyle = sleepingHere ? 'rgba(251, 191, 36, 0.10)' : 'rgba(251, 191, 36, 0.16)';
        roundRectPath(ctx, rm.x + 4, rSy + 4, rm.w - 8, rSH - 8, 5);
        ctx.fill();
        const lampGx = clamp(rm.desk.x + 22, rm.x + 26, rm.x + rm.w - 26);
        const lampGy = clamp(toSy(rm.desk.y) + 8, rSy + 22, rSy + rSH - 22);
        ctx.fillStyle = sleepingHere ? 'rgba(254, 240, 138, 0.09)' : 'rgba(254, 240, 138, 0.17)';
        ctx.beginPath();
        ctx.ellipse(lampGx, lampGy, 28, 21, 0, 0, Math.PI * 2);
        ctx.fill();

        // Cozy amber-terracotta dorm bedside rug
        ctx.fillStyle = sleepingHere ? 'rgba(56, 189, 248, 0.22)' : 'rgba(245, 158, 11, 0.26)';
        roundRectPath(ctx, rm.x + rm.w * 0.5 - 20, rSy + rSH * 0.5 - 12, 46, 38, 6);
        ctx.fill();
        ctx.strokeStyle = sleepingHere ? 'rgba(125, 211, 252, 0.35)' : 'rgba(253, 224, 71, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        drawCobweb(ctx, rm.x + 5, rm.y + 5, 16, 1, 1);
      } else {
        // Haunted Cold Teal-Slate Empty Supply Dormitory Room
        ctx.fillStyle = '#1B3140';
        ctx.fillRect(rm.x, rSy, rm.w, rSH + 0.6);
        ctx.strokeStyle = 'rgba(10, 24, 34, 0.52)';
        ctx.lineWidth = 1;
        for (let py = rSy + 12; py < rSy + rSH; py += 12) {
          ctx.beginPath();
          ctx.moveTo(rm.x + 3, py);
          ctx.lineTo(rm.x + rm.w - 3, py);
          ctx.stroke();
        }
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.36)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(rm.x + rm.w * 0.5, rSy + rSH * 0.55, 30, 23, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        drawCobweb(ctx, rm.x + 5, rm.y + 5, 22, 1, 1);
        drawCobweb(ctx, rm.x + rm.w - 5, rm.y + rm.h - 5, 18, -1, -1);
        drawClawScratch(ctx, rm.x + rm.w * 0.35, rm.y + rm.h * 0.72, 0.38);
      }

      // Clear 30° Floor Doorway Threshold Mat / Warm Light Spill for instant entrance readability
      if (!rm.doorLocked) {
        const dmX = rm.doorMid.x;
        const dmSy = toSy(rm.doorMid.y);
        ctx.fillStyle = (rm.discovered && rm.hasBed)
          ? 'rgba(251, 191, 36, 0.28)'
          : 'rgba(148, 163, 184, 0.22)';
        if (rm.doorSeg.horiz) {
          roundRectPath(ctx, dmX - 18, dmSy - 8, 36, 16, 4);
        } else {
          roundRectPath(ctx, dmX - 11, dmSy - 16, 22, 32, 4);
        }
        ctx.fill();
      }
      drawClawScratch(ctx, rm.doorOutside.x, rm.doorOutside.y, -0.26);
    }

    // 1F. Raycast-Occluded Crimson Vision Cones Projected onto the 30° Tilted Floor!
    for (let i = 0; i < hunters.length; i++) {
      const h = hunters[i];
      if (h.state === 'stunned' || h.state === 'retreat') continue;
      const rays = 16;
      ctx.fillStyle = h.state === 'chase' ? 'rgba(239, 68, 68, 0.28)' : 'rgba(220, 38, 38, 0.17)';
      ctx.beginPath();
      ctx.moveTo(h.x, toSy(h.y));
      for (let s = 0; s <= rays; s++) {
        const a = h.angle - VISION_HALF_ANGLE + (s / rays) * (VISION_HALF_ANGLE * 2);
        const hit = castVisionRay(h.x, h.y, a, VISION_RANGE);
        ctx.lineTo(hit.x, toSy(hit.y));
      }
      ctx.closePath();
      ctx.fill();
    }

    // =========================================================================
    // PASS 2: TRUE PAINTER'S ALGORITHM Y-SORTED 30° OBLIQUE 2.5D SOLIDS!
    // =========================================================================
    const solids = [];

    // 2A. 3D Extruded Brick Walls
    for (let i = 0; i < wallSegments.length; i++) {
      const seg = wallSegments[i];
      solids.push({
        sortY: seg.horiz ? seg.y1 : Math.max(seg.y1, seg.y2) - 2,
        draw: () => drawBrickWall25D(ctx, seg, WALL_THICK),
      });
    }

    // 2B. 3D Extruded Iron Doors, 3D Desks + Brass Lamps, and 3D Beds!
    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      const dSeg = rm.doorSeg;
      solids.push({
        sortY: dSeg.horiz ? dSeg.y1 + 0.1 : Math.max(dSeg.y1, dSeg.y2) - 1.5,
        draw: () => drawDormIronDoor25D(ctx, rm),
      });

      if (rm.discovered && rm.hasBed) {
        const sleepingHere = player.sleeping && player.sleepRoom === rm;
        const besideHere = !player.sleeping && isPlayerBesideBed(rm);
        solids.push({
          sortY: rm.desk.y + 10,
          draw: () => drawDormDesk25D(ctx, rm.desk.x, rm.desk.y),
        });
        if (rm.bed) {
          solids.push({
            sortY: rm.bed.y + 18,
            draw: () => drawDormBed25D(ctx, rm.bed, rm, sleepingHere, besideHere, t, assets),
          });
        }
      }
    }

    // 2C. Pickup Escape Props inside Empty Rooms
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.taken) continue;
      const rm = rooms.find((r) => r.id === it.roomId);
      if (rm && !rm.discovered) continue;
      solids.push({
        sortY: it.y,
        draw: () => {
          const isy = toSy(it.y);
          const bob = Math.sin(t * 5 + i) * 3;
          ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
          ctx.beginPath();
          ctx.ellipse(it.x, isy + 4, 15, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = it.kind === 'fish' ? 'rgba(56, 189, 248, 0.26)' : 'rgba(250, 204, 21, 0.26)';
          ctx.beginPath();
          ctx.arc(it.x, isy - 8 + bob, 19, 0, Math.PI * 2);
          ctx.fill();
          if (it.kind === 'fish') {
            drawSprite(ctx, assets.getProp('prop_fish'), it.x, isy - 8 + bob, 32, 32);
            fillFittedText(ctx, '护身咸鱼', it.x, isy + 15, 58, 9.8, {
              weight: 900,
              color: '#7DD3FC',
              strokeColor: '#0F172A',
              strokeWidth: 2.5,
            });
          } else {
            fillFittedText(ctx, '⚡', it.x, isy - 8 + bob, 26, 19, { weight: 900, color: '#FDE047' });
            fillFittedText(ctx, '疾跑鞋', it.x, isy + 15, 54, 9.8, {
              weight: 900,
              color: '#FDE047',
              strokeColor: '#0F172A',
              strokeWidth: 2.5,
            });
          }
        },
      });
    }

    // 2D. Upright Eggy Protagonist standing on the 30° tilted floor (when awake!)
    if (!player.sleeping) {
      solids.push({
        sortY: player.y,
        draw: () => {
          const psy = toSy(player.y);
          const eggyPose = Math.hypot(player.vx, player.vy) > 12
            ? ['red', ['run1', 'run2', 'run3'][Math.floor(player.runAnim) % 3]]
            : ['yellow', 'std'];
          // Grounded 30° oblique contact shadow & warm halo right under Eggy's feet
          ctx.fillStyle = 'rgba(4, 8, 18, 0.45)';
          ctx.beginPath();
          ctx.ellipse(player.x, psy + 3, 15, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(254, 240, 138, 0.24)';
          ctx.beginPath();
          ctx.ellipse(player.x, psy + 2, 18, 9, 0, 0, Math.PI * 2);
          ctx.fill();
          if (player.hasFishShield) {
            ctx.strokeStyle = '#38BDF8';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.ellipse(player.x, psy + 2, 23 + Math.sin(t * 7) * 2, 12, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          drawSprite(ctx, assets.getEggy(eggyPose[0], eggyPose[1]), player.x, psy + 4, 42, 42, {
            flipX: player.facingX < 0,
            anchorY: 0.84,
          });
        },
      });
    }

    // 2E. Towering Upright Fierce Ghosts standing on the 30° tilted floor!
    for (let i = 0; i < hunters.length; i++) {
      const h = hunters[i];
      solids.push({
        sortY: h.y,
        draw: () => {
          const hsy = toSy(h.y);
          for (let tr = 0; tr < h.trail.length; tr++) {
            const ghost = h.trail[tr];
            drawSprite(ctx, assets.getHunter(h.id), ghost.x, toSy(ghost.y) + 5, 56, 56, {
              flipX: ghost.flipX,
              alpha: ghost.life * 0.70,
              anchorY: 0.84,
            });
          }
          // Grounded dread floor shadow + crimson aura
          ctx.fillStyle = 'rgba(4, 6, 14, 0.50)';
          ctx.beginPath();
          ctx.ellipse(h.x, hsy + 4, 20, 9, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = h.state === 'chase' ? 'rgba(239, 68, 68, 0.34)' : 'rgba(185, 28, 28, 0.22)';
          ctx.beginPath();
          ctx.ellipse(h.x, hsy + 2, 24 + Math.sin(t * 7 + i) * 2.5, 12, 0, 0, Math.PI * 2);
          ctx.fill();

          if (h.state === 'inspect_door' && h.inspectTimer > 0 && h.targetRoom) {
            const pct = clamp(h.inspectTimer / 1.05, 0, 1);
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.90)';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.arc(h.x, hsy - 18, 30, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * pct);
            ctx.stroke();
          }

          drawSprite(ctx, assets.getHunter(h.id), h.x, hsy + 5, 60, 60, {
            flipX: h.facingX < 0,
            rot: h.state === 'stunned' ? t * 8 : Math.sin(t * 6 + i) * 0.06,
            anchorY: 0.84,
          });

          const eyeDir = h.facingX < 0 ? -1 : 1;
          ctx.fillStyle = h.state === 'stunned' ? '#FDE047' : '#FF1E42';
          ctx.beginPath();
          ctx.arc(h.x + eyeDir * 3 - 4, hsy - 29, 2.5, 0, Math.PI * 2);
          ctx.arc(h.x + eyeDir * 3 + 3, hsy - 29, 2.5, 0, Math.PI * 2);
          ctx.fill();
        },
      });
    }

    solids.sort((a, b) => a.sortY - b.sortY);
    for (let i = 0; i < solids.length; i++) {
      solids[i].draw();
    }

    // =========================================================================
    // PASS 3: TOP ROOF CORNICE CAPS, LANTERNS, WELDING SPARKS & FLOATING LABELS
    // =========================================================================
    // Masonry wall intersection roof caps (at roof elevation `toSy(p.y) - WALL_H`)
    for (let i = 0; i < pillarPoints.length; i++) {
      const p = pillarPoints[i];
      const py = toSy(p.y) - WALL_H;
      ctx.fillStyle = '#52688A';
      roundRectPath(ctx, p.x - 4.8, py - 3.6, 9.6, 9.6, 2.2);
      ctx.fill();
      ctx.fillStyle = '#9BB1D1';
      roundRectPath(ctx, p.x - 4.6, py - 4.8, 9.2, 8.6, 2.2);
      ctx.fill();
    }

    // Flickering Eerie Red Corridor Sconce Lanterns mounted on upper brick facades
    for (let i = 0; i < lamps.length; i++) {
      const lp = lamps[i];
      const lsy = toSy(lp.y) - WALL_H * 0.45;
      const f = (Math.sin(t * 13 + lp.seed) > 0.88) ? 0.25 : flicker;
      ctx.fillStyle = `rgba(239, 68, 68, ${(0.15 * f).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(lp.x, lsy, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = f > 0.5 ? '#FCA5A5' : '#7F1D1D';
      ctx.beginPath();
      ctx.arc(lp.x, lsy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp Room Signboards (mounted neatly along each room's north cornice so walls never cover text!)
    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      const sleepingHere = player.sleeping && player.sleepRoom === rm;
      const rSy = toSy(rm.y);
      const rSH = rm.h * TILT_Y;
      if (!rm.discovered) {
        fillFittedText(ctx, `? ${rm.id}寝室`, rm.x + rm.w * 0.5, rSy + rSH * 0.44, rm.w - 16, 13, {
          weight: 900,
          color: '#CBD5E1',
          strokeColor: '#0F172A',
          strokeWidth: 3,
        });
        fillFittedText(ctx, '走近门口探看', rm.x + rm.w * 0.5, rSy + rSH * 0.64, rm.w - 16, 10, {
          weight: 800,
          color: '#94A3B8',
        });
      } else if (rm.hasBed) {
        fillFittedText(
          ctx,
          sleepingHere ? `🔒 ${rm.id}室 · 装睡中` : `🛏️ ${rm.id}室 · 有床安全房`,
          rm.x + rm.w * 0.5,
          rSy - WALL_H - 9,
          rm.w - 8,
          10.8,
          {
            weight: 900,
            color: sleepingHere ? '#BAE6FD' : '#FEF08A',
            strokeColor: '#1E120A',
            strokeWidth: 3.2,
          },
        );
      } else {
        fillFittedText(ctx, `⚠️ ${rm.id}室 · 无床捡道具`, rm.x + rm.w * 0.5, rSy - WALL_H - 9, rm.w - 8, 10.6, {
          weight: 900,
          color: '#FCA5A5',
          strokeColor: '#0F172A',
          strokeWidth: 3.2,
        });
      }
    }

    // Welding sparks & Floating Ghost State Tags above towering ghosts
    for (let i = 0; i < hunters.length; i++) {
      const h = hunters[i];
      const hsy = toSy(h.y);
      if (h.state === 'inspect_door' && h.inspectTimer > 0 && h.targetRoom && Math.sin(t * 28 + i) > 0.15) {
        const dm = h.targetRoom.doorMid;
        const dsy = toSy(dm.y) - WALL_H * 0.45;
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 2;
        for (let sp = 0; sp < 4; sp++) {
          const ang = (sp * 1.55) + (t * 9);
          const r1 = 4;
          const r2 = 12 + (sp % 2) * 6;
          ctx.beginPath();
          ctx.moveTo(dm.x + Math.cos(ang) * r1, dsy + Math.sin(ang) * r1);
          ctx.lineTo(dm.x + Math.cos(ang) * r2, dsy + Math.sin(ang) * r2);
          ctx.stroke();
        }
      }

      const tag = h.state === 'stunned'
        ? '💫 拍晕中!'
        : (h.state === 'inspect_door'
          ? `🚪 挠门查房 ${Math.max(0, h.inspectTimer).toFixed(1)}s`
          : (h.state === 'chase' ? `🚨 ${h.name}·追击!` : (h.state === 'retreat' ? '离开中…' : `👁️ ${h.name}`)));
      drawBadge(ctx, h.x, hsy - 56, tag, {
        bg: h.state === 'chase'
          ? 'rgba(153, 27, 27, 0.95)'
          : (h.state === 'inspect_door' ? 'rgba(146, 64, 14, 0.95)' : 'rgba(15, 23, 42, 0.90)'),
        color: h.state === 'chase' || h.state === 'inspect_door' ? '#FEF08A' : '#FCA5A5',
        border: h.state === 'chase' ? '#EF4444' : (h.state === 'inspect_door' ? '#F59E0B' : '#7F1D1D'),
        fontSize: 10,
        padX: 6,
        h: 19,
        maxWidth: 118,
      });
    }

    // Drifting Pale Moonlight Mist Particles
    for (let i = 0; i < mistParticles.length; i++) {
      const mp = mistParticles[i];
      const a = 0.045 + Math.sin(t * 1.4 + mp.phase) * 0.02;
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
    // Light outer midnight frame border only (center 90% stays 100% clear!)
    ctx.strokeStyle = 'rgba(8, 13, 26, 0.22)';
    ctx.lineWidth = 18;
    ctx.strokeRect(0, 0, w, h);

    let minD = Infinity;
    let chasing = false;
    for (let i = 0; i < hunters.length; i++) {
      const d = hypot2(hunters[i].x, hunters[i].y, player.x, player.y);
      if (d < minD) minD = d;
      if (hunters[i].state === 'chase') chasing = true;
    }
    if (!player.sleeping && (chasing || minD < 225)) {
      const intensity = chasing ? (0.36 + Math.abs(Math.sin(t * 7)) * 0.22) : clamp((225 - minD) / 225, 0, 1) * 0.28;
      ctx.strokeStyle = `rgba(220, 38, 38, ${intensity.toFixed(3)})`;
      ctx.lineWidth = 24;
      ctx.strokeRect(0, 0, w, h);
    }

    if (lightningFlash > 0.05) {
      ctx.fillStyle = `rgba(186, 230, 253, ${(lightningFlash * 0.16).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  /**
   * Top-Right 9x9 Thin-Wall Architectural Dormitory Radar Minimap!
   */
  function drawThinWallMinimap(ctx, safe) {
    const cell = 8.4;
    const mapSz = Math.round(GRID_N * cell); // 76x76
    const mx = Math.round(safe.right - mapSz - 10);
    const my = Math.round(safe.top + 42);
    const scale = mapSz / BLD_SIZE;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 16, 30, 0.92)';
    roundRectPath(ctx, mx - 5, my - 5, mapSz + 10, mapSz + 21, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.48)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Corridor base
    ctx.fillStyle = '#1E2D44';
    ctx.fillRect(mx, my, mapSz, mapSz);

    // Rooms on minimap
    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      const rx = mx + rm.c0 * cell;
      const ry = my + rm.r0 * cell;
      const rw = (rm.c1 - rm.c0 + 1) * cell;
      const rh = (rm.r1 - rm.r0 + 1) * cell;
      ctx.fillStyle = !rm.discovered
        ? 'rgba(100, 116, 139, 0.45)'
        : (rm.hasBed && !rm.bedBroken ? 'rgba(251, 191, 36, 0.72)' : 'rgba(248, 113, 113, 0.48)');
      ctx.fillRect(rx, ry, rw, rh);
    }

    // EXIT cell (8, 0)
    ctx.fillStyle = '#10B981';
    ctx.fillRect(mx + 8 * cell, my, cell, cell);

    // Thin walls on minimap!
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i < wallSegments.length; i++) {
      const s = wallSegments[i];
      ctx.moveTo(mx + (s.x1 - PAD) * scale, my + (s.y1 - PAD) * scale);
      ctx.lineTo(mx + (s.x2 - PAD) * scale, my + (s.y2 - PAD) * scale);
    }
    ctx.stroke();

    // Pulsing EXIT beacon
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mx + 8.5 * cell, my + 0.5 * cell, 4 + Math.sin(t * 6) * 1.5, 0, Math.PI * 2);
    ctx.stroke();

    // Fierce Ghosts radar blips
    for (let i = 0; i < hunters.length; i++) {
      const hu = hunters[i];
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(mx + (hu.x - PAD) * scale, my + (hu.y - PAD) * scale, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player Eggy dot
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(mx + (player.x - PAD) * scale, my + (player.y - PAD) * scale, 3.2, 0, Math.PI * 2);
    ctx.fill();

    fillFittedText(ctx, '🧭 宿舍地图 (黄=安全房)', mx + mapSz * 0.5, my + mapSz + 8.5, mapSz + 4, 8.6, {
      weight: 800,
      color: '#CBD5E1',
    });
    ctx.restore();
  }

  /**
   * Off-screen Fierce Ghost directional danger radar arrows along viewport safe borders!
   * Prevents blind corner ambushes while preserving horror tension.
   */
  function drawOffscreenGhostArrows(ctx, w, h, safe) {
    const minX = safe.left + 32;
    const maxX = safe.right - 32;
    const minY = safe.top + 88;
    const maxY = safe.bottom - 86;
    const midX = w * 0.5;
    const midY = (minY + maxY) * 0.5;

    for (let i = 0; i < hunters.length; i++) {
      const hu = hunters[i];
      const sx = hu.x - camX;
      const sy = toSy(hu.y) - camY;
      const onScreen = sx >= safe.left + 8 && sx <= safe.right - 8 && sy >= safe.top + 42 && sy <= safe.bottom - 62;
      if (onScreen) continue;

      const dist = hypot2(hu.x, hu.y, player.x, player.y);
      const isChase = hu.state === 'chase';
      if (!isChase && dist > 360) continue;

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
      // Keep clear of top-right radar minimap
      if (ax > safe.right - 104 && ay < safe.top + 148) {
        ay = safe.top + 154;
      }

      const meters = Math.max(1, Math.round(dist / 28));
      const pulse = 0.78 + Math.sin(t * (isChase ? 11 : 6) + i) * 0.22;

      ctx.save();
      ctx.globalAlpha = pulse;
      // Directional pointer triangle
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      ctx.fillStyle = isChase ? '#EF4444' : '#F97316';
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

      // Compact distance badge tucked slightly inward from the triangle
      const bx = clamp(ax - cos * 22, safe.left + 44, safe.right - 44);
      const by = clamp(ay - sin * 18, safe.top + 88, safe.bottom - 88);
      drawBadge(ctx, bx, by, isChase ? `🚨 ${meters}m` : `👁️ ${meters}m`, {
        bg: isChase ? 'rgba(153, 27, 27, 0.94)' : 'rgba(124, 45, 18, 0.90)',
        color: '#FEF08A',
        border: isChase ? '#EF4444' : '#FB923C',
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

    const totalDist = hypot2(startPos.x, startPos.y, exitZone.cx, exitZone.cy);
    const curDist = hypot2(player.x, player.y, exitZone.cx, exitZone.cy);
    const progPct = clamp(Math.round((1 - curDist / totalDist) * 100), 0, 99);
    drawBadge(ctx, cx - 6, hudY, `🚪 出口 ${progPct}%`, {
      bg: 'rgba(6, 78, 59, 0.88)',
      color: '#A7F3D0',
      border: '#10B981',
      fontSize: 12,
      h: 26,
      padX: 9,
      maxWidth: 112,
    });

    const anyChase = hunters.some((hu) => hu.state === 'chase');
    const stText = player.sleeping ? '🔒 装睡中' : (anyChase ? '🚨 追击!' : '🌙 潜行');
    drawBadge(ctx, safe.right - 64, hudY, stText, {
      bg: player.sleeping ? 'rgba(12, 74, 110, 0.92)' : (anyChase ? 'rgba(153, 27, 27, 0.95)' : 'rgba(15, 23, 42, 0.92)'),
      color: player.sleeping ? '#BAE6FD' : (anyChase ? '#FEF08A' : '#CBD5E1'),
      border: player.sleeping ? '#38BDF8' : (anyChase ? '#EF4444' : '#475569'),
      fontSize: 11,
      h: 26,
      padX: 8,
      maxWidth: 82,
    });

    // Thin-Wall Architectural Minimap Radar
    drawThinWallMinimap(ctx, safe);

    // Off-screen Ghost Danger Radar Arrows
    if (gameState === 'playing') {
      drawOffscreenGhostArrows(ctx, w, h, safe);
    }

    // Floating Guidance Banner positioned cleanly to the left of the top-right radar minimap
    if (banner.timer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, banner.timer * 2.2);
      const availLeftW = Math.max(152, safe.width - 102);
      const banCx = safe.left + availLeftW * 0.5;
      drawBadge(ctx, banCx, safe.top + 56, banner.text, {
        bg: 'rgba(12, 18, 34, 0.94)',
        color: banner.color,
        border: banner.border,
        fontSize: 10.6,
        h: 25,
        padX: 8,
        maxWidth: availLeftW,
      });
      ctx.restore();
    }

    // Virtual Joystick visual feedback
    if (joy.active && joy.moved) {
      ctx.save();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(joy.startX, joy.startY, 40, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.72)';
      ctx.beginPath();
      ctx.arc(joy.startX + joy.dx * 36, joy.startY + joy.dy * 36, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Bottom Strict Bedside Sleep / Wake-Up Action Pill (ONLY activates when standing right beside a bed!)
    const bedsideRoom = findBedsideRoom();
    const inBedRoom = !bedsideRoom && !player.sleeping ? findCurrentBedRoom() : null;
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
        subLabel: '已到床旁 · 点击锁门装睡退鬼',
        bg: '#2563EB',
        bgBottom: '#1E3A8A',
        text: '#FEF08A',
        border: '#60A5FA',
        fontSize: 16.5,
        shimmer: t,
      });
    } else if (inBedRoom) {
      drawBadge(ctx, cx, actionBtnRect.y + 30, `🛏️ 继续拖动靠近 ${inBedRoom.id}室 单人床旁才能上床装睡`, {
        bg: 'rgba(30, 58, 138, 0.90)',
        color: '#FEF08A',
        border: '#60A5FA',
        fontSize: 11.4,
        h: 28,
        padX: 12,
        maxWidth: bridge.getSymSafeWidth(actionBtnRect.y + 30, 44),
      });
    } else {
      drawBadge(ctx, cx, actionBtnRect.y + 30, '按住拖动走位 · 猛鬼更快！走到床旁点按钮装睡', {
        bg: 'rgba(12, 18, 34, 0.88)',
        color: '#E2E8F0',
        border: 'rgba(148, 163, 184, 0.42)',
        fontSize: 11.4,
        h: 28,
        padX: 12,
        maxWidth: bridge.getSymSafeWidth(actionBtnRect.y + 30, 44),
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
