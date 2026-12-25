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

// 15x15 Mathematically Proven Airtight Square Haunted Dormitory Maze!
// TILE = 68px -> 1020 x 1020 Square Labyrinth (winding horizontal & vertical corridors, loops & 6 sealed rooms)
const GRID_N = 15;
const TILE = 68;
const WORLD_W = GRID_N * TILE; // 1020
const WORLD_H = GRID_N * TILE; // 1020

const MAZE_ROWS = [
  '###############', // 00
  '#ee#...##gg#XX#', // 01: e=301室(1..2,1..2), g=302室(9..10,1..2), XX=EXIT(12..13,1)
  '#eeE.#..Ggg#..#', // 02: E=(3,2) out=(4,2); G=(8,2) out=(7,2)
  '####.##.####.##', // 03
  '#....#........#', // 04
  '#.####.###.##.#', // 05
  '#.#ccC...####.#', // 06: c=201室(3..4,6..7) C=(5,6) out=(6,6)
  '#.#cc#.###....#', // 07
  '#.####.#dd###.#', // 08: d=202室(8..9,8..9)
  '#....#.#ddD...#', // 09: D=(10,9) out=(11,9)
  '###.##.########', // 10
  '#aa#......Bbb##', // 11: a=101室(1..2,11..12); B=(10,11) out=(9,11); b=102室(11..12,11..12)
  '#aaA.#.#..#bb##', // 12: A=(3,12) out=(4,12)
  '####SS....#####', // 13: SS=Start(4..5,13)
  '###############', // 14
];

const ROOM_META = {
  a: { id: '101', doorCh: 'A', starterBed: true, tier: 1 },
  b: { id: '102', doorCh: 'B', starterEmpty: true, tier: 1 },
  c: { id: '201', doorCh: 'C', tier: 2 },
  d: { id: '202', doorCh: 'D', tier: 2 },
  e: { id: '301', doorCh: 'E', tier: 3 },
  g: { id: '302', doorCh: 'G', tier: 3 },
};

const PLAYER_R = 13.5;
const HUNTER_R = 15.5;
const PLAYER_BASE_SPEED = 160;
const HUNTER_PATROL_SPEED = 94;
const HUNTER_CHASE_SPEED = 178; // Faster than player -> must juke corners or sleep in bed!
const HUNTER_RETREAT_SPEED = 152;
const VISION_RANGE = 205;
const VISION_HALF_ANGLE = 0.90;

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

function tileCenter(c, r) {
  return { x: c * TILE + TILE * 0.5, y: r * TILE + TILE * 0.5 };
}

function worldToTile(x, y) {
  return {
    c: clamp(Math.floor(x / TILE), 0, GRID_N - 1),
    r: clamp(Math.floor(y / TILE), 0, GRID_N - 1),
  };
}

function vibrateShortSafe() {
  try {
    if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') {
      dy.vibrateShort({});
    }
  } catch (_) {}
}

function segmentIntersectsRect(x0, y0, x1, y1, rx, ry, rw, rh) {
  let t0 = 0;
  let t1 = 1;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const checks = [
    [-dx, x0 - rx],
    [dx, rx + rw - x0],
    [-dy, y0 - ry],
    [dy, ry + rh - y0],
  ];
  for (let i = 0; i < 4; i++) {
    const p = checks[i][0];
    const q = checks[i][1];
    if (Math.abs(p) < 1e-8) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1;
}

function drawCobweb(ctx, x, y, size, flipX = 1, flipY = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flipX, flipY);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.20)';
  ctx.lineWidth = 1;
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
  ctx.strokeStyle = 'rgba(185, 28, 28, 0.42)';
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    ctx.moveTo(-9, i * 4);
    ctx.lineTo(9, i * 4 + 1.5);
  }
  ctx.stroke();
  ctx.restore();
}

