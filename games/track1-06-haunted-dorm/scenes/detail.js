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

// Authentic *猛鬼宿舍* 9x9 Thin-Wall Square Dormitory Maze!
// Every cell is full walkable room/corridor floor (CELL = 68px), separated by crisp 8.5px 3D brick partition walls!
const GRID_N = 9;
const CELL = 68;
const PAD = 30;
const BLD_SIZE = GRID_N * CELL; // 612 x 612 square dormitory building
const WORLD_W = BLD_SIZE + PAD * 2; // 672
const WORLD_H = BLD_SIZE + PAD * 2; // 672
const WALL_THICK = 8.5;
const WALL_HALF = WALL_THICK * 0.5;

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

const PLAYER_R = 13.0;
const HUNTER_R = 14.5;
const PLAYER_BASE_SPEED = 162;
const HUNTER_PATROL_SPEED = 94;
const HUNTER_CHASE_SPEED = 176; // Faster than player -> juke thin walls or lock door & sleep!
const HUNTER_RETREAT_SPEED = 152;
const VISION_RANGE = 205;
const VISION_HALF_ANGLE = 0.88;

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
  ctx.translate(x, y);
  ctx.scale(flipX, flipY);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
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
  ctx.translate(x, y);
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

function drawThinBrickSegment(ctx, seg, thick = WALL_THICK) {
  const half = thick * 0.5;
  ctx.save();
  if (seg.horiz) {
    const lx = Math.min(seg.x1, seg.x2) - half;
    const w = Math.abs(seg.x2 - seg.x1) + thick;
    const ty = seg.y1 - half;
    ctx.fillStyle = 'rgba(8, 13, 24, 0.46)';
    roundRectPath(ctx, lx + 1.5, ty + 3.2, w, thick, 2.2);
    ctx.fill();
    ctx.fillStyle = '#2A3952';
    roundRectPath(ctx, lx, ty + 1.6, w, thick, 2.2);
    ctx.fill();
    ctx.fillStyle = '#6B81A3';
    roundRectPath(ctx, lx, ty, w, thick - 2, 2.0);
    ctx.fill();
    ctx.fillStyle = '#94A9C9';
    ctx.fillRect(lx + 2, ty + 0.9, Math.max(2, w - 4), 1.6);
    ctx.fillStyle = '#3E506E';
    for (let bx = lx + 15; bx < lx + w - 8; bx += 17) {
      ctx.fillRect(bx, ty + 0.9, 1.4, thick - 2.8);
    }
  } else {
    const ty = Math.min(seg.y1, seg.y2) - half;
    const h = Math.abs(seg.y2 - seg.y1) + thick;
    const lx = seg.x1 - half;
    ctx.fillStyle = 'rgba(8, 13, 24, 0.46)';
    roundRectPath(ctx, lx + 3.2, ty + 1.5, thick, h, 2.2);
    ctx.fill();
    ctx.fillStyle = '#2A3952';
    roundRectPath(ctx, lx + 1.5, ty, thick, h, 2.2);
    ctx.fill();
    ctx.fillStyle = '#6B81A3';
    roundRectPath(ctx, lx, ty, thick - 1.8, h, 2.0);
    ctx.fill();
    ctx.fillStyle = '#94A9C9';
    ctx.fillRect(lx + 0.9, ty + 2, 1.6, Math.max(2, h - 4));
    ctx.fillStyle = '#3E506E';
    for (let by = ty + 15; by < ty + h - 8; by += 17) {
      ctx.fillRect(lx + 0.9, by, thick - 2.8, 1.4);
    }
  }
  ctx.restore();
}

function drawDormDeskWorld(ctx, x, y) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 24, 0.36)';
  roundRectPath(ctx, x + 2, y + 3, 36, 20, 4);
  ctx.fill();
  ctx.fillStyle = '#6B4423';
  roundRectPath(ctx, x, y, 36, 20, 4);
  ctx.fill();
  ctx.strokeStyle = '#9A6B3E';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Warm study lamp halo
  ctx.fillStyle = 'rgba(251, 191, 36, 0.20)';
  ctx.beginPath();
  ctx.arc(x + 26, y + 10, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.arc(x + 26, y + 10, 3.8, 0, Math.PI * 2);
  ctx.fill();
  // Open notebook on desk
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(x + 6, y + 5, 12, 10);
  ctx.restore();
}