function drawDormBedWorld(ctx, bed, room, sleepingHere, t) {
  const w = 48;
  const h = 64;
  const x = bed.x - w * 0.5;
  const y = bed.y - h * 0.5;
  ctx.save();

  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  roundRectPath(ctx, x + 2, y + 4, w, h, 8);
  ctx.fill();

  if (room.bedBroken) {
    ctx.fillStyle = '#290E05';
    roundRectPath(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = '#991B1B';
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

  ctx.fillStyle = '#451A03';
  roundRectPath(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.fillStyle = '#78350F';
  roundRectPath(ctx, x + 2, y + 2, w - 4, 11, 5);
  ctx.fill();

  ctx.fillStyle = '#CBD5E1';
  roundRectPath(ctx, x + 4, y + 12, w - 8, h - 16, 5);
  ctx.fill();
  ctx.fillStyle = '#F8FAFC';
  roundRectPath(ctx, bed.x - (w - 16) * 0.5, y + 15, w - 16, 11, 4);
  ctx.fill();

  const qTop = sleepingHere ? y + 29 : y + 35;
  ctx.fillStyle = sleepingHere ? '#1E3A8A' : '#1D4ED8';
  roundRectPath(ctx, x + 4, qTop, w - 8, y + h - 4 - qTop, 5);
  ctx.fill();
  ctx.fillStyle = '#60A5FA';
  roundRectPath(ctx, x + 6, qTop + 2, w - 12, 5, 2.5);
  ctx.fill();

  if (!sleepingHere) {
    const pulse = 0.48 + Math.sin(t * 5.8) * 0.28;
    ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
    ctx.lineWidth = 2;
    roundRectPath(ctx, x - 3, y - 3, w + 6, h + 6, 10);
    ctx.stroke();
  }
  ctx.restore();
}

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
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

  const wallTiles = []; // { c, r, x, y, w, h }
  const rooms = [];
  const items = [];
  const hunters = [];
  const explored = new Uint8Array(GRID_N * GRID_N);
  const doorAtTile = new Map(); // "c,r" -> room
  const lamps = [];
  const mistParticles = Array.from({ length: 24 }, (_, i) => ({
    x: ((i * 197) % (WORLD_W - 120)) + 60,
    y: ((i * 263) % (WORLD_H - 120)) + 60,
    r: 18 + (i % 4) * 9,
    vx: (i % 2 === 0 ? 1 : -1) * (9 + (i % 3) * 4),
    vy: -5 - (i % 3) * 3,
    phase: i * 0.8,
  }));

  const exitZone = {
    x: 12 * TILE + 6,
    y: 1 * TILE + 6,
    w: TILE * 2 - 12,
    h: TILE - 12,
    cx: 13 * TILE,
    cy: 1.5 * TILE,
  };
  const startPos = { x: 4.5 * TILE, y: 13.5 * TILE };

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
  };

  let camX = 0;
  let camY = 0;
  let heartbeatCooldown = 0;
  let ambientCreakCooldown = 4.0;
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

  let actionBtnRect = { x: 95, y: 740, w: 200, h: 52 };
  let resultBtns = null;

  function showBanner(text, color = '#FEF08A', border = '#FACC15', duration = 2.1) {
    banner = { text, color, border, timer: duration };
  }

  function isTileBlocked(c, r, includeLockedDoors = true) {
    if (c < 0 || c >= GRID_N || r < 0 || r >= GRID_N) return true;
    const ch = MAZE_ROWS[r][c];
    if (ch === '#') return true;
    if (includeLockedDoors) {
      const rm = doorAtTile.get(`${c},${r}`);
      if (rm && rm.doorLocked) return true;
    }
    return false;
  }

  /**
   * Exact 15x15 Grid BFS Shortest-Path Solver (< 0.01ms for 225 cells!).
   * Guarantees Fierce Ghosts NEVER get stuck on corners, L-walls, or doorways!
   */
  const bfsVisited = new Int16Array(GRID_N * GRID_N);
  const bfsFirstStep = new Int16Array(GRID_N * GRID_N);
  const bfsQueue = new Int16Array(GRID_N * GRID_N);

  function getBfsNextTileCenter(fromX, fromY, toX, toY) {
    const s = worldToTile(fromX, fromY);
    let g = worldToTile(toX, toY);

    // If goal tile is currently blocked (e.g. inside a locked room), snap goal to nearest walkable neighbor
    if (isTileBlocked(g.c, g.r, true)) {
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (let i = 0; i < 4; i++) {
        const nc = g.c + dirs[i][0];
        const nr = g.r + dirs[i][1];
        if (!isTileBlocked(nc, nr, true)) {
          g = { c: nc, r: nr };
          break;
        }
      }
    }

    const startIdx = s.r * GRID_N + s.c;
    const goalIdx = g.r * GRID_N + g.c;
    if (startIdx === goalIdx) {
      return { x: toX, y: toY, sameTile: true };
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
        if (isTileBlocked(nc, nr, true)) continue;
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
      return { x: sc * TILE + TILE * 0.5, y: sr * TILE + TILE * 0.5, sameTile: false };
    }
    return { x: s.c * TILE + TILE * 0.5, y: s.r * TILE + TILE * 0.5, sameTile: true };
  }

  function buildSquareHorrorMaze() {
    wallTiles.length = 0;
    rooms.length = 0;
    items.length = 0;
    hunters.length = 0;
    lamps.length = 0;
    doorAtTile.clear();
    explored.fill(0);

    const roomCellsMap = {};
    const doorCellMap = {};

    for (let r = 0; r < GRID_N; r++) {
      for (let c = 0; c < GRID_N; c++) {
        const ch = MAZE_ROWS[r][c];
        if (ch === '#') {
          wallTiles.push({ c, r, x: c * TILE, y: r * TILE, w: TILE, h: TILE });
        } else if (ROOM_META[ch]) {
          if (!roomCellsMap[ch]) roomCellsMap[ch] = [];
          roomCellsMap[ch].push({ c, r });
        } else if ('ABCDEG'.includes(ch)) {
          doorCellMap[ch] = { c, r };
        } else if (ch === '.' && (c + r) % 4 === 1) {
          lamps.push({ x: c * TILE + TILE * 0.5, y: r * TILE + 10, seed: c * 3.1 + r * 1.7 });
        }
      }
    }

    // Randomize which room in Tier 2 (c vs d) and Tier 3 (e vs g) has a Bed vs Empty Supply Room!
    const tier2BedKey = Math.random() < 0.5 ? 'c' : 'd';
    const tier3BedKey = Math.random() < 0.5 ? 'e' : 'g';

    for (const [rk, meta] of Object.entries(ROOM_META)) {
      const cells = roomCellsMap[rk];
      const dCell = doorCellMap[meta.doorCh];
      const minC = Math.min(...cells.map((p) => p.c));
      const maxC = Math.max(...cells.map((p) => p.c));
      const minR = Math.min(...cells.map((p) => p.r));
      const maxR = Math.max(...cells.map((p) => p.r));

      const rx = minC * TILE;
      const ry = minR * TILE;
      const rw = (maxC - minC + 1) * TILE;
      const rh = (maxR - minR + 1) * TILE;

      // Determine corridor tile outside the doorway
      let outC = dCell.c;
      let outR = dCell.r;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = dCell.c + dc;
        const nr = dCell.r + dr;
        if (MAZE_ROWS[nr]?.[nc] === '.' || MAZE_ROWS[nr]?.[nc] === 'S') {
          outC = nc;
          outR = nr;
          break;
        }
      }

      let hasBed = false;
      if (meta.starterBed) hasBed = true;
      else if (meta.starterEmpty) hasBed = false;
      else if (meta.tier === 2) hasBed = (rk === tier2BedKey);
      else if (meta.tier === 3) hasBed = (rk === tier3BedKey);

      const centerX = rx + rw * 0.5;
      const centerY = ry + rh * 0.5;
      const bedPos = hasBed
        ? { x: centerX + (dCell.c > maxC ? -16 : 16), y: centerY + 6 }
        : null;

      const doorRect = {
        x: dCell.c * TILE,
        y: dCell.r * TILE,
        w: TILE,
        h: TILE,
      };

      const rm = {
        key: rk,
        id: meta.id,
        tier: meta.tier,
        x: rx,
        y: ry,
        w: rw,
        h: rh,
        hasBed,
        bedBroken: false,
        wasScratched: false,
        discovered: meta.tier === 1, // 101 & 102 start revealed; 201/202/301/302 shrouded in dark fog!
        bed: bedPos,
        doorTile: dCell,
        doorRect,
        doorCenter: tileCenter(dCell.c, dCell.r),
        doorOutside: tileCenter(outC, outR),
        outDirX: outC - dCell.c,
        outDirY: outR - dCell.r,
        doorLocked: false,
        doorAnim: 0,
      };
      rooms.push(rm);
      doorAtTile.set(`${dCell.c},${dCell.r}`, rm);

      if (!hasBed) {
        const itemKind = meta.tier === 2 ? 'fish' : 'shoes';
        items.push({
          kind: itemKind,
          x: centerX,
          y: centerY + 4,
          roomId: meta.id,
          taken: false,
        });
      }
    }

    const pair = HUNTER_ROSTER[runIndex % HUNTER_ROSTER.length];
    runIndex++;

    // Hunter 1: Central & Lower Square Maze Stalker (starts in central maze so 1F spawn has fair stealth breathing room)
    const h1Start = tileCenter(10, 7);
    hunters.push({
      id: pair[0],
      name: HUNTER_NAMES[pair[0]] || '惊魂小丑',
      x: h1Start.x,
      y: h1Start.y,
      angle: Math.PI * 0.5,
      facingX: 1,
      state: 'patrol',
      wpIdx: 0,
      waypoints: [
        tileCenter(12, 9),
        tileCenter(9, 11),
        tileCenter(6, 11),
        tileCenter(4, 11),
        tileCenter(1, 9),
        tileCenter(4, 9),
        tileCenter(6, 7),
        tileCenter(10, 7),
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

    // Hunter 2: Upper & Exit Labyrinth Stalker
    const h2Start = tileCenter(10, 4);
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
        tileCenter(6, 4),
        tileCenter(1, 4),
        tileCenter(4, 2),
        tileCenter(6, 1),
        tileCenter(7, 4),
        tileCenter(12, 4),
        tileCenter(13, 7),
        tileCenter(10, 6),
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
    const targetY = clamp(player.y - viewH * 0.54, 0, Math.max(0, WORLD_H - viewH));
    camX += (targetX - camX) * 0.18;
    camY += (targetY - camY) * 0.18;
  }

  function revealNearbyFog() {
    const pt = worldToTile(player.x, player.y);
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
      if (!rm.discovered && hypot2(player.x, player.y, rm.doorCenter.x, rm.doorCenter.y) <= 95) {
        rm.discovered = true;
        audio.play(rm.hasBed ? 'pop' : 'click', 0.52, rm.hasBed ? 1.15 : 0.85);
        showBanner(
          rm.hasBed
            ? `🕯️ 揭晓 ${rm.id}室：【有床安全房】可随时上床装睡退鬼！`
            : `⚠️ 揭晓 ${rm.id}室：【无床暗室】没床别躲，快捡道具撤！`,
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

    joy.active = false;
    joy.dx = 0;
    joy.dy = 0;

    juice.clear();
    buildSquareHorrorMaze();
    camX = clamp(player.x - viewW * 0.5, 0, Math.max(0, WORLD_W - viewW));
    camY = clamp(player.y - viewH * 0.54, 0, Math.max(0, WORLD_H - viewH));
    revealNearbyFog();
    showBanner('🕯️ 停电迷宫开启！看右上雷达闯向【EXIT】· 遇猛鬼进有床房装睡！', '#FEF08A', '#DC2626', 2.9);
  }

  function resolveCircleGridWalls(ent, radius, includeLockedDoors = true) {
    const tc = worldToTile(ent.x, ent.y);
    for (let pass = 0; pass < 2; pass++) {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nc = tc.c + dc;
          const nr = tc.r + dr;
          if (!isTileBlocked(nc, nr, includeLockedDoors)) continue;
          const rx = nc * TILE;
          const ry = nr * TILE;
          const nx = clamp(ent.x, rx, rx + TILE);
          const ny = clamp(ent.y, ry, ry + TILE);
          const dx = ent.x - nx;
          const dy = ent.y - ny;
          const d2 = dx * dx + dy * dy;
          if (d2 < radius * radius) {
            const d = Math.sqrt(d2);
            if (d > 0.0001) {
              const push = radius - d;
              ent.x += (dx / d) * push;
              ent.y += (dy / d) * push;
            } else {
              ent.x = tc.c * TILE + TILE * 0.5;
              ent.y = tc.r * TILE + TILE * 0.5;
            }
          }
        }
      }
    }
  }

  function hasLineOfSight(x0, y0, x1, y1) {
    const minC = clamp(Math.floor(Math.min(x0, x1) / TILE), 0, GRID_N - 1);
    const maxC = clamp(Math.floor(Math.max(x0, x1) / TILE), 0, GRID_N - 1);
    const minR = clamp(Math.floor(Math.min(y0, y1) / TILE), 0, GRID_N - 1);
    const maxR = clamp(Math.floor(Math.max(y0, y1) / TILE), 0, GRID_N - 1);
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (!isTileBlocked(c, r, true)) continue;
        if (segmentIntersectsRect(x0, y0, x1, y1, c * TILE, r * TILE, TILE, TILE)) {
          return false;
        }
      }
    }
    return true;
  }

  function castVisionRay(x0, y0, ang, maxDist) {
    const step = 10;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    for (let d = step; d <= maxDist; d += step) {
      const px = x0 + cos * d;
      const py = y0 + sin * d;
      const c = Math.floor(px / TILE);
      const r = Math.floor(py / TILE);
      if (isTileBlocked(c, r, true)) {
        return { x: x0 + cos * (d - 5), y: y0 + sin * (d - 5) };
      }
    }
    return { x: x0 + cos * maxDist, y: y0 + sin * maxDist };
  }

  function findNearestAvailableBedRoom(maxDist = 86, includeDoor = false) {
    let best = null;
    let bestD = maxDist;
    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      if (!rm.hasBed || rm.bedBroken || !rm.bed) continue;
      let d = hypot2(player.x, player.y, rm.bed.x, rm.bed.y);
      if (includeDoor && rm.doorCenter) {
        d = Math.min(d, hypot2(player.x, player.y, rm.doorCenter.x, rm.doorCenter.y));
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
    audio.play('slam', 0.82, 0.96);
    audio.play('boing', 0.52, 1.12);
    juice.punch(5.5, 0, -1, 0.012);
    juice.ring(rm.bed.x - camX, rm.bed.y - camY, 54, '#38BDF8');

    for (let i = 0; i < hunters.length; i++) {
      const h = hunters[i];
      // Eject hunter cleanly outside doorway if it was inside the room/doorway when locked
      if (
        h.x >= rm.x - 16 && h.x <= rm.x + rm.w + 16
        && h.y >= rm.y - 16 && h.y <= rm.y + rm.h + 16
      ) {
        h.x = rm.doorOutside.x;
        h.y = rm.doorOutside.y;
      }
      const dRoom = hypot2(h.x, h.y, rm.doorOutside.x, rm.doorOutside.y);
      if (h.state === 'chase' || dRoom < 260) {
        h.state = 'inspect_door';
        h.targetRoom = rm;
        h.inspectTimer = 1.0;
        h.inspectWalkWatchdog = 0;
        h.scratchCount = 0;
      }
    }

    showBanner(`🔒 已锁死 ${rm.id}室 铁门上床装睡！猛鬼查房后会自行离开`, '#7DD3FC', '#38BDF8', 2.2);
  }

  function wakeUpFromBed() {
    if (!player.sleeping) return;
    const rm = player.sleepRoom;
    player.sleeping = false;
    player.sleepRoom = null;

    if (rm) {
      rm.doorLocked = false;
      player.x = rm.doorCenter.x;
      player.y = rm.doorCenter.y;
      if (rm.wasScratched) {
        rm.bedBroken = true;
      }
    }
    player.speedBoostTimer = Math.max(player.speedBoostTimer, 1.45);
    vibrateShortSafe();
    audio.play('jump', 0.68, 1.15);
    juice.ring(player.x - camX, player.y - camY, 46, '#34D399');
    showBanner('⚡ 起床冲刺加速！趁猛鬼走远顺迷宫冲向右上【EXIT】！', '#6EE7B7', '#10B981', 1.7);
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

  /**
   * Zero-Stuck BFS Grid Hunter Mover:
   * Always routes through unobstructed tile centers via exact 15x15 BFS!
   */
  function moveHunterBfs(h, tx, ty, speed, dt, smoothTurn = true) {
    const nextStep = getBfsNextTileCenter(h.x, h.y, tx, ty);
    const steerX = nextStep.sameTile ? tx : nextStep.x;
    const steerY = nextStep.sameTile ? ty : nextStep.y;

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
    resolveCircleGridWalls(h, HUNTER_R, true);

    // Self-centering micro-assist if brushing a corner lip: nudge toward current tile center
    if (hypot2(prevX, prevY, h.x, h.y) < step * 0.35 && step > 0.01) {
      const curT = worldToTile(h.x, h.y);
      const cx = curT.c * TILE + TILE * 0.5;
      const cy = curT.r * TILE + TILE * 0.5;
      h.x += (cx - h.x) * Math.min(1, dt * 12);
      h.y += (cy - h.y) * Math.min(1, dt * 12);
    }
  }

  function updateHunters(dt) {
    let anyChasing = false;
    let minHunterDist = Infinity;

    for (let i = 0; i < hunters.length; i++) {
      const h = hunters[i];
      if (h.alertPop > 0) h.alertPop = Math.max(0, h.alertPop - dt * 2.8);

      // Ghostly red afterimage trail when chasing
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
          h.angle = Math.atan2(rm.doorCenter.y - h.y, rm.doorCenter.x - h.x);
          if (Math.abs(rm.outDirX) > 0) h.facingX = -rm.outDirX;
          h.inspectTimer -= dt;
          if (h.scratchCount === 0 && h.inspectTimer <= 0.82) {
            h.scratchCount = 1;
            rm.wasScratched = true;
            lightningFlash = 0.55;
            audio.play('slam', 0.72, 0.88);
            juice.punch(5.0, 1, 0, 0.012);
            juice.burst(rm.doorCenter.x - camX, rm.doorCenter.y - camY, 8, ['#EF4444', '#FACC15', '#FFFFFF'], 140, 4);
          } else if (h.scratchCount === 1 && h.inspectTimer <= 0.36) {
            h.scratchCount = 2;
            audio.play('crack', 0.64, 0.96);
            juice.punch(5.0, -1, 0, 0.012);
          }
          if (h.inspectTimer <= 0) {
            foolCount++;
            h.state = 'retreat';
            h.retreatTimer = 3.4;
            h.retreatWpIdx = pickFarthestWaypoint(h, rm.doorOutside.x, rm.doorOutside.y);
            audio.play('coin', 0.70, 1.12);
            showBanner('✅ 装睡瞒过猛鬼！猛鬼已沿迷宫走远，快起床逃生！', '#6EE7B7', '#10B981', 2.4);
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

      // Check Line-of-Sight against awake player
      let canSeePlayer = false;
      if (!player.sleeping && player.invulnTimer <= 0 && distToPlayer <= VISION_RANGE) {
        const toPlayerAng = Math.atan2(player.y - h.y, player.x - h.x);
        const diff = Math.abs(angleDiff(h.angle, toPlayerAng));
        const sixthSense = distToPlayer <= 58;
        if ((diff <= VISION_HALF_ANGLE || sixthSense) && hasLineOfSight(h.x, h.y, player.x, player.y)) {
          canSeePlayer = true;
        }
      }

      if (canSeePlayer) {
        if (h.state !== 'chase') {
          h.state = 'chase';
          h.alertPop = 1.0;
          lightningFlash = 0.75;
          vibrateShortSafe();
          audio.play('alarm', 0.76, 0.96);
          juice.punch(6.5, 0, 1, 0.015);
          showBanner(`🚨 被【${h.name}】盯上了！快拐弯甩开或躲进【有床】房装睡！`, '#FCA5A5', '#DC2626', 2.4);
        }
        h.lastSeenX = player.x;
        h.lastSeenY = player.y;
        h.loseSightTimer = 3.2;
      }

      if (h.state === 'chase') {
        if (player.sleeping) {
          h.state = 'inspect_door';
          h.targetRoom = player.sleepRoom;
          h.inspectTimer = 1.0;
          h.inspectWalkWatchdog = 0;
          h.scratchCount = 0;
          continue;
        }
        anyChasing = true;
        if (!canSeePlayer) {
          h.loseSightTimer -= dt;
          if (h.loseSightTimer <= 0) {
            h.state = 'patrol';
            showBanner('😮‍💨 迷宫拐角甩开视线了！继续冲向右上【EXIT】', '#FDE047', '#FACC15', 1.7);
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
        if (hypot2(h.x, h.y, wp.x, wp.y) <= 14) {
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
          audio.play('fail', 0.86, 0.94);
          audio.play('slam', 0.72, 0.85);
          juice.punch(12, 0, 1, 0.026);
          juice.burst(player.x - camX, player.y - camY, 18, ['#DC2626', '#991B1B', '#FFFFFF'], 230, 6);
          return;
        }
      }
    }

    // Eerie Heartbeat & Haunted Creak Audio
    if (!player.sleeping && (anyChasing || minHunterDist < 245)) {
      heartbeatCooldown -= dt;
      if (heartbeatCooldown <= 0) {
        audio.play('heartbeat', anyChasing ? 0.78 : 0.50, anyChasing ? 1.26 : 0.96);
        heartbeatCooldown = anyChasing ? 0.48 : 0.84;
      }
    }
    ambientCreakCooldown -= dt;
    if (ambientCreakCooldown <= 0) {
      ambientCreakCooldown = 5.5 + Math.random() * 4.5;
      lightningFlash = Math.max(lightningFlash, 0.35);
      audio.play('crack', 0.22, 0.68);
    }
  }

  function update(dt) {
    t += dt;
    if (banner.timer > 0) banner.timer = Math.max(0, banner.timer - dt);
    if (lightningFlash > 0) lightningFlash = Math.max(0, lightningFlash - dt * 2.2);
    juice.update(dt);

    for (let i = 0; i < mistParticles.length; i++) {
      const mp = mistParticles[i];
      mp.x += mp.vx * dt;
      mp.y += mp.vy * dt;
      if (mp.x < 40) mp.x = WORLD_W - 50;
      if (mp.x > WORLD_W - 40) mp.x = 50;
      if (mp.y < 40) mp.y = WORLD_H - 50;
    }

    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      const target = rm.doorLocked ? 1 : 0;
      rm.doorAnim += (target - rm.doorAnim) * (1 - Math.exp(-16 * dt));
    }

    if (gameState !== 'playing') return;

    if (!timerStarted && t >= 1.4) timerStarted = true;
    if (timerStarted) elapsedSec += dt;

    if (player.speedBoostTimer > 0) player.speedBoostTimer = Math.max(0, player.speedBoostTimer - dt);
    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);

    if (!player.sleeping) {
      let mx = 0;
      let my = 0;
      if (joy.active && (Math.abs(joy.dx) > 0.04 || Math.abs(joy.dy) > 0.04)) {
        mx = joy.dx;
        my = joy.dy;
      } else if (player.moveTarget) {
        // BFS-assisted tap-to-move so tapping across a maze wall walks smoothly around corners!
        const nxt = getBfsNextTileCenter(player.x, player.y, player.moveTarget.x, player.moveTarget.y);
        const tx = nxt.sameTile ? player.moveTarget.x : nxt.x;
        const ty = nxt.sameTile ? player.moveTarget.y : nxt.y;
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
        player.runAnim += dt * (player.speedBoostTimer > 0 ? 16 : 11);
        player.x += player.vx * dt;
        player.y += player.vy * dt;
        resolveCircleGridWalls(player, PLAYER_R, true);
      } else {
        player.vx = 0;
        player.vy = 0;
      }

      revealNearbyFog();

      // Auto-sleep convenience when walking directly onto an intact bed!
      const onBedRoom = findNearestAvailableBedRoom(24);
      if (onBedRoom) {
        player.bedHoldTimer = (player.bedHoldTimer || 0) + dt;
        if (player.bedHoldTimer >= 0.30) {
          player.bedHoldTimer = 0;
          enterBedSleep(onBedRoom);
        }
      } else {
        player.bedHoldTimer = 0;
      }

      // Pickup speed shoes or protective salted fish inside empty trap rooms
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
            showBanner('⚡ 捡到【惊魂溜溜鞋】！移速暴增 4.5 秒，快冲迷宫！', '#FEF08A', '#FACC15', 2.0);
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

    updateHunters(dt);
    updateCamera();
  }

  function computeActionBtnRect() {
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
      computeActionBtnRect();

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
        const wx = clamp(pt.x + camX, TILE, WORLD_W - TILE);
        const wy = clamp(pt.y + camY, TILE, WORLD_H - TILE);
        // Check if tapped directly on an intact bed room
        let tappedBedRoom = null;
        for (let i = 0; i < rooms.length; i++) {
          const rm = rooms[i];
          if (rm.hasBed && !rm.bedBroken && wx >= rm.x && wx <= rm.x + rm.w && wy >= rm.y && wy <= rm.y + rm.h) {
            tappedBedRoom = rm;
            break;
          }
        }
        if (tappedBedRoom && hypot2(player.x, player.y, tappedBedRoom.bed.x, tappedBedRoom.bed.y) <= 84) {
          enterBedSleep(tappedBedRoom);
        } else if (tappedBedRoom) {
          player.moveTarget = { x: tappedBedRoom.bed.x, y: tappedBedRoom.bed.y, bedRoom: tappedBedRoom };
        } else {
          player.moveTarget = { x: wx, y: wy, bedRoom: null };
        }
      }
    }
  }

  function drawWorld(ctx, w, h, flicker) {
    ctx.save();
    ctx.translate(-camX, -camY);

    // 1. Eerie Dark Cracked Stone Maze Corridor Floor
    const minC = clamp(Math.floor(camX / TILE) - 1, 0, GRID_N - 1);
    const maxC = clamp(Math.ceil((camX + w) / TILE) + 1, 0, GRID_N - 1);
    const minR = clamp(Math.floor(camY / TILE) - 1, 0, GRID_N - 1);
    const maxR = clamp(Math.ceil((camY + h) / TILE) + 1, 0, GRID_N - 1);

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        const ch = MAZE_ROWS[r][c];
        if (ch === '#') continue;
        const tx = c * TILE;
        const ty = r * TILE;
        const checker = (c + r) % 2 === 0;
        ctx.fillStyle = checker ? '#0C101D' : '#090D18';
        ctx.fillRect(tx, ty, TILE, TILE);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx, ty, TILE, TILE);

        // Occasional eerie floor cracks & scratch marks
        if ((c * 7 + r * 13) % 11 === 0) {
          ctx.strokeStyle = 'rgba(30, 41, 59, 0.65)';
          ctx.beginPath();
          ctx.moveTo(tx + 14, ty + 18);
          ctx.lineTo(tx + 32, ty + 34);
          ctx.lineTo(tx + 26, ty + 50);
          ctx.stroke();
        }
      }
    }

    // Start Foyer Glow
    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    roundRectPath(ctx, 4 * TILE + 4, 13 * TILE + 4, TILE * 2 - 8, TILE - 8, 10);
    ctx.fill();
    fillFittedText(ctx, '🕯️ 1F 停电门厅 · 起点', 5 * TILE, 13.5 * TILE + 16, 124, 10.5, {
      weight: 800,
      color: '#7DD3FC',
    });

    // Top-Right Glowing Emergency EXIT Gate
    const exitPulse = 0.55 + Math.sin(t * 5) * 0.30;
    ctx.fillStyle = 'rgba(6, 95, 70, 0.45)';
    roundRectPath(ctx, exitZone.x, exitZone.y, exitZone.w, exitZone.h, 10);
    ctx.fill();
    ctx.strokeStyle = `rgba(52, 211, 153, ${exitPulse})`;
    ctx.lineWidth = 3;
    ctx.stroke();
    fillFittedText(ctx, '🚪 EXIT 逃生出口', exitZone.cx, exitZone.cy, exitZone.w - 10, 14, {
      weight: 900,
      color: '#A7F3D0',
      strokeColor: '#022C22',
      strokeWidth: 4,
    });

    // 2. Dormitory Rooms (Bed Safe Rooms vs Empty Trap Rooms + Fog of War!)
    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      const sleepingHere = player.sleeping && player.sleepRoom === rm;
      ctx.fillStyle = !rm.discovered
        ? '#05070E'
        : (rm.hasBed ? (sleepingHere ? '#0A192F' : '#0E172A') : '#160B14');
      ctx.fillRect(rm.x + 2, rm.y + 2, rm.w - 4, rm.h - 4);

      if (!rm.discovered) {
        fillFittedText(ctx, `? ${rm.id}暗室`, rm.x + rm.w * 0.5, rm.y + rm.h * 0.44, rm.w - 14, 13, {
          weight: 900,
          color: '#64748B',
        });
        fillFittedText(ctx, '走近门口探看', rm.x + rm.w * 0.5, rm.y + rm.h * 0.64, rm.w - 14, 10, {
          weight: 700,
          color: '#475569',
        });
      } else {
        drawCobweb(ctx, rm.x + 4, rm.y + 4, 22, 1, 1);
        fillFittedText(
          ctx,
          rm.hasBed ? `${rm.id}室 · 有床可睡` : `${rm.id}室 · 无床暗室!`,
          rm.x + rm.w * 0.5,
          rm.y + 18,
          rm.w - 12,
          11.5,
          { weight: 900, color: rm.hasBed ? '#FDE047' : '#F87171' },
        );
        if (rm.hasBed && rm.bed) {
          drawDormBedWorld(ctx, rm.bed, rm, sleepingHere, t);
        } else {
          drawClawScratch(ctx, rm.x + rm.w * 0.5, rm.y + rm.h * 0.68, 0.35);
        }
      }

      // Claw marks & Heavy Sliding Iron Door at `rm.doorRect`
      drawClawScratch(ctx, rm.doorOutside.x, rm.doorOutside.y, -0.28);
      const dr = rm.doorRect;
      ctx.strokeStyle = rm.doorLocked ? '#38BDF8' : '#475569';
      ctx.lineWidth = 2;
      ctx.strokeRect(dr.x + 3, dr.y + 3, dr.w - 6, dr.h - 6);
      if (rm.doorAnim > 0.02) {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(dr.x + 4, dr.y + 4, (dr.w - 8) * rm.doorAnim, dr.h - 8);
        ctx.fillStyle = '#38BDF8';
        roundRectPath(ctx, dr.x + 8, dr.y + TILE * 0.36, Math.max(6, (dr.w - 16) * rm.doorAnim), 18, 4);
        ctx.fill();
        if (rm.doorAnim > 0.7) {
          fillFittedText(ctx, '🔒已锁死', rm.doorCenter.x, rm.doorCenter.y, TILE - 8, 10, {
            weight: 900,
            color: '#041026',
          });
        }
      }
    }

    // 3. Pickup Props inside Empty Rooms (Speed Shoes / Salted Fish)
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.taken) continue;
      const rm = rooms.find((r) => r.id === it.roomId);
      if (rm && !rm.discovered) continue;
      const bob = Math.sin(t * 5 + i) * 3;
      ctx.fillStyle = it.kind === 'fish' ? 'rgba(56, 189, 248, 0.22)' : 'rgba(250, 204, 21, 0.22)';
      ctx.beginPath();
      ctx.arc(it.x, it.y + bob, 19, 0, Math.PI * 2);
      ctx.fill();
      if (it.kind === 'fish') {
        drawSprite(ctx, assets.getProp('prop_fish'), it.x, it.y + bob, 32, 32);
        fillFittedText(ctx, '护身咸鱼', it.x, it.y + 24, 58, 9.5, { weight: 900, color: '#7DD3FC' });
      } else {
        fillFittedText(ctx, '⚡', it.x, it.y + bob, 26, 18, { weight: 900, color: '#FDE047' });
        fillFittedText(ctx, '疾跑鞋', it.x, it.y + 24, 54, 9.5, { weight: 900, color: '#FDE047' });
      }
    }

    // 4. Heavy Gothic Haunted Maze Brick Walls (`wallTiles`)
    for (let i = 0; i < wallTiles.length; i++) {
      const wt = wallTiles[i];
      if (wt.c < minC || wt.c > maxC || wt.r < minR || wt.r > maxR) continue;
      ctx.fillStyle = '#05070F';
      ctx.fillRect(wt.x, wt.y, wt.w, wt.h);
      // Weathered top stone bevel
      ctx.fillStyle = '#151C2E';
      ctx.fillRect(wt.x + 2, wt.y + 2, wt.w - 4, wt.h - 8);
      ctx.fillStyle = '#0B0F1C';
      ctx.fillRect(wt.x + 5, wt.y + 5, wt.w - 10, wt.h - 14);
      // Subtle crimson-slate brick mortar seam
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.32)';
      ctx.lineWidth = 1;
      ctx.strokeRect(wt.x + 0.5, wt.y + 0.5, wt.w - 1, wt.h - 1);
    }

    // Flickering Haunted Corridor Sconce Lamps
    for (let i = 0; i < lamps.length; i++) {
      const lp = lamps[i];
      const f = (Math.sin(t * 14 + lp.seed) > 0.85) ? 0.15 : flicker;
      ctx.fillStyle = `rgba(220, 38, 38, ${(0.12 * f).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = f > 0.5 ? '#FCA5A5' : '#450A0A';
      ctx.beginPath();
      ctx.arc(lp.x, lp.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drifting Eerie Mist Particles
    for (let i = 0; i < mistParticles.length; i++) {
      const mp = mistParticles[i];
      const a = 0.045 + Math.sin(t * 1.4 + mp.phase) * 0.025;
      ctx.fillStyle = `rgba(148, 163, 184, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mp.x, mp.y, mp.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tap-to-move target marker
    if (player.moveTarget && !player.sleeping) {
      ctx.strokeStyle = 'rgba(110, 231, 183, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(player.moveTarget.x, player.moveTarget.y, 11 + Math.sin(t * 8) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 5. Raycast-Occluded Blood-Red Vision Cones of Fierce Ghosts
    for (let i = 0; i < hunters.length; i++) {
      const h = hunters[i];
      if (h.state === 'stunned' || h.state === 'retreat') continue;
      const rays = 14;
      ctx.fillStyle = h.state === 'chase' ? 'rgba(220, 38, 38, 0.28)' : 'rgba(185, 28, 28, 0.18)';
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

    // 6. Eggy Protagonist (with crisp white/gold sticker outline & fish shield ring)
    const eggyPose = player.sleeping
      ? ['green', 'sleep']
      : (Math.hypot(player.vx, player.vy) > 12 ? ['red', ['walk', 'run2', 'run3'][Math.floor(player.runAnim) % 3]] : ['yellow', 'std']);
    ctx.fillStyle = player.sleeping ? 'rgba(56, 189, 248, 0.34)' : 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.arc(player.x, player.y + 1, 18, 0, Math.PI * 2);
    ctx.fill();
    if (player.hasFishShield) {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.2;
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
        strokeColor: '#04050B',
        strokeWidth: 3,
      });
    }

    // 7. Fierce Ghosts (with crimson dread aura, afterimages, sticker rim, and glowing red eyes!)
    for (let i = 0; i < hunters.length; i++) {
      const h = hunters[i];
      for (let tr = 0; tr < h.trail.length; tr++) {
        const ghost = h.trail[tr];
        drawSprite(ctx, assets.getHunter(h.id), ghost.x, ghost.y, 54, 54, {
          flipX: ghost.flipX,
          alpha: ghost.life * 0.75,
        });
      }
      ctx.fillStyle = h.state === 'chase' ? 'rgba(220, 38, 38, 0.36)' : 'rgba(153, 27, 27, 0.24)';
      ctx.beginPath();
      ctx.arc(h.x, h.y + 2, 26 + Math.sin(t * 7 + i) * 2.5, 0, Math.PI * 2);
      ctx.fill();

      drawSprite(ctx, assets.getHunter(h.id), h.x, h.y, 58, 58, {
        flipX: h.facingX < 0,
        rot: h.state === 'stunned' ? t * 8 : Math.sin(t * 6 + i) * 0.06,
      });
    }

    ctx.restore();
  }

  /**
   * Atmospheric Midnight Blackout & Flashlight Shroud (Zero CanvasGradient -> 100% C2D-06 safe!)
   * Darkens distant maze corridors while letting Fierce Ghost red eyes pierce the dark!
   */
  function drawHorrorBlackoutAndEyes(ctx, w, h) {
    const px = player.x - camX;
    const py = player.y - camY;
    const rInner = player.sleeping ? 128 : 152;
    const rOuter = player.sleeping ? 215 : 246;

    // 4 outer dark rectangles around the outer lantern box + 2 soft dark octagonal/circular rings
    ctx.save();
    const darkAlpha = Math.max(0.18, 0.56 - lightningFlash * 0.42);
    ctx.fillStyle = `rgba(2, 4, 10, ${darkAlpha.toFixed(3)})`;

    const bx0 = Math.max(0, px - rOuter);
    const bx1 = Math.min(w, px + rOuter);
    const by0 = Math.max(0, py - rOuter);
    const by1 = Math.min(h, py + rOuter);

    if (by0 > 0) ctx.fillRect(0, 0, w, by0);
    if (by1 < h) ctx.fillRect(0, by1, w, h - by1);
    if (bx0 > 0) ctx.fillRect(0, by0, bx0, by1 - by0);
    if (bx1 < w) ctx.fillRect(bx1, by0, w - bx1, by1 - by0);

    // Mid-penumbra ring around flashlight cone (even-odd donut fill!)
    ctx.fillStyle = `rgba(3, 5, 12, ${(darkAlpha * 0.62).toFixed(3)})`;
    ctx.beginPath();
    ctx.rect(bx0, by0, bx1 - bx0, by1 - by0);
    ctx.arc(px, py, rInner, 0, Math.PI * 2, true);
    ctx.fill();

    // Fierce Ghost Glowing Blood-Red Eyes piercing through the dark shroud!
    for (let i = 0; i < hunters.length; i++) {
      const hu = hunters[i];
      const sx = hu.x - camX;
      const sy = hu.y - camY;
      if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) continue;
      const eyeDir = hu.facingX < 0 ? -1 : 1;
      ctx.fillStyle = hu.state === 'stunned' ? '#FDE047' : '#FF1E42';
      ctx.beginPath();
      ctx.arc(sx + eyeDir * 3 - 4, sy - 9, 2.6, 0, Math.PI * 2);
      ctx.arc(sx + eyeDir * 3 + 3, sy - 9, 2.6, 0, Math.PI * 2);
      ctx.fill();

      const tag = hu.state === 'stunned'
        ? '💫 拍晕中!'
        : (hu.state === 'chase' ? `🚨 ${hu.name}·追击!` : (hu.state === 'retreat' ? '离开中…' : `👁️ ${hu.name}`));
      drawBadge(ctx, sx, sy - 34, tag, {
        bg: hu.state === 'chase' ? 'rgba(153, 27, 27, 0.95)' : 'rgba(15, 23, 42, 0.88)',
        color: hu.state === 'chase' ? '#FEF08A' : '#FCA5A5',
        border: hu.state === 'chase' ? '#EF4444' : '#7F1D1D',
        fontSize: 10,
        padX: 6,
        h: 19,
        maxWidth: 112,
      });
    }

    // Pulsing Crimson Terror Vignette when chased or hunter within 210px!
    let minD = Infinity;
    let chasing = false;
    for (let i = 0; i < hunters.length; i++) {
      const d = hypot2(hunters[i].x, hunters[i].y, player.x, player.y);
      if (d < minD) minD = d;
      if (hunters[i].state === 'chase') chasing = true;
    }
    if (!player.sleeping && (chasing || minD < 230)) {
      const intensity = chasing ? (0.34 + Math.abs(Math.sin(t * 7)) * 0.22) : clamp((230 - minD) / 230, 0, 1) * 0.30;
      ctx.strokeStyle = `rgba(220, 38, 38, ${intensity.toFixed(3)})`;
      ctx.lineWidth = 26;
      ctx.strokeRect(0, 0, w, h);
    }

    if (lightningFlash > 0.05) {
      ctx.fillStyle = `rgba(226, 232, 240, ${(lightningFlash * 0.14).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  /**
   * Top-Right 15x15 Square Maze Horror Radar Minimap!
   * Shows square labyrinth corridors, rooms, pulsing EXIT beacon, player & nearby ghosts!
   */
  function drawSquareMazeMinimap(ctx, safe) {
    const cell = 5.2;
    const mapSz = Math.round(GRID_N * cell); // 78x78
    const mx = Math.round(safe.right - mapSz - 10);
    const my = Math.round(safe.top + 42);

    ctx.save();
    ctx.fillStyle = 'rgba(4, 7, 16, 0.90)';
    roundRectPath(ctx, mx - 4, my - 4, mapSz + 8, mapSz + 20, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    for (let r = 0; r < GRID_N; r++) {
      for (let c = 0; c < GRID_N; c++) {
        const ch = MAZE_ROWS[r][c];
        const px = mx + c * cell;
        const py = my + r * cell;
        if (ch === '#') {
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(px, py, cell - 0.4, cell - 0.4);
        } else if (ch === 'X') {
          ctx.fillStyle = '#10B981';
          ctx.fillRect(px, py, cell, cell);
        } else {
          const seen = explored[r * GRID_N + c] === 1;
          ctx.fillStyle = seen ? '#0F172A' : '#070A12';
          ctx.fillRect(px, py, cell, cell);
        }
      }
    }

    // Rooms on minimap
    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      const rx = mx + (rm.x / TILE) * cell;
      const ry = my + (rm.y / TILE) * cell;
      const rw = (rm.w / TILE) * cell;
      const rh = (rm.h / TILE) * cell;
      ctx.fillStyle = !rm.discovered
        ? 'rgba(100, 116, 139, 0.45)'
        : (rm.hasBed && !rm.bedBroken ? 'rgba(56, 189, 248, 0.65)' : 'rgba(239, 68, 68, 0.45)');
      ctx.fillRect(rx, ry, rw, rh);
    }

    // Pulsing EXIT beacon on minimap top-right
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mx + 13 * cell, my + 1.5 * cell, 4 + Math.sin(t * 6) * 1.5, 0, Math.PI * 2);
    ctx.stroke();

    // Fierce Ghosts radar blips
    for (let i = 0; i < hunters.length; i++) {
      const hu = hunters[i];
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(mx + (hu.x / TILE) * cell, my + (hu.y / TILE) * cell, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player Eggy dot
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(mx + (player.x / TILE) * cell, my + (player.y / TILE) * cell, 3.2, 0, Math.PI * 2);
    ctx.fill();

    fillFittedText(ctx, '🧭 迷宫雷达 (绿=出口)', mx + mapSz * 0.5, my + mapSz + 8, mapSz + 4, 8.8, {
      weight: 800,
      color: '#94A3B8',
    });
    ctx.restore();
  }

  function drawHud(ctx, w) {
    const safe = bridge.getSafeRect();
    const cx = w * 0.5;
    computeActionBtnRect();

    // Dark top HUD header scrim so maze world never bleeds behind Douyin's top bar
    ctx.fillStyle = 'rgba(4, 6, 14, 0.88)';
    ctx.fillRect(0, 0, w, safe.top + 38);

    const hudY = safe.top + 18;
    drawBadge(ctx, safe.left + 54, hudY, `⏱ ${elapsedSec.toFixed(2)}s`, {
      bg: 'rgba(15, 23, 42, 0.95)',
      color: '#FDE047',
      border: '#FACC15',
      fontSize: 13,
      h: 26,
      padX: 10,
      maxWidth: 104,
    });

    const totalDist = hypot2(startPos.x, startPos.y, exitZone.cx, exitZone.cy);
    const curDist = hypot2(player.x, player.y, exitZone.cx, exitZone.cy);
    const progPct = clamp(Math.round((1 - curDist / totalDist) * 100), 0, 99);
    drawBadge(ctx, cx, hudY, `🚪 迷宫出口 ${progPct}%`, {
      bg: 'rgba(6, 78, 59, 0.86)',
      color: '#A7F3D0',
      border: '#10B981',
      fontSize: 12,
      h: 26,
      padX: 10,
      maxWidth: 122,
    });

    const anyChase = hunters.some((hu) => hu.state === 'chase');
    const stText = player.sleeping ? '🔒 装睡隐匿' : (anyChase ? '🚨 猛鬼追击' : '🕯️ 潜行寻路');
    drawBadge(ctx, safe.right - 48, hudY, stText, {
      bg: player.sleeping ? 'rgba(12, 74, 110, 0.92)' : (anyChase ? 'rgba(153, 27, 27, 0.95)' : 'rgba(15, 23, 42, 0.92)'),
      color: player.sleeping ? '#BAE6FD' : (anyChase ? '#FEF08A' : '#CBD5E1'),
      border: player.sleeping ? '#38BDF8' : (anyChase ? '#EF4444' : '#475569'),
      fontSize: 11,
      h: 26,
      padX: 8,
      maxWidth: 92,
    });

    // Square Maze Minimap Radar
    drawSquareMazeMinimap(ctx, safe);

    // Floating Guidance Banner positioned cleanly to the left of the top-right radar minimap
    if (banner.timer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, banner.timer * 2.2);
      const availLeftW = Math.max(152, safe.width - 122);
      const banCx = safe.left + availLeftW * 0.5;
      drawBadge(ctx, banCx, safe.top + 56, banner.text, {
        bg: 'rgba(8, 12, 24, 0.94)',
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
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(joy.startX, joy.startY, 40, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.68)';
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
        bg: 'rgba(8, 12, 24, 0.85)',
        color: '#CBD5E1',
        border: 'rgba(148, 163, 184, 0.35)',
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
          subtitle: '隐藏台词：「只要我呼噜打得够响，追捕者就拿我没办法！」',
          img: assets.getEggy('green', 'sleep'),
          accent: '#38BDF8',
        };
      }
      return {
        title: elapsedSec <= 22 ? '👑 结局：惊魂夜闪电逃生王!' : '🚪 结局：冲出迷宫·重见黎明!',
        badge: `${brokeRecord ? '🏆 新纪录! ' : ''}最佳纪录 ${(bestTimeSec || elapsedSec).toFixed(2)}s · 装睡退鬼 ${foolCount} 次`,
        subtitle: '隐藏台词：「记住迷宫路线，午夜宿舍也困不住本蛋！」',
        img: assets.getEggy('green', 'happy'),
        accent: '#34D399',
      };
    }

    return {
      title: `🕯️ 结局：被【${caughtByName}】抓获!`,
      badge: `存活 ${elapsedSec.toFixed(2)}s · 装睡骗退猛鬼 ${foolCount} 次`,
      subtitle: '隐藏台词：「嘘……下次被盯上先拐弯进【有床】的房间锁门睡觉！」',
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
      computeActionBtnRect();
      updateCamera();
    },
    update,
    pointer,
    draw(ctx, w, h) {
      viewW = w;
      viewH = h;
      drawCachedBg(ctx, w, h, '#03040A', '#060812', '#04060D');

      const flicker = (Math.sin(t * 17) > 0.93 || Math.sin(t * 8.1) < -0.95) ? 0.32 : 1.0;

      ctx.save();
      juice.applyShake(ctx, w, h);
      drawWorld(ctx, w, h, flicker);
      drawHorrorBlackoutAndEyes(ctx, w, h);
      juice.draw(ctx);
      ctx.restore();

      drawHud(ctx, w);

      if (gameState !== 'playing') {
        const end = buildEndingInfo();
        resultBtns = drawResultCard(ctx, w, h, {
          title: end.title,
          scoreText: gameState === 'won' ? `逃生用时 ${elapsedSec.toFixed(2)} 秒` : '惊魂迷宫失陷',
          badge: end.badge,
          subtitle: end.subtitle,
          img: end.img,
          accent: end.accent,
          btnLabel: gameState === 'won' ? '再刷极限逃生纪录!' : '重新潜入惊魂迷宫!',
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
    },
  };
}