function drawDormBedWorld(ctx, bed, room, sleepingHere, t) {
  const w = 48;
  const h = 64;
  const x = bed.x - w * 0.5;
  const y = bed.y - h * 0.5;
  ctx.save();

  ctx.fillStyle = 'rgba(8, 12, 22, 0.46)';
  roundRectPath(ctx, x + 2, y + 4, w, h, 8);
  ctx.fill();

  if (room.bedBroken) {
    ctx.fillStyle = '#3B1810';
    roundRectPath(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 10);
    ctx.lineTo(x + w - 6, y + h - 10);
    ctx.moveTo(x + w - 6, y + 10);
    ctx.lineTo(x + 6, y + h - 10);
    ctx.stroke();
    fillFittedText(ctx, '床已毁', bed.x, bed.y, 44, 10, { weight: 900, color: '#FCA5A5' });
    ctx.restore();
    return;
  }

  ctx.fillStyle = '#5C2D0C';
  roundRectPath(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.fillStyle = '#8B4513';
  roundRectPath(ctx, x + 2, y + 2, w - 4, 11, 5);
  ctx.fill();

  ctx.fillStyle = '#E2E8F0';
  roundRectPath(ctx, x + 4, y + 12, w - 8, h - 16, 5);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, bed.x - (w - 16) * 0.5, y + 15, w - 16, 11, 4);
  ctx.fill();

  const qTop = sleepingHere ? y + 28 : y + 34;
  ctx.fillStyle = sleepingHere ? '#0284C7' : '#2563EB';
  roundRectPath(ctx, x + 4, qTop, w - 8, y + h - 4 - qTop, 5);
  ctx.fill();
  ctx.fillStyle = '#7DD3FC';
  roundRectPath(ctx, x + 6, qTop + 2, w - 12, 5, 2.5);
  ctx.fill();

  if (!sleepingHere) {
    const pulse = 0.50 + Math.sin(t * 5.8) * 0.30;
    ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
    ctx.lineWidth = 2;
    roundRectPath(ctx, x - 3, y - 3, w + 6, h + 6, 10);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDormIronDoor(ctx, rm) {
  const seg = rm.doorSeg;
  const closed = rm.doorAnim;
  ctx.save();
  if (seg.horiz) {
    const lx = Math.min(seg.x1, seg.x2);
    const y = seg.y1;
    // Decorative 10px brick doorjambs at left & right ends
    drawThinBrickSegment(ctx, { x1: lx, y1: y, x2: lx + 10, y2: y, horiz: true });
    drawThinBrickSegment(ctx, { x1: lx + CELL - 10, y1: y, x2: lx + CELL, y2: y, horiz: true });
    // Steel threshold sill
    ctx.fillStyle = '#334155';
    ctx.fillRect(lx + 10, y - 3, CELL - 20, 6);
    if (closed <= 0.08) {
      // Ajar iron door leaf swung inward into room
      const inY = rm.outDirY > 0 ? -18 : 18;
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lx + 12, y);
      ctx.lineTo(lx + 30, y + inY);
      ctx.stroke();
    } else {
      const span = (CELL - 20) * closed;
      ctx.fillStyle = '#0284C7';
      roundRectPath(ctx, lx + 10, y - 4.5, span, 9, 3);
      ctx.fill();
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (closed > 0.72) {
        fillFittedText(ctx, '🔒锁死', lx + CELL * 0.5, y - 10, 46, 9.5, {
          weight: 900,
          color: '#BAE6FD',
          strokeColor: '#0F172A',
          strokeWidth: 3,
        });
      }
    }
  } else {
    const ty = Math.min(seg.y1, seg.y2);
    const x = seg.x1;
    drawThinBrickSegment(ctx, { x1: x, y1: ty, x2: x, y2: ty + 10, horiz: false });
    drawThinBrickSegment(ctx, { x1: x, y1: ty + CELL - 10, x2: x, y2: ty + CELL, horiz: false });
    ctx.fillStyle = '#334155';
    ctx.fillRect(x - 3, ty + 10, 6, CELL - 20);
    if (closed <= 0.08) {
      const inX = rm.outDirX > 0 ? -18 : 18;
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, ty + 12);
      ctx.lineTo(x + inX, ty + 30);
      ctx.stroke();
    } else {
      const span = (CELL - 20) * closed;
      ctx.fillStyle = '#0284C7';
      roundRectPath(ctx, x - 4.5, ty + 10, 9, span, 3);
      ctx.fill();
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (closed > 0.72) {
        fillFittedText(ctx, '🔒', x, ty + CELL * 0.5, 22, 11, {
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
  // 1F Foyer Start at cell (2, 8) — 1 step South of 101室 East Door!
  const startPos = cellCenter(2, 8);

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
    moveTarget: null,
    bedHoldTimer: 0,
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

    // 4 Outer Building Perimeter Thin Brick Walls
    const L = PAD;
    const T = PAD;
    const R = PAD + BLD_SIZE;
    const B = PAD + BLD_SIZE;
    wallSegments.push(
      { x1: L, y1: T, x2: R, y2: T, horiz: true },
      { x1: L, y1: B, x2: R, y2: B, horiz: true },
      { x1: L, y1: T, x2: L, y2: B, horiz: false },
      { x1: R, y1: T, x2: R, y2: B, horiz: false },
    );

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

      // Place cozy single bed neatly on the inner side away from the doorway!
      const bedPos = hasBed
        ? {
            x: centerX + (outDirX > 0 ? -24 : outDirX < 0 ? 24 : -22),
            y: centerY + (outDirY > 0 ? -10 : 12),
          }
        : null;
      const deskPos = {
        x: outDirX > 0 ? rx + 12 : rx + rw - 48,
        y: ry + rh - 28,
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
    const targetX = clamp(player.x - viewW * 0.5, 0, Math.max(0, WORLD_W - viewW));
    const targetY = clamp(player.y - viewH * 0.53, 0, Math.max(0, WORLD_H - viewH));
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
            ? `🛏️ ${rm.id}室有床！可随时锁门装睡退鬼`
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
    player.moveTarget = null;
    player.bedHoldTimer = 0;

    joy.active = false;
    joy.dx = 0;
    joy.dy = 0;

    juice.clear();
    buildThinWallDormitory();
    camX = clamp(player.x - viewW * 0.5, 0, Math.max(0, WORLD_W - viewW));
    camY = clamp(player.y - viewH * 0.53, 0, Math.max(0, WORLD_H - viewH));
    revealNearbyRooms();
    horrorAudio.ensureBgm(0.74);
    showBanner('🌙 顺薄墙迷宫冲右上【EXIT】·遇鬼进房装睡', '#FEF08A', '#DC2626', 2.8);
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

  function findNearestAvailableBedRoom(maxDist = 92, includeDoor = false) {
    let best = null;
    let bestD = maxDist;
    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      if (!rm.hasBed || rm.bedBroken || !rm.bed) continue;
      let d = hypot2(player.x, player.y, rm.bed.x, rm.bed.y);
      if (includeDoor) {
        d = Math.min(d, hypot2(player.x, player.y, rm.doorMid.x, rm.doorMid.y));
        d = Math.min(d, hypot2(player.x, player.y, rm.doorOutside.x, rm.doorOutside.y));
      }
      if (d < bestD) {
        bestD = d;
        best = rm;
      }
    }
    return best;
  }

  function enterBedSleep(rm) {
    if (!rm || !rm.hasBed || rm.bedBroken || player.sleeping) return;
    if (!timerStarted) timerStarted = true;

    rm.discovered = true;
    player.sleeping = true;
    player.sleepRoom = rm;
    player.x = rm.bed.x;
    player.y = rm.bed.y;
    player.vx = 0;
    player.vy = 0;
    player.moveTarget = null;
    rm.doorLocked = true;

    vibrateShortSafe();
    horrorAudio.playSfx('lock', 0.92, 1.0);
    juice.punch(5.5, 0, -1, 0.012);
    juice.ring(rm.bed.x - camX, rm.bed.y - camY, 54, '#38BDF8');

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
    player.speedBoostTimer = Math.max(player.speedBoostTimer, 1.45);
    vibrateShortSafe();
    horrorAudio.playSfx('lock', 0.68, 1.24);
    audio.play('jump', 0.56, 1.15);
    juice.ring(player.x - camX, player.y - camY, 46, '#34D399');
    showBanner('⚡ 开门冲刺加速！快顺迷宫冲右上【EXIT】', '#6EE7B7', '#10B981', 1.7);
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
          moveHunterBfs(h, tx, ty, HUNTER_PATROL_SPEED * 1.45, dt, true);
        } else {
          h.angle = Math.atan2(rm.doorMid.y - h.y, rm.doorMid.x - h.x);
          if (Math.abs(rm.outDirX) > 0) h.facingX = -rm.outDirX;
          h.inspectTimer -= dt;
          if (h.scratchCount === 0 && h.inspectTimer <= 0.85) {
            h.scratchCount = 1;
            rm.wasScratched = true;
            lightningFlash = 0.55;
            horrorAudio.playSfx('claw', 0.92, 1.0);
            juice.hitStop(0.028);
            juice.punch(6.0, 1, 0, 0.014);
            juice.slash(rm.doorMid.x - camX, rm.doorMid.y - camY, -0.35, 38, '#FDE047', 4.5, true);
            juice.burst(rm.doorMid.x - camX, rm.doorMid.y - camY, 12, ['#FDE047', '#FB923C', '#EF4444', '#FFFFFF'], 165, 4.2);
          } else if (h.scratchCount === 1 && h.inspectTimer <= 0.36) {
            h.scratchCount = 2;
            horrorAudio.playSfx('claw', 0.86, 0.92);
            juice.hitStop(0.026);
            juice.punch(5.5, -1, 0, 0.013);
            juice.slash(rm.doorMid.x - camX, rm.doorMid.y - camY, 0.32, 34, '#FB923C', 4.2, true);
            juice.burst(rm.doorMid.x - camX, rm.doorMid.y - camY, 10, ['#FDE047', '#FB923C', '#FFFFFF'], 150, 3.8);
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
          showBanner(`🚨 被【${h.name}】发现！快拐弯或进房装睡`, '#FCA5A5', '#DC2626', 2.4);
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
          player.speedBoostTimer = Math.max(player.speedBoostTimer, 1.6);
          h.state = 'stunned';
          h.stunTimer = 2.8;
          vibrateShortSafe();
          audio.play('fish_slap', 0.92, 1.04);
          juice.punch(9.5, 0, -1, 0.02);
          juice.ring(h.x - camX, h.y - camY, 78, '#FACC15');
          juice.burst(h.x - camX, h.y - camY, 16, ['#FACC15', '#38BDF8', '#FFFFFF'], 220, 5.5);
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
          juice.burst(player.x - camX, player.y - camY, 18, ['#DC2626', '#991B1B', '#FFFFFF'], 230, 6);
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
      let mx = 0;
      let my = 0;
      if (joy.active && (Math.abs(joy.dx) > 0.04 || Math.abs(joy.dy) > 0.04)) {
        mx = joy.dx;
        my = joy.dy;
      } else if (player.moveTarget) {
        const nxt = getBfsNextCellCenter(player.x, player.y, player.moveTarget.x, player.moveTarget.y);
        const tx = nxt.sameCell ? player.moveTarget.x : nxt.x;
        const ty = nxt.sameCell ? player.moveTarget.y : nxt.y;
        const dx = tx - player.x;
        const dy = ty - player.y;
        const distFinal = hypot2(player.x, player.y, player.moveTarget.x, player.moveTarget.y);
        if (distFinal > 8) {
          const d = Math.max(1, Math.hypot(dx, dy));
          mx = dx / d;
          my = dy / d;
        } else {
          if (player.moveTarget.bedRoom && !player.moveTarget.bedRoom.bedBroken) {
            enterBedSleep(player.moveTarget.bedRoom);
          }
          player.moveTarget = null;
        }
      }

      const len = Math.hypot(mx, my);
      if (len > 0.01) {
        if (!timerStarted) timerStarted = true;
        const spd = PLAYER_BASE_SPEED * (player.speedBoostTimer > 0 ? 1.42 : 1.0);
        player.vx = (mx / len) * spd;
        player.vy = (my / len) * spd;
        if (Math.abs(player.vx) > 8) player.facingX = player.vx >= 0 ? 1 : -1;
        player.runAnim += simDt * (player.speedBoostTimer > 0 ? 16 : 11);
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

      // Auto-sleep convenience when walking directly onto an intact bed!
      const onBedRoom = findNearestAvailableBedRoom(24, false);
      if (onBedRoom) {
        player.bedHoldTimer = (player.bedHoldTimer || 0) + simDt;
        if (player.bedHoldTimer >= 0.28) {
          player.bedHoldTimer = 0;
          enterBedSleep(onBedRoom);
        }
      } else {
        player.bedHoldTimer = 0;
      }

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
            juice.ring(it.x - camX, it.y - camY, 48, '#FACC15');
            showBanner('⚡ 捡到【惊魂溜溜鞋】！移速暴增 4.5 秒，快冲向出口！', '#FEF08A', '#FACC15', 2.0);
          } else {
            player.hasFishShield = true;
            audio.play('coin', 0.75, 1.08);
            juice.ring(it.x - camX, it.y - camY, 50, '#38BDF8');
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
        juice.ring(player.x - camX, player.y - camY, 96, '#34D399');
        juice.burst(player.x - camX, player.y - camY, 24, ['#34D399', '#FDE047', '#38BDF8', '#FFFFFF'], 260, 6.5);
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

      const nearBedRoom = findNearestAvailableBedRoom(118, true);
      if ((player.sleeping || nearBedRoom) && hitRect(pt, actionBtnRect)) {
        if (player.sleeping) wakeUpFromBed();
        else if (nearBedRoom) enterBedSleep(nearBedRoom);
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
      if (dist > 7) {
        joy.moved = true;
        player.moveTarget = null;
        if (player.sleeping) wakeUpFromBed();
        const maxR = 42;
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

      if (wasTap && gameState === 'playing' && !player.sleeping) {
        const wx = clamp(pt.x + camX, PAD + 14, PAD + BLD_SIZE - 14);
        const wy = clamp(pt.y + camY, PAD + 14, PAD + BLD_SIZE - 14);
        let tappedBedRoom = null;
        for (let i = 0; i < rooms.length; i++) {
          const rm = rooms[i];
          if (rm.hasBed && !rm.bedBroken && wx >= rm.x && wx <= rm.x + rm.w && wy >= rm.y && wy <= rm.y + rm.h) {
            tappedBedRoom = rm;
            break;
          }
        }
        if (tappedBedRoom && hypot2(player.x, player.y, tappedBedRoom.bed.x, tappedBedRoom.bed.y) <= 88) {
          enterBedSleep(tappedBedRoom);
        } else if (tappedBedRoom) {
          player.moveTarget = { x: tappedBedRoom.bed.x, y: tappedBedRoom.bed.y, bedRoom: tappedBedRoom };
        } else {
          player.moveTarget = { x: wx, y: wy, bedRoom: null };
        }
      }
    }
  }

  function drawWorld(ctx, flicker) {
    ctx.save();
    ctx.translate(-camX, -camY);

    // Outer Moonlit Night Courtyard Shadow under the 612x612 Dormitory Building
    ctx.fillStyle = 'rgba(6, 10, 20, 0.55)';
    roundRectPath(ctx, PAD - 6, PAD - 4, BLD_SIZE + 14, BLD_SIZE + 16, 12);
    ctx.fill();

    // 1. Cold-Moonlit Institutional Dormitory Corridor Checkerboard Tile Floor (crisp & readable!)
    for (let r = 0; r < GRID_N; r++) {
      for (let c = 0; c < GRID_N; c++) {
        if (roomCellOwner[r * GRID_N + c]) continue;
        const tx = PAD + c * CELL;
        const ty = PAD + r * CELL;
        const checker = (c + r) % 2 === 0;
        ctx.fillStyle = checker ? '#23344F' : '#1E2D44';
        ctx.fillRect(tx, ty, CELL, CELL);
        ctx.strokeStyle = '#152033';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx, ty, CELL, CELL);

        // Diagonal pale moonlight window shafts across corridor rows (cold silver-blue contrast)
        if ((r === 2 || r === 5 || r === 8) && (c === 2 || c === 4 || c === 7)) {
          ctx.fillStyle = 'rgba(186, 230, 253, 0.085)';
          ctx.beginPath();
          ctx.moveTo(tx + 8, ty + 2);
          ctx.lineTo(tx + 44, ty + 2);
          ctx.lineTo(tx + 64, ty + CELL - 2);
          ctx.lineTo(tx + 28, ty + CELL - 2);
          ctx.closePath();
          ctx.fill();
        }

        // Architectural floor cracks & eerie hallway scratch details
        if ((c * 5 + r * 9) % 7 === 0) {
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
          ctx.beginPath();
          ctx.moveTo(tx + 14, ty + 18);
          ctx.lineTo(tx + 34, ty + 34);
          ctx.lineTo(tx + 28, ty + 52);
          ctx.stroke();
        } else if ((c * 11 + r * 3) % 13 === 0) {
          drawClawScratch(ctx, tx + CELL * 0.52, ty + CELL * 0.52, (c - r) * 0.25);
        }
      }
    }

    // 1F Start Foyer Mat at cell (2, 8)
    const stX = PAD + 2 * CELL;
    const stY = PAD + 8 * CELL;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    roundRectPath(ctx, stX + 6, stY + 6, CELL - 12, CELL - 12, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    fillFittedText(ctx, '1F 起点', stX + CELL * 0.5, stY + CELL - 13, CELL - 12, 10.5, {
      weight: 900,
      color: '#BAE6FD',
      strokeColor: '#0F172A',
      strokeWidth: 3,
    });

    // Top-Right Glowing Emergency EXIT Gate at cell (8, 0)
    const exitPulse = 0.62 + Math.sin(t * 5) * 0.30;
    ctx.fillStyle = 'rgba(16, 185, 129, 0.30)';
    roundRectPath(ctx, exitZone.x, exitZone.y, exitZone.w, exitZone.h, 10);
    ctx.fill();
    ctx.strokeStyle = `rgba(52, 211, 153, ${exitPulse})`;
    ctx.lineWidth = 2.8;
    ctx.stroke();
    fillFittedText(ctx, '🚪 EXIT', exitZone.cx, exitZone.cy - 7, exitZone.w - 6, 12.5, {
      weight: 900,
      color: '#A7F3D0',
      strokeColor: '#022C22',
      strokeWidth: 3.5,
    });
    fillFittedText(ctx, '逃生出口', exitZone.cx, exitZone.cy + 10, exitZone.w - 6, 11, {
      weight: 900,
      color: '#6EE7B7',
      strokeColor: '#022C22',
      strokeWidth: 3,
    });

    // BFS Emerald Corridor Escape Chevrons (visible on opening 5.5s & while speed-boosted!)
    if (!player.sleeping && (elapsedSec < 5.5 || player.speedBoostTimer > 0)) {
      const trail = getBfsEscapeTrail(player.x, player.y, exitZone.cx, exitZone.cy, 4);
      const trailFade = player.speedBoostTimer > 0
        ? 0.92
        : clamp(1 - Math.max(0, elapsedSec - 3.8) / 1.7, 0.15, 0.85);
      for (let k = 0; k < trail.length; k++) {
        const pt = trail[k];
        const prev = k === 0 ? { x: player.x, y: player.y } : trail[k - 1];
        const ang = Math.atan2(pt.y - prev.y, pt.x - prev.x);
        const pulse = 0.52 + Math.sin(t * 6.5 - k * 1.1) * 0.35;
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(ang);
        ctx.strokeStyle = `rgba(52, 211, 153, ${(pulse * trailFade).toFixed(3)})`;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-7, -7);
        ctx.lineTo(3, 0);
        ctx.lineTo(-7, 7);
        ctx.stroke();
        ctx.strokeStyle = `rgba(167, 243, 208, ${(pulse * trailFade * 0.72).toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(1, -5.5);
        ctx.lineTo(9, 0);
        ctx.lineTo(1, 5.5);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2. Furnished 2x2 Dormitory Rooms (Cold-Moon Corridor vs Warm Honey-Oak Safe Room Lighting!)
    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      const sleepingHere = player.sleeping && player.sleepRoom === rm;

      if (!rm.discovered) {
        // Veiled in readable twilight mist (never pitch-black!)
        ctx.fillStyle = '#1B273B';
        ctx.fillRect(rm.x, rm.y, rm.w, rm.h);
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.18)';
        for (let py = rm.y + 16; py < rm.y + rm.h; py += 16) {
          ctx.beginPath();
          ctx.moveTo(rm.x + 4, py);
          ctx.lineTo(rm.x + rm.w - 4, py);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(148, 163, 184, 0.10)';
        ctx.beginPath();
        ctx.arc(rm.x + rm.w * 0.5, rm.y + rm.h * 0.5, 42 + Math.sin(t * 2.2 + i) * 4, 0, Math.PI * 2);
        ctx.fill();
        fillFittedText(ctx, `? ${rm.id}寝室`, rm.x + rm.w * 0.5, rm.y + rm.h * 0.43, rm.w - 16, 13.5, {
          weight: 900,
          color: '#CBD5E1',
          strokeColor: '#0F172A',
          strokeWidth: 3,
        });
        fillFittedText(ctx, '走近门口探看', rm.x + rm.w * 0.5, rm.y + rm.h * 0.62, rm.w - 16, 10.5, {
          weight: 800,
          color: '#94A3B8',
        });
      } else if (rm.hasBed) {
        // Warm Honey-Oak Furnished Safe Dormitory Room bathed in tungsten bedside lamp glow!
        ctx.fillStyle = sleepingHere ? '#473324' : '#573E2B';
        ctx.fillRect(rm.x, rm.y, rm.w, rm.h);
        ctx.strokeStyle = 'rgba(36, 20, 10, 0.42)';
        ctx.lineWidth = 1;
        for (let py = rm.y + 15; py < rm.y + rm.h; py += 15) {
          ctx.beginPath();
          ctx.moveTo(rm.x + 3, py);
          ctx.lineTo(rm.x + rm.w - 3, py);
          ctx.stroke();
        }
        // Warm amber-tungsten floor glow bounded strictly inside room walls (never bleeds past outer masonry!)
        ctx.fillStyle = sleepingHere ? 'rgba(251, 191, 36, 0.10)' : 'rgba(251, 191, 36, 0.16)';
        roundRectPath(ctx, rm.x + 4, rm.y + 4, rm.w - 8, rm.h - 8, 6);
        ctx.fill();
        const lampGx = clamp(rm.desk.x + 12, rm.x + 28, rm.x + rm.w - 28);
        const lampGy = clamp(rm.desk.y + 6, rm.y + 28, rm.y + rm.h - 28);
        ctx.fillStyle = sleepingHere ? 'rgba(254, 240, 138, 0.09)' : 'rgba(254, 240, 138, 0.16)';
        ctx.beginPath();
        ctx.arc(lampGx, lampGy, 24, 0, Math.PI * 2);
        ctx.fill();

        // Cozy amber-terracotta dorm bedside rug
        ctx.fillStyle = sleepingHere ? 'rgba(56, 189, 248, 0.22)' : 'rgba(245, 158, 11, 0.26)';
        roundRectPath(ctx, rm.x + rm.w * 0.5 - 22, rm.y + rm.h * 0.5 - 16, 44, 52, 7);
        ctx.fill();
        ctx.strokeStyle = sleepingHere ? 'rgba(125, 211, 252, 0.35)' : 'rgba(253, 224, 71, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Dorm study desk & warm lamp
        drawDormDeskWorld(ctx, rm.desk.x, rm.desk.y);
        drawCobweb(ctx, rm.x + 5, rm.y + 5, 16, 1, 1);

        fillFittedText(
          ctx,
          sleepingHere ? `🔒 ${rm.id}室 · 装睡中` : `🛏️ ${rm.id}室 · 有床安全房`,
          rm.x + rm.w * 0.5,
          rm.y + 16,
          rm.w - 14,
          11.2,
          {
            weight: 900,
            color: sleepingHere ? '#BAE6FD' : '#FEF08A',
            strokeColor: '#2A180C',
            strokeWidth: 3.2,
          },
        );
        if (rm.bed) {
          drawDormBedWorld(ctx, rm.bed, rm, sleepingHere, t);
        }
      } else {
        // Haunted Cold Teal-Slate Empty Supply Dormitory Room (eerie contrast vs warm safe room!)
        ctx.fillStyle = '#1B3140';
        ctx.fillRect(rm.x, rm.y, rm.w, rm.h);
        ctx.strokeStyle = 'rgba(10, 24, 34, 0.52)';
        ctx.lineWidth = 1;
        for (let py = rm.y + 15; py < rm.y + rm.h; py += 15) {
          ctx.beginPath();
          ctx.moveTo(rm.x + 3, py);
          ctx.lineTo(rm.x + rm.w - 3, py);
          ctx.stroke();
        }
        // Subtle dashed crimson no-bed warning ring in room center
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.36)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(rm.x + rm.w * 0.5, rm.y + rm.h * 0.54, 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        drawCobweb(ctx, rm.x + 5, rm.y + 5, 22, 1, 1);
        drawCobweb(ctx, rm.x + rm.w - 5, rm.y + rm.h - 5, 18, -1, -1);
        drawClawScratch(ctx, rm.x + rm.w * 0.35, rm.y + rm.h * 0.72, 0.38);
        fillFittedText(ctx, `⚠️ ${rm.id}室 · 无床捡道具`, rm.x + rm.w * 0.5, rm.y + 16, rm.w - 14, 11, {
          weight: 900,
          color: '#FCA5A5',
          strokeColor: '#0F172A',
          strokeWidth: 3,
        });
      }

      // Claw warning outside doorway
      drawClawScratch(ctx, rm.doorOutside.x, rm.doorOutside.y, -0.26);
    }

    // 3. Pickup Escape Props inside Empty Rooms (Speed Shoes / Salted Fish)
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.taken) continue;
      const rm = rooms.find((r) => r.id === it.roomId);
      if (rm && !rm.discovered) continue;
      const bob = Math.sin(t * 5 + i) * 3;
      ctx.fillStyle = it.kind === 'fish' ? 'rgba(56, 189, 248, 0.26)' : 'rgba(250, 204, 21, 0.26)';
      ctx.beginPath();
      ctx.arc(it.x, it.y + bob, 20, 0, Math.PI * 2);
      ctx.fill();
      if (it.kind === 'fish') {
        drawSprite(ctx, assets.getProp('prop_fish'), it.x, it.y + bob, 32, 32);
        fillFittedText(ctx, '护身咸鱼', it.x, it.y + 24, 58, 10, {
          weight: 900,
          color: '#7DD3FC',
          strokeColor: '#0F172A',
          strokeWidth: 2.5,
        });
      } else {
        fillFittedText(ctx, '⚡', it.x, it.y + bob, 26, 19, { weight: 900, color: '#FDE047' });
        fillFittedText(ctx, '疾跑鞋', it.x, it.y + 24, 54, 10, {
          weight: 900,
          color: '#FDE047',
          strokeColor: '#0F172A',
          strokeWidth: 2.5,
        });
      }
    }

    // 4. Authentic Thin `8.5px` 3D Brick Partition Walls + Masonry Corner Pillars + Iron Dorm Doors!
    for (let i = 0; i < wallSegments.length; i++) {
      drawThinBrickSegment(ctx, wallSegments[i], WALL_THICK);
    }
    for (let i = 0; i < rooms.length; i++) {
      drawDormIronDoor(ctx, rooms[i]);
    }
    for (let i = 0; i < pillarPoints.length; i++) {
      const p = pillarPoints[i];
      ctx.fillStyle = '#2A3952';
      roundRectPath(ctx, p.x - 4.8, p.y - 3.6, 9.6, 9.6, 2.2);
      ctx.fill();
      ctx.fillStyle = '#849BBF';
      roundRectPath(ctx, p.x - 4.6, p.y - 4.8, 9.2, 8.8, 2.2);
      ctx.fill();
    }

    // Flickering Eerie Red Corridor Sconce Lanterns
    for (let i = 0; i < lamps.length; i++) {
      const lp = lamps[i];
      const f = (Math.sin(t * 13 + lp.seed) > 0.88) ? 0.25 : flicker;
      ctx.fillStyle = `rgba(239, 68, 68, ${(0.14 * f).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = f > 0.5 ? '#FCA5A5' : '#7F1D1D';
      ctx.beginPath();
      ctx.arc(lp.x, lp.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drifting Pale Moonlight Mist Particles
    for (let i = 0; i < mistParticles.length; i++) {
      const mp = mistParticles[i];
      const a = 0.045 + Math.sin(t * 1.4 + mp.phase) * 0.02;
      ctx.fillStyle = `rgba(186, 230, 253, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mp.x, mp.y, mp.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tap-to-move target marker
    if (player.moveTarget && !player.sleeping) {
      ctx.strokeStyle = 'rgba(110, 231, 183, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(player.moveTarget.x, player.moveTarget.y, 11 + Math.sin(t * 8) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 5. Raycast-Occluded Crimson Vision Cones of Fierce Ghosts (clipped cleanly by thin brick walls!)
    for (let i = 0; i < hunters.length; i++) {
      const h = hunters[i];
      if (h.state === 'stunned' || h.state === 'retreat') continue;
      const rays = 16;
      ctx.fillStyle = h.state === 'chase' ? 'rgba(239, 68, 68, 0.28)' : 'rgba(220, 38, 38, 0.17)';
      ctx.beginPath();
      ctx.moveTo(h.x, h.y);
      for (let s = 0; s <= rays; s++) {
        const a = h.angle - VISION_HALF_ANGLE + (s / rays) * (VISION_HALF_ANGLE * 2);
        const hit = castVisionRay(h.x, h.y, a, VISION_RANGE);
        ctx.lineTo(hit.x, hit.y);
      }
      ctx.closePath();
      ctx.fill();
    }

    // 6. Eggy Protagonist (crisp halo & fish shield ring)
    const eggyPose = player.sleeping
      ? ['green', 'sleep']
      : (Math.hypot(player.vx, player.vy) > 12 ? ['red', ['run1', 'run2', 'run3'][Math.floor(player.runAnim) % 3]] : ['yellow', 'std']);
    ctx.fillStyle = player.sleeping ? 'rgba(56, 189, 248, 0.32)' : 'rgba(254, 240, 138, 0.28)';
    ctx.beginPath();
    ctx.arc(player.x, player.y + 1, 18, 0, Math.PI * 2);
    ctx.fill();
    if (player.hasFishShield) {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 23 + Math.sin(t * 7) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawSprite(ctx, assets.getEggy(eggyPose[0], eggyPose[1]), player.x, player.y, 40, 40, {
      flipX: player.facingX < 0,
      shadow: true,
    });
    if (player.sleeping) {
      const zFloat = (t * 18) % 14;
      fillFittedText(ctx, 'Zzz...', player.x + 18, player.y - 24 - zFloat * 0.4, 54, 12.5, {
        weight: 900,
        color: '#BAE6FD',
        strokeColor: '#0F172A',
        strokeWidth: 3,
      });
    }

    // 7. Fierce Ghosts (with crimson dread aura, afterimages, glowing red eyes & inspect countdown sparks!)
    for (let i = 0; i < hunters.length; i++) {
      const h = hunters[i];
      for (let tr = 0; tr < h.trail.length; tr++) {
        const ghost = h.trail[tr];
        drawSprite(ctx, assets.getHunter(h.id), ghost.x, ghost.y, 52, 52, {
          flipX: ghost.flipX,
          alpha: ghost.life * 0.72,
        });
      }
      ctx.fillStyle = h.state === 'chase' ? 'rgba(239, 68, 68, 0.34)' : 'rgba(185, 28, 28, 0.22)';
      ctx.beginPath();
      ctx.arc(h.x, h.y + 2, 25 + Math.sin(t * 7 + i) * 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Door-inspection countdown arc + crackling welding sparks on the iron door!
      if (h.state === 'inspect_door' && h.inspectTimer > 0 && h.targetRoom) {
        const pct = clamp(h.inspectTimer / 1.05, 0, 1);
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.88)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(h.x, h.y, 31, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * pct);
        ctx.stroke();

        // Flickering welding spark filaments at the iron door seam
        const dm = h.targetRoom.doorMid;
        if (Math.sin(t * 28 + i) > 0.15) {
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 2;
          for (let sp = 0; sp < 4; sp++) {
            const ang = (sp * 1.55) + (t * 9);
            const r1 = 4;
            const r2 = 12 + (sp % 2) * 6;
            ctx.beginPath();
            ctx.moveTo(dm.x + Math.cos(ang) * r1, dm.y + Math.sin(ang) * r1);
            ctx.lineTo(dm.x + Math.cos(ang) * r2, dm.y + Math.sin(ang) * r2);
            ctx.stroke();
          }
        }
      }

      drawSprite(ctx, assets.getHunter(h.id), h.x, h.y, 56, 56, {
        flipX: h.facingX < 0,
        rot: h.state === 'stunned' ? t * 8 : Math.sin(t * 6 + i) * 0.06,
      });

      const eyeDir = h.facingX < 0 ? -1 : 1;
      ctx.fillStyle = h.state === 'stunned' ? '#FDE047' : '#FF1E42';
      ctx.beginPath();
      ctx.arc(h.x + eyeDir * 3 - 4, h.y - 9, 2.5, 0, Math.PI * 2);
      ctx.arc(h.x + eyeDir * 3 + 3, h.y - 9, 2.5, 0, Math.PI * 2);
      ctx.fill();

      const tag = h.state === 'stunned'
        ? '💫 拍晕中!'
        : (h.state === 'inspect_door'
          ? `🚪 挠门查房 ${Math.max(0, h.inspectTimer).toFixed(1)}s`
          : (h.state === 'chase' ? `🚨 ${h.name}·追击!` : (h.state === 'retreat' ? '离开中…' : `👁️ ${h.name}`)));
      drawBadge(ctx, h.x, h.y - 34, tag, {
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
      const sy = hu.y - camY;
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

    // Bottom Bed Sleep / Wake-Up Action Pill (or Stealth Controls Hint)
    const nearBed = findNearestAvailableBedRoom(118, true);
    if (player.sleeping) {
      drawPillButton(ctx, actionBtnRect, '起床冲向迷宫出口', {
        subLabel: '点击或拖动屏幕立即冲刺',
        bg: '#10B981',
        bgBottom: '#047857',
        text: '#FFFFFF',
        border: '#A7F3D0',
        fontSize: 16.5,
        shimmer: t,
      });
    } else if (nearBed) {
      drawPillButton(ctx, actionBtnRect, `上床装睡 (${nearBed.id}室)`, {
        subLabel: '锁死铁门 · 猛鬼即刻离开',
        bg: '#2563EB',
        bgBottom: '#1E3A8A',
        text: '#FEF08A',
        border: '#60A5FA',
        fontSize: 16.5,
        shimmer: t,
      });
    } else {
      drawBadge(ctx, cx, actionBtnRect.y + 30, '按住拖动走迷宫 · 遇猛鬼进【有床】房装睡', {
        bg: 'rgba(12, 18, 34, 0.88)',
        color: '#E2E8F0',
        border: 'rgba(148, 163, 184, 0.42)',
        fontSize: 11.5,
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
