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

const WORLD_W = 390;
const WORLD_H = 1900;

const PLAYER_R = 14;
const HUNTER_R = 17;
const PLAYER_BASE_SPEED = 154;
const HUNTER_PATROL_SPEED = 86;
const HUNTER_CHASE_SPEED = 174; // Faster than player -> must hide on a bed or juke LOS!
const HUNTER_RETREAT_SPEED = 148;
const VISION_RANGE = 196;
const VISION_HALF_ANGLE = 0.92; // ~53 deg each side (106 deg cone)

const HUNTER_ROSTER = [
  ['clown', 'catgirl'],
  ['stella', 'dorothy'],
  ['clown', 'belinda'],
];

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

function vibrateShortSafe() {
  try {
    if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') {
      dy.vibrateShort({});
    }
  } catch (_) {}
}

// Segment vs AABB intersection for authentic wall-occluded Hunter line-of-sight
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

function drawDormBedWorld(ctx, bed, room, sleepingHere, t) {
  const w = 46;
  const h = 64;
  const x = bed.x - w * 0.5;
  const y = bed.y - h * 0.5;
  ctx.save();

  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  roundRectPath(ctx, x + 2, y + 4, w, h, 8);
  ctx.fill();

  if (room.bedBroken) {
    // Broken bed after tanking a fierce ghost attack
    ctx.fillStyle = '#451A03';
    roundRectPath(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 10);
    ctx.lineTo(x + w - 6, y + h - 10);
    ctx.moveTo(x + w - 6, y + 10);
    ctx.lineTo(x + 6, y + h - 10);
    ctx.stroke();
    fillFittedText(ctx, '已破损', bed.x, bed.y, 44, 9.5, { weight: 900, color: '#FCA5A5' });
    ctx.restore();
    return;
  }

  // Warm wooden headboard & bed frame
  ctx.fillStyle = '#78350F';
  roundRectPath(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.fillStyle = '#B45309';
  roundRectPath(ctx, x + 2, y + 2, w - 4, 11, 5);
  ctx.fill();

  // Crisp white mattress & pillow
  ctx.fillStyle = '#E2E8F0';
  roundRectPath(ctx, x + 4, y + 12, w - 8, h - 16, 5);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, bed.x - (w - 16) * 0.5, y + 15, w - 16, 12, 4);
  ctx.fill();

  // Starry blue Haunted-Dorm blanket
  const qTop = sleepingHere ? y + 29 : y + 35;
  ctx.fillStyle = sleepingHere ? '#1D4ED8' : '#3B82F6';
  roundRectPath(ctx, x + 4, qTop, w - 8, y + h - 4 - qTop, 5);
  ctx.fill();
  ctx.fillStyle = '#93C5FD';
  roundRectPath(ctx, x + 6, qTop + 2, w - 12, 5, 2.5);
  ctx.fill();

  if (!sleepingHere) {
    const pulse = 0.5 + Math.sin(t * 5.8) * 0.28;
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
    ['hunters', 'stella'],
    ['hunters', 'dorothy'],
    ['hunters', 'belinda'],
    ['props', 'prop_fish'],
  ]);

  let viewW = 390;
  let viewH = 844;
  let t = 0;
  let runIndex = 0;

  // Game lifecycle: 'playing' | 'won' | 'lost'
  let gameState = 'playing';
  let timerStarted = false;
  let elapsedSec = 0;
  let bestTimeSec = typeof progress.bestDormEscapeSec === 'number' ? progress.bestDormEscapeSec : null;
  let brokeRecord = false;
  let foolCount = 0; // How many times we fooled a hunter by sleeping in bed!
  let banner = { text: '', color: '#FEF08A', border: '#FACC15', timer: 0 };

  // World Geometry
  const walls = [];
  const rooms = [];
  const items = []; // Speed shoes or protective salted fish inside empty trap rooms!
  const hunters = [];
  const exitZone = { x: 122, y: 82, w: 146, h: 62, cx: 195, cy: 113 };
  const startY = 1765;

  // Player State
  const player = {
    x: 195,
    y: startY,
    vx: 0,
    vy: 0,
    facingX: 1,
    runAnim: 0,
    sleeping: false,
    sleepRoom: null,
    bedHoldTimer: 0,
    speedBoostTimer: 0,
    hasFishShield: false,
    invulnTimer: 0,
    moveTarget: null, // Tap-to-move destination marker
  };

  // Camera vertical scroll
  let camY = WORLD_H - 844;
  let heartbeatCooldown = 0;

  // Touch / Virtual Joystick State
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

  // UI Hitboxes
  let actionBtnRect = { x: 95, y: 740, w: 200, h: 52 };
  let resultBtns = null;

  function showBanner(text, color = '#FEF08A', border = '#FACC15', duration = 2.0) {
    banner = { text, color, border, timer: duration };
  }

  function addWall(x, y, w, h) {
    if (w > 0 && h > 0) walls.push({ x, y, w, h });
  }

  function buildDormMap() {
    walls.length = 0;
    rooms.length = 0;
    items.length = 0;
    hunters.length = 0;

    // Outer perimeter walls of the 4-floor dormitory building
    addWall(0, 0, WORLD_W, 56); // Top outer roof wall
    addWall(0, WORLD_H - 36, WORLD_W, 40); // Bottom entrance wall
    addWall(0, 0, 18, WORLD_H); // Left building exterior wall
    addWall(WORLD_W - 18, 0, 18, WORLD_H); // Right building exterior wall

    // Exit Foyer side walls (y = 56 .. 248) funneling toward EXIT Gate
    addWall(18, 56, 74, 120);
    addWall(WORLD_W - 92, 56, 74, 120);

    // 4 Floors of Dormitory Rooms (Left Wing x = 18..146, Central Corridor x = 146..244, Right Wing x = 244..372)
    // Between floors are open cross-hallways + tactical pillars for juking line-of-sight!
    const floorSpecs = [
      { floor: 1, yTop: 1380, yBot: 1610, leftNo: '101', rightNo: '102' },
      { floor: 2, yTop: 1015, yBot: 1245, leftNo: '201', rightNo: '202' },
      { floor: 3, yTop: 650, yBot: 880, leftNo: '301', rightNo: '302' },
      { floor: 4, yTop: 285, yBot: 515, leftNo: '401', rightNo: '402' },
    ];

    // Floor 1 teaches both room types side-by-side (101=有床安全房, 102=无床空房+疾跑鞋);
    // Floors 2..4 randomize Left/Right bed vs empty trap room every run!
    const doubleBedFloor = 2 + Math.floor(Math.random() * 3); // one of 2F/3F/4F has 2 beds
    const emptyRoomsPool = [];

    for (let i = 0; i < floorSpecs.length; i++) {
      const fs = floorSpecs[i];
      const h = fs.yBot - fs.yTop;
      const doorTop = fs.yTop + Math.round(h * 0.35);
      const doorH = 68; // Generous 68px doorway so movement never snags!
      const doorBot = doorTop + doorH;
      const wallT = 10;

      let leftHasBed = true;
      let rightHasBed = true;
      if (fs.floor === 1) {
        leftHasBed = true;
        rightHasBed = false;
      } else if (fs.floor !== doubleBedFloor) {
        if (Math.random() < 0.5) rightHasBed = false;
        else leftHasBed = false;
      }

      // --- Left Room (x = 18 .. 146) ---
      const lX = 18;
      const lR = 146;
      addWall(lX, fs.yTop, lR - lX, wallT); // Top wall
      addWall(lX, fs.yBot - wallT, lR - lX, wallT); // Bottom wall
      addWall(lR - wallT, fs.yTop, wallT, doorTop - fs.yTop); // Right wall upper segment
      addWall(lR - wallT, doorBot, wallT, fs.yBot - doorBot); // Right wall lower segment

      const leftRoom = {
        id: fs.leftNo,
        side: 'left',
        floor: fs.floor,
        x: lX + 2,
        y: fs.yTop + wallT,
        w: lR - wallT - lX - 2,
        h: h - wallT * 2,
        doorRect: { x: lR - wallT, y: doorTop, w: wallT, h: doorH },
        doorCenter: { x: lR - wallT * 0.5, y: (doorTop + doorBot) * 0.5 },
        doorOutside: { x: lR + 24, y: (doorTop + doorBot) * 0.5 },
        hasBed: leftHasBed,
        bed: leftHasBed ? { x: lX + 46, y: fs.yTop + h * 0.52 } : null,
        bedBroken: false,
        wasScratched: false,
        doorLocked: false,
        doorAnim: 0,
        revealed: fs.floor === 1, // Floor 1 rooms visible from start so mechanic is obvious!
      };
      rooms.push(leftRoom);
      if (!leftHasBed) emptyRoomsPool.push(leftRoom);

      // --- Right Room (x = 244 .. 372) ---
      const rL = 244;
      const rR = 372;
      addWall(rL, fs.yTop, rR - rL, wallT);
      addWall(rL, fs.yBot - wallT, rR - rL, wallT);
      addWall(rL, fs.yTop, wallT, doorTop - fs.yTop);
      addWall(rL, doorBot, wallT, fs.yBot - doorBot);

      const rightRoom = {
        id: fs.rightNo,
        side: 'right',
        floor: fs.floor,
        x: rL + wallT,
        y: fs.yTop + wallT,
        w: rR - rL - wallT - 2,
        h: h - wallT * 2,
        doorRect: { x: rL, y: doorTop, w: wallT, h: doorH },
        doorCenter: { x: rL + wallT * 0.5, y: (doorTop + doorBot) * 0.5 },
        doorOutside: { x: rL - 24, y: (doorTop + doorBot) * 0.5 },
        hasBed: rightHasBed,
        bed: rightHasBed ? { x: rR - 46, y: fs.yTop + h * 0.52 } : null,
        bedBroken: false,
        wasScratched: false,
        doorLocked: false,
        doorAnim: 0,
        revealed: fs.floor === 1,
      };
      rooms.push(rightRoom);
      if (!rightHasBed) emptyRoomsPool.push(rightRoom);
    }

    // Tactical LOS-blocking Dorm Pillars in the 3 Cross-Hallway Plazas
    // Gives skilled players cover while creating exciting figure-8 patrol routes!
    addWall(174, 1296, 42, 34); // Plaza 1 pillar (between 1F & 2F)
    addWall(174, 932, 42, 34);  // Plaza 2 pillar (between 2F & 3F)
    addWall(174, 566, 42, 34);  // Plaza 3 pillar (between 3F & 4F)

    // Bottom Spawn Lobby side planters (y = 1660..1864)
    addWall(18, 1690, 58, 174);
    addWall(WORLD_W - 76, 1690, 58, 174);

    // Place High-Reward Speedrun Items inside Empty Trap Rooms so checking an empty room isn't dead space!
    for (let i = 0; i < emptyRoomsPool.length; i++) {
      const rm = emptyRoomsPool[i];
      const kind = i === 0 ? 'speed' : (i === 1 ? 'fish' : 'speed');
      items.push({
        room: rm,
        kind, // 'speed' = ⚡疾跑鞋 (+45% speed 3.8s) | 'fish' = 🐟护身咸鱼 (auto-slaps hunter once!)
        x: rm.side === 'left' ? rm.x + rm.w * 0.44 : rm.x + rm.w * 0.56,
        y: rm.y + rm.h * 0.52,
        collected: false,
      });
    }

    // Spawn 2 Fierce Ghosts (猛鬼追捕者) patrolling Lower Wing (1F-2F) and Upper Wing (3F-4F)
    const pair = HUNTER_ROSTER[runIndex % HUNTER_ROSTER.length];

    // Hunter 1 (1F-2F Wing): starts in Plaza 1 right wing heading toward central corridor (clear of top HUD & pillar!)
    hunters.push({
      id: pair[0],
      name: pair[0] === 'stella' ? '哑女猛鬼' : '小丑猛鬼',
      x: 286,
      y: 1313,
      angle: Math.PI,
      facingX: -1,
      state: 'patrol', // 'patrol' | 'chase' | 'inspect_door' | 'retreat' | 'stunned'
      wpIdx: 1,
      waypoints: [
        { x: 195, y: 1515 }, // 1F corridor between 101 & 102
        { x: 195, y: 1358 }, // Below Plaza 1 pillar
        { x: 295, y: 1313 }, // Plaza 1 right wing
        { x: 195, y: 1254 }, // Above Plaza 1 pillar
        { x: 195, y: 1130 }, // 2F corridor between 201 & 202
        { x: 195, y: 990 },  // Below Plaza 2 pillar
        { x: 95, y: 1313 },  // Plaza 1 left wing
      ],
      targetRoom: null,
      inspectTimer: 0,
      scratchCount: 0,
      retreatTimer: 0,
      retreatWpIdx: 4,
      stunTimer: 0,
      lastSeenX: 286,
      lastSeenY: 1313,
      loseSightTimer: 0,
      alertPop: 0,
    });

    // Hunter 2 (3F-4F Wing): patrols upper floors & guards approach to EXIT Gate
    hunters.push({
      id: pair[1],
      name: pair[1] === 'catgirl' ? '影爪猛鬼' : (pair[1] === 'dorothy' ? '桃乐丝猛鬼' : '画中猛鬼'),
      x: 290,
      y: 584,
      angle: Math.PI,
      facingX: -1,
      state: 'patrol',
      wpIdx: 2,
      waypoints: [
        { x: 195, y: 898 }, // Above Plaza 2
        { x: 195, y: 765 }, // 3F corridor between 301 & 302
        { x: 195, y: 625 }, // Below Plaza 3 pillar
        { x: 92, y: 583 },  // Plaza 3 left wing
        { x: 195, y: 540 }, // Above Plaza 3 pillar
        { x: 195, y: 398 }, // 4F corridor between 401 & 402
        { x: 195, y: 224 }, // Top Exit Foyer threshold!
        { x: 298, y: 583 }, // Plaza 3 right wing
      ],
      targetRoom: null,
      inspectTimer: 0,
      scratchCount: 0,
      retreatTimer: 0,
      retreatWpIdx: 0,
      stunTimer: 0,
      lastSeenX: 195,
      lastSeenY: 584,
      loseSightTimer: 0,
      alertPop: 0,
    });
  }

  function resetRun() {
    gameState = 'playing';
    timerStarted = false;
    elapsedSec = 0;
    brokeRecord = false;
    foolCount = 0;
    resultBtns = null;

    player.x = 195;
    player.y = startY;
    player.vx = 0;
    player.vy = 0;
    player.facingX = 1;
    player.runAnim = 0;
    player.sleeping = false;
    player.sleepRoom = null;
    player.bedHoldTimer = 0;
    player.speedBoostTimer = 0;
    player.hasFishShield = false;
    player.invulnTimer = 0;
    player.moveTarget = null;

    joy.active = false;
    joy.dx = 0;
    joy.dy = 0;

    juice.clear();
    buildDormMap();
    camY = clamp(player.y - viewH * 0.64, 0, Math.max(0, WORLD_H - viewH));
    showBanner('🚪 躲避猛鬼冲向顶部出口 · 进【有床】房间装睡可让猛鬼离开！', '#FEF08A', '#FACC15', 2.8);
  }

  function getActiveObstacles(includeLockedDoors = true) {
    if (!includeLockedDoors) return walls;
    const list = walls.slice();
    for (let i = 0; i < rooms.length; i++) {
      if (rooms[i].doorLocked) list.push(rooms[i].doorRect);
    }
    return list;
  }

  function resolveCircleObstacles(ent, radius, obsList) {
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < obsList.length; i++) {
        const r = obsList[i];
        const nx = clamp(ent.x, r.x, r.x + r.w);
        const ny = clamp(ent.y, r.y, r.y + r.h);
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
            // Inside rect center fallback: push out via shallowest axis
            const penL = Math.abs(ent.x - r.x);
            const penR = Math.abs(r.x + r.w - ent.x);
            const penT = Math.abs(ent.y - r.y);
            const penB = Math.abs(r.y + r.h - ent.y);
            const m = Math.min(penL, penR, penT, penB);
            if (m === penL) ent.x = r.x - radius;
            else if (m === penR) ent.x = r.x + r.w + radius;
            else if (m === penT) ent.y = r.y - radius;
            else ent.y = r.y + r.h + radius;
          }
        }
      }
    }
  }

  function hasLineOfSight(x0, y0, x1, y1) {
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      if (segmentIntersectsRect(x0, y0, x1, y1, w.x, w.y, w.w, w.h)) return false;
    }
    for (let i = 0; i < rooms.length; i++) {
      if (rooms[i].doorLocked) {
        const dr = rooms[i].doorRect;
        if (segmentIntersectsRect(x0, y0, x1, y1, dr.x, dr.y, dr.w, dr.h)) return false;
      }
    }
    return true;
  }

  function findNearestAvailableBedRoom(maxDist = 74) {
    let best = null;
    let bestD = maxDist;
    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      if (!rm.hasBed || rm.bedBroken || !rm.bed) continue;
      const d = hypot2(player.x, player.y, rm.bed.x, rm.bed.y);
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

    player.sleeping = true;
    player.sleepRoom = rm;
    player.x = rm.bed.x;
    player.y = rm.bed.y;
    player.vx = 0;
    player.vy = 0;
    player.moveTarget = null;
    rm.doorLocked = true;

    vibrateShortSafe();
    audio.play('slam', 0.80, 1.06);
    audio.play('boing', 0.55, 1.15);
    juice.punch(5, 0, -1, 0.012);
    juice.ring(rm.bed.x, rm.bed.y - camY, 52, '#38BDF8');

    // Push any hunter that happens to overlap the doorway/room slightly outside the locked iron door
    for (let i = 0; i < hunters.length; i++) {
      const h = hunters[i];
      if (
        h.x >= rm.x - 10 && h.x <= rm.x + rm.w + 10
        && h.y >= rm.y - 6 && h.y <= rm.y + rm.h + 6
      ) {
        h.x = rm.doorOutside.x;
        h.y = rm.doorOutside.y;
      }

      // If this hunter was chasing us OR patrolling near our room, make it inspect the door & leave!
      const dRoom = hypot2(h.x, h.y, rm.doorOutside.x, rm.doorOutside.y);
      if (h.state === 'chase' || dRoom < 235) {
        h.state = 'inspect_door';
        h.targetRoom = rm;
        h.inspectTimer = 1.05;
        h.scratchCount = 0;
      }
    }

    showBanner(`🔒 已在 ${rm.id}室 上床装睡！猛鬼看到你在睡觉就会离开`, '#7DD3FC', '#38BDF8', 2.2);
  }

  function wakeUpFromBed() {
    if (!player.sleeping) return;
    const rm = player.sleepRoom;
    player.sleeping = false;
    player.sleepRoom = null;
    player.bedHoldTimer = 0;

    if (rm) {
      rm.doorLocked = false;
      // Move slightly off bed center toward doorway so auto-bed doesn't immediately re-trigger
      player.x += rm.side === 'left' ? 28 : -28;
      if (rm.wasScratched) {
        rm.bedBroken = true;
      }
    }
    // Refreshing 1.25s post-nap adrenaline sprint boost!
    player.speedBoostTimer = Math.max(player.speedBoostTimer, 1.25);
    vibrateShortSafe();
    audio.play('jump', 0.68, 1.16);
    juice.ring(player.x, player.y - camY, 44, '#34D399');
    showBanner('⚡ 起床冲刺加速！趁猛鬼走远快冲向顶部出口', '#6EE7B7', '#10B981', 1.6);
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

  function moveHunterSmart(h, tx, ty, speed, dt, obs, smoothTurn = false) {
    const ang = Math.atan2(ty - h.y, tx - h.x);
    if (smoothTurn) {
      const turnStep = angleDiff(h.angle, ang);
      h.angle += clamp(turnStep, -8.5 * dt, 8.5 * dt);
    } else {
      h.angle = ang;
    }
    h.facingX = Math.cos(ang) >= 0 ? 1 : -1;

    const prevX = h.x;
    const prevY = h.y;
    const step = speed * dt;
    h.x += Math.cos(ang) * step;
    h.y += Math.sin(ang) * step;
    resolveCircleObstacles(h, HUNTER_R, obs);

    // If blocked head-on by a pillar or doorway wall, steer tangentially around it!
    const actualMove = hypot2(prevX, prevY, h.x, h.y);
    if (actualMove < step * 0.45 && step > 0.001) {
      const sideSign = (tx < 195 || (Math.abs(tx - 195) < 12 && h.x < 195)) ? -1 : 1;
      const altA1 = ang + sideSign * (Math.PI * 0.46);
      const altA2 = ang - sideSign * (Math.PI * 0.46);
      const c1 = { x: prevX + Math.cos(altA1) * step, y: prevY + Math.sin(altA1) * step };
      resolveCircleObstacles(c1, HUNTER_R, obs);
      const c2 = { x: prevX + Math.cos(altA2) * step, y: prevY + Math.sin(altA2) * step };
      resolveCircleObstacles(c2, HUNTER_R, obs);
      const pick = hypot2(c1.x, c1.y, tx, ty) <= hypot2(c2.x, c2.y, tx, ty) ? c1 : c2;
      h.x = pick.x;
      h.y = pick.y;
    }
  }

  function updateHunters(dt) {
    const obs = getActiveObstacles(true);
    let anyChasing = false;
    let minHunterDist = Infinity;

    for (let i = 0; i < hunters.length; i++) {
      const h = hunters[i];
      if (h.alertPop > 0) h.alertPop = Math.max(0, h.alertPop - dt * 2.8);

      const distToPlayer = hypot2(h.x, h.y, player.x, player.y);
      if (distToPlayer < minHunterDist) minHunterDist = distToPlayer;

      // 1. Stunned by protective Salted Fish!
      if (h.state === 'stunned') {
        h.stunTimer -= dt;
        h.angle += dt * 9;
        if (h.stunTimer <= 0) {
          h.state = 'retreat';
          h.retreatTimer = 2.2;
          h.retreatWpIdx = pickFarthestWaypoint(h, player.x, player.y);
        }
        continue;
      }

      // 2. Inspecting locked dorm door while player is sleeping -> Scratches door & LEAVES!
      if (h.state === 'inspect_door') {
        const rm = h.targetRoom;
        if (!player.sleeping || !rm || player.sleepRoom !== rm) {
          h.state = 'chase';
          h.lastSeenX = player.x;
          h.lastSeenY = player.y;
          h.loseSightTimer = 2.4;
          continue;
        }
        const tx = rm.doorOutside.x;
        const ty = rm.doorOutside.y;
        const dDoor = hypot2(h.x, h.y, tx, ty);
        if (dDoor > 11) {
          moveHunterSmart(h, tx, ty, HUNTER_PATROL_SPEED * 1.45, dt, obs, false);
        } else {
          // Face the locked door and scratch 2 times before giving up & leaving!
          h.angle = rm.side === 'left' ? Math.PI : 0;
          h.facingX = rm.side === 'left' ? -1 : 1;
          h.inspectTimer -= dt;
          if (h.scratchCount === 0 && h.inspectTimer <= 0.85) {
            h.scratchCount = 1;
            rm.wasScratched = true;
            audio.play('slam', 0.65, 0.92);
            juice.punch(4.5, rm.side === 'left' ? -1 : 1, 0, 0.01);
            juice.burst(rm.doorCenter.x, rm.doorCenter.y - camY, 7, ['#FACC15', '#EF4444', '#FFFFFF'], 130, 4);
          } else if (h.scratchCount === 1 && h.inspectTimer <= 0.38) {
            h.scratchCount = 2;
            audio.play('crack', 0.58, 1.05);
            juice.punch(4.5, rm.side === 'left' ? 1 : -1, 0, 0.01);
          }
          if (h.inspectTimer <= 0) {
            foolCount++;
            h.state = 'retreat';
            h.retreatTimer = 3.0;
            h.retreatWpIdx = pickFarthestWaypoint(h, rm.doorOutside.x, rm.doorOutside.y);
            audio.play('coin', 0.72, 1.15);
            showBanner('✅ 装睡骗过猛鬼！猛鬼已转身离开，快划动屏幕起床冲！', '#6EE7B7', '#10B981', 2.4);
          }
        }
        continue;
      }

      // 3. Retreating away after seeing player asleep in bed!
      if (h.state === 'retreat') {
        h.retreatTimer -= dt;
        const wp = h.waypoints[h.retreatWpIdx] || h.waypoints[0];
        const dWp = hypot2(h.x, h.y, wp.x, wp.y);
        if (dWp > 12) {
          moveHunterSmart(h, wp.x, wp.y, HUNTER_RETREAT_SPEED, dt, obs, false);
        } else {
          h.wpIdx = (h.retreatWpIdx + 1) % h.waypoints.length;
        }
        if (h.retreatTimer <= 0) {
          h.state = 'patrol';
          h.wpIdx = (h.retreatWpIdx + 1) % h.waypoints.length;
        }
        continue;
      }

      // 4. Check if Hunter spots awake player!
      let canSeePlayer = false;
      if (!player.sleeping && player.invulnTimer <= 0) {
        if (distToPlayer <= VISION_RANGE) {
          const toPlayerAng = Math.atan2(player.y - h.y, player.x - h.x);
          const diff = Math.abs(angleDiff(h.angle, toPlayerAng));
          const closeSense = distToPlayer <= 56;
          if ((diff <= VISION_HALF_ANGLE || closeSense) && hasLineOfSight(h.x, h.y, player.x, player.y)) {
            canSeePlayer = true;
          }
        }
      }

      if (canSeePlayer) {
        if (h.state !== 'chase') {
          h.state = 'chase';
          h.alertPop = 1.0;
          vibrateShortSafe();
          audio.play('alarm', 0.72, 1.06);
          juice.punch(5.5, 0, 1, 0.012);
          showBanner('🚨 被猛鬼看到了！快躲进【有床】的房间上床睡觉！', '#FCA5A5', '#EF4444', 2.3);
        }
        h.lastSeenX = player.x;
        h.lastSeenY = player.y;
        h.loseSightTimer = 2.6;
      }

      // 5. Execute Chase or Patrol movement
      if (h.state === 'chase') {
        if (player.sleeping) {
          h.state = 'inspect_door';
          h.targetRoom = player.sleepRoom;
          h.inspectTimer = 1.0;
          h.scratchCount = 0;
          continue;
        }
        anyChasing = true;
        if (!canSeePlayer) {
          h.loseSightTimer -= dt;
          if (h.loseSightTimer <= 0) {
            h.state = 'patrol';
            showBanner('😮‍💨 甩开猛鬼视线了！继续冲向顶部出口', '#FDE047', '#FACC15', 1.6);
            continue;
          }
        }
        const tx = canSeePlayer ? player.x : h.lastSeenX;
        const ty = canSeePlayer ? player.y : h.lastSeenY;
        const dTarget = hypot2(h.x, h.y, tx, ty);
        if (dTarget > 4) {
          moveHunterSmart(h, tx, ty, HUNTER_CHASE_SPEED, dt, obs, false);
        } else if (!canSeePlayer) {
          h.loseSightTimer = Math.min(h.loseSightTimer, 0.35);
        }
      } else {
        const wp = h.waypoints[h.wpIdx];
        const dWp = hypot2(h.x, h.y, wp.x, wp.y);
        if (dWp <= 12) {
          h.wpIdx = (h.wpIdx + 1) % h.waypoints.length;
        } else {
          moveHunterSmart(h, wp.x, wp.y, HUNTER_PATROL_SPEED, dt, obs, true);
        }
      }

      // 6. Check Catch Collision against awake player!
      if (!player.sleeping && player.invulnTimer <= 0 && hypot2(h.x, h.y, player.x, player.y) < PLAYER_R + HUNTER_R - 3) {
        if (player.hasFishShield) {
          // Protective Salted Fish auto-counter!
          player.hasFishShield = false;
          player.invulnTimer = 1.4;
          player.speedBoostTimer = Math.max(player.speedBoostTimer, 1.5);
          h.state = 'stunned';
          h.stunTimer = 2.6;
          vibrateShortSafe();
          audio.play('fish_slap', 0.90, 1.04);
          juice.punch(9, 0, -1, 0.02);
          juice.ring(h.x, h.y - camY, 76, '#FACC15');
          juice.burst(h.x, h.y - camY, 16, ['#FACC15', '#38BDF8', '#FFFFFF'], 220, 5.5);
          showBanner('🐟 护身咸鱼拍晕猛鬼 2.6 秒！快趁现在冲向出口！', '#FEF08A', '#FACC15', 2.2);
        } else {
          // Caught by Fierce Ghost!
          gameState = 'lost';
          joy.active = false;
          vibrateShortSafe();
          audio.play('fail', 0.85, 1.0);
          audio.play('crack', 0.65, 0.95);
          juice.punch(11, 0, 1, 0.025);
          juice.burst(player.x, player.y - camY, 18, ['#EF4444', '#F97316', '#FFFFFF'], 230, 6);
          return;
        }
      }
    }

    // Proximity Heartbeat SFX when a fierce ghost is near or chasing!
    if (!player.sleeping && (anyChasing || minHunterDist < 220)) {
      heartbeatCooldown -= dt;
      if (heartbeatCooldown <= 0) {
        const rate = anyChasing ? 1.24 : 0.98;
        audio.play('heartbeat', anyChasing ? 0.72 : 0.45, rate);
        heartbeatCooldown = anyChasing ? 0.52 : 0.88;
      }
    }
  }

  function update(dt) {
    t += dt;
    if (banner.timer > 0) banner.timer = Math.max(0, banner.timer - dt);
    juice.update(dt);

    // Animate iron doors smoothly
    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      const target = rm.doorLocked ? 1 : 0;
      rm.doorAnim += (target - rm.doorAnim) * (1 - Math.exp(-16 * dt));
    }

    if (gameState !== 'playing') return;

    // Auto-start speedrun clock on first movement OR after 1.5s grace period
    if (!timerStarted && t >= 1.5) timerStarted = true;
    if (timerStarted) elapsedSec += dt;

    if (player.speedBoostTimer > 0) player.speedBoostTimer = Math.max(0, player.speedBoostTimer - dt);
    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);

    // Player Movement (Joystick OR Tap-to-move)
    if (!player.sleeping) {
      let mx = 0;
      let my = 0;
      if (joy.active && (Math.abs(joy.dx) > 4 || Math.abs(joy.dy) > 4)) {
        const mag = Math.hypot(joy.dx, joy.dy);
        const norm = Math.min(1, mag / 42);
        mx = (joy.dx / mag) * norm;
        my = (joy.dy / mag) * norm;
      } else if (player.moveTarget) {
        const dx = player.moveTarget.x - player.x;
        const dy = player.moveTarget.y - player.y;
        const d = Math.hypot(dx, dy);
        if (d <= 8) {
          if (player.moveTarget.autoBedRoom) {
            enterBedSleep(player.moveTarget.autoBedRoom);
          }
          player.moveTarget = null;
        } else {
          mx = dx / d;
          my = dy / d;
        }
      }

      const spd = PLAYER_BASE_SPEED * (player.speedBoostTimer > 0 ? 1.42 : 1.0);
      if (Math.abs(mx) > 0.01 || Math.abs(my) > 0.01) {
        if (!timerStarted) timerStarted = true;
        player.vx = mx * spd;
        player.vy = my * spd;
        if (Math.abs(mx) > 0.08) player.facingX = mx >= 0 ? 1 : -1;
        player.runAnim += dt * (player.speedBoostTimer > 0 ? 16 : 11);
        player.x += player.vx * dt;
        player.y += player.vy * dt;
        resolveCircleObstacles(player, PLAYER_R, getActiveObstacles(true));
      } else {
        player.vx = 0;
        player.vy = 0;
      }

      // Reveal nearby rooms when peeking near their doorway (Fog-of-War discovery!)
      for (let i = 0; i < rooms.length; i++) {
        const rm = rooms[i];
        if (!rm.revealed) {
          const dDoor = hypot2(player.x, player.y, rm.doorCenter.x, rm.doorCenter.y);
          const inside = player.x >= rm.x && player.x <= rm.x + rm.w && player.y >= rm.y && player.y <= rm.y + rm.h;
          if (dDoor < 138 || inside) {
            rm.revealed = true;
            if (!rm.hasBed && dDoor < 95) {
              audio.play('click', 0.55, 0.85);
              showBanner(`⚠️ ${rm.id}室 是空房没床！小心别被堵在里面`, '#FCA5A5', '#F87171', 1.6);
            }
          }
        }
      }

      // Auto-hop onto bed when stepping right onto an intact bed!
      const onBedRoom = findNearestAvailableBedRoom(24);
      if (onBedRoom) {
        player.bedHoldTimer += dt;
        if (!joy.active || player.bedHoldTimer >= 0.20) {
          enterBedSleep(onBedRoom);
        }
      } else {
        player.bedHoldTimer = 0;
      }

      // Pick up bonus Speed Shoes or Protective Salted Fish inside Empty Rooms!
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (!it.collected && hypot2(player.x, player.y, it.x, it.y) < 26) {
          it.collected = true;
          vibrateShortSafe();
          audio.play('coin', 0.85, 1.18);
          juice.ring(it.x, it.y - camY, 54, '#FACC15');
          if (it.kind === 'speed') {
            player.speedBoostTimer = 4.0;
            showBanner('⚡ 拾取疾跑溜溜鞋！移速暴涨 4 秒，直冲出口！', '#FEF08A', '#FACC15', 2.0);
          } else {
            player.hasFishShield = true;
            showBanner('🐟 拾取护身咸鱼！可自动拍晕猛鬼 1 次保命！', '#7DD3FC', '#38BDF8', 2.2);
          }
        }
      }

      // Check Victory at Top EXIT Gate!
      if (
        player.x >= exitZone.x && player.x <= exitZone.x + exitZone.w
        && player.y >= exitZone.y && player.y <= exitZone.y + exitZone.h + 10
      ) {
        gameState = 'won';
        joy.active = false;
        const finalSec = Math.max(0.5, +elapsedSec.toFixed(2));
        elapsedSec = finalSec;
        if (bestTimeSec === null || finalSec < bestTimeSec) {
          brokeRecord = bestTimeSec !== null;
          bestTimeSec = finalSec;
          progress.bestDormEscapeSec = finalSec;
        }
        progress.score = Math.max(progress.score || 0, Math.round(Math.max(100, 3000 - finalSec * 60)));
        vibrateShortSafe();
        audio.play('win', 0.88, 1.04);
        audio.play('firework', 0.72, 1.05);
        juice.punch(9, 0, -1, 0.02);
        juice.burst(viewW * 0.5, exitZone.cy - camY + 20, 24, ['#34D399', '#FACC15', '#38BDF8', '#FFFFFF'], 250, 6);
        return;
      }
    }

    // Update Fierce Ghosts AI
    updateHunters(dt);

    // Smooth vertical camera tracking (keeps Eggy around 63% screen Y so you see deep up the dorm corridor!)
    const targetCamY = clamp(player.y - viewH * 0.63, 0, Math.max(0, WORLD_H - viewH));
    camY += (targetCamY - camY) * (1 - Math.exp(-9.5 * dt));
  }

  function computeHudLayout(w, h) {
    viewW = w;
    viewH = h;
    const safe = bridge.getSafeRect();
    const cx = w * 0.5;
    const symBotW = bridge.getSymSafeWidth(safe.bottom - 34, 48);
    const btnW = Math.min(224, Math.max(172, symBotW - 12));
    const btnH = 48;
    actionBtnRect = {
      x: Math.round(cx - btnW * 0.5),
      y: Math.round(safe.bottom - btnH - 8),
      w: btnW,
      h: btnH,
    };
    return { safe, cx };
  }

  function drawDormWorld(ctx, w, h) {
    ctx.save();
    ctx.translate(0, -camY);

    const visTop = Math.max(0, camY - 40);
    const visBot = Math.min(WORLD_H, camY + h + 40);

    // 1. Corridor Checkerboard Haunted-Dorm Tile Grid
    const tile = 32;
    const startRow = Math.floor(visTop / tile);
    const endRow = Math.ceil(visBot / tile);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.34)';
    for (let r = startRow; r < endRow; r++) {
      for (let c = 0; c < 13; c++) {
        if ((r + c) % 2 === 0) {
          ctx.fillRect(c * tile, r * tile, tile, tile);
        }
      }
    }

    // Floor Guide Stripes down the Central Corridor
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(195, Math.max(160, visTop));
    ctx.lineTo(195, Math.min(1730, visBot));
    ctx.stroke();

    // Subtle upward chevron arrows along corridor floor guiding player toward EXIT
    for (let ay = 1640; ay >= 220; ay -= 180) {
      if (ay < visTop - 20 || ay > visBot + 20) continue;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.20)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(183, ay + 8);
      ctx.lineTo(195, ay - 4);
      ctx.lineTo(207, ay + 8);
      ctx.stroke();
    }

    // 2. Start Safe Lobby Carpet (Bottom)
    if (visBot > 1650) {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
      roundRectPath(ctx, 84, 1695, 222, 146, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      fillFittedText(ctx, '1F 宿管门厅 · 起点', 195, 1818, 180, 12, { weight: 800, color: '#6EE7B7' });
    }

    // 3. Top Glowing EXIT Escape Gate!
    if (visTop < 220) {
      const pulse = 0.22 + Math.sin(t * 6) * 0.10;
      ctx.fillStyle = `rgba(16, 185, 129, ${pulse})`;
      roundRectPath(ctx, exitZone.x - 6, exitZone.y - 6, exitZone.w + 12, exitZone.h + 12, 16);
      ctx.fill();

      ctx.fillStyle = '#064E3B';
      roundRectPath(ctx, exitZone.x, exitZone.y, exitZone.w, exitZone.h, 12);
      ctx.fill();
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 3.2;
      roundRectPath(ctx, exitZone.x, exitZone.y, exitZone.w, exitZone.h, 12);
      ctx.stroke();

      fillFittedText(ctx, '🚪 EXIT 逃生出口', exitZone.cx, exitZone.cy - 7, exitZone.w - 16, 15, {
        weight: 900,
        color: '#A7F3D0',
      });
      fillFittedText(ctx, '冲进此处立即通关计时!', exitZone.cx, exitZone.cy + 13, exitZone.w - 16, 10, {
        weight: 800,
        color: '#FDE047',
      });
    }

    // 4. Dormitory Rooms (Floors, Beds, Empty Trap Markers, Fog-of-War, Iron Doors)
    for (let i = 0; i < rooms.length; i++) {
      const rm = rooms[i];
      if (rm.y + rm.h < visTop - 30 || rm.y > visBot + 30) continue;

      const sleepingHere = player.sleeping && player.sleepRoom === rm;

      // Room floor surface
      if (!rm.revealed) {
        ctx.fillStyle = 'rgba(11, 15, 29, 0.92)';
      } else if (sleepingHere) {
        ctx.fillStyle = 'rgba(14, 30, 62, 0.92)';
      } else if (rm.hasBed && !rm.bedBroken) {
        ctx.fillStyle = 'rgba(36, 49, 78, 0.85)';
      } else {
        ctx.fillStyle = 'rgba(42, 24, 36, 0.76)';
      }
      ctx.fillRect(rm.x, rm.y, rm.w, rm.h);

      // Room number plate
      fillFittedText(
        ctx,
        `${rm.id}室`,
        rm.x + rm.w * 0.5,
        rm.y + 16,
        rm.w - 14,
        11,
        { weight: 900, color: !rm.revealed ? '#64748B' : (rm.hasBed && !rm.bedBroken ? '#FDE047' : '#FCA5A5') },
      );

      if (!rm.revealed) {
        // Mystery unpeeked room
        fillFittedText(ctx, '? 未知房间', rm.x + rm.w * 0.5, rm.y + rm.h * 0.48, rm.w - 16, 12.5, {
          weight: 800,
          color: '#64748B',
        });
        fillFittedText(ctx, '靠近门口查看有无床', rm.x + rm.w * 0.5, rm.y + rm.h * 0.63, rm.w - 14, 9.2, {
          weight: 700,
          color: '#475569',
        });
      } else if (rm.hasBed && rm.bed) {
        drawDormBedWorld(ctx, rm.bed, rm, sleepingHere, t);
        if (!rm.bedBroken && !sleepingHere) {
          fillFittedText(ctx, '有床可装睡', rm.bed.x, rm.bed.y + 44, 72, 9.5, {
            weight: 800,
            color: '#FDE047',
          });
        }
      } else {
        // Empty Bedless Room visual warning!
        const cxR = rm.x + rm.w * 0.5;
        const cyR = rm.y + rm.h * 0.52;
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.35)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cxR - 18, cyR - 14);
        ctx.lineTo(cxR + 18, cyR + 14);
        ctx.moveTo(cxR + 18, cyR - 14);
        ctx.lineTo(cxR - 18, cyR + 14);
        ctx.stroke();
        fillFittedText(ctx, '无床空房!', cxR, rm.y + rm.h - 18, rm.w - 16, 10, {
          weight: 800,
          color: '#F87171',
        });
      }

      // Sliding Iron Dorm Door in Doorway
      const dr = rm.doorRect;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
      ctx.fillRect(dr.x, dr.y, dr.w, dr.h);
      if (rm.doorAnim > 0.03) {
        const closedH = dr.h * rm.doorAnim;
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(dr.x + 1, dr.y, dr.w - 2, closedH);
        ctx.strokeStyle = '#BAE6FD';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(dr.x + 1, dr.y, dr.w - 2, closedH);
      } else {
        // Open door hinge nubs
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(dr.x, dr.y, dr.w, 6);
        ctx.fillRect(dr.x, dr.y + dr.h - 6, dr.w, 6);
      }
    }

    // 5. Bonus Items inside Empty Rooms (⚡疾跑鞋 / 🐟护身咸鱼)
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.collected || !it.room.revealed) continue;
      if (it.y < visTop - 30 || it.y > visBot + 30) continue;

      const bob = Math.sin(t * 5 + i) * 3;
      ctx.save();
      ctx.fillStyle = it.kind === 'speed' ? 'rgba(250, 204, 21, 0.22)' : 'rgba(56, 189, 248, 0.22)';
      ctx.beginPath();
      ctx.arc(it.x, it.y + bob, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = it.kind === 'speed' ? '#FACC15' : '#38BDF8';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      if (it.kind === 'fish') {
        drawSprite(ctx, assets.getProp('prop_fish'), it.x, it.y + bob, 28, 28, { rot: -0.35 });
        fillFittedText(ctx, '护身咸鱼', it.x, it.y + 24, 58, 8.8, { weight: 800, color: '#7DD3FC' });
      } else {
        fillFittedText(ctx, '⚡', it.x, it.y + bob + 1, 24, 16, { weight: 900, color: '#FEF08A' });
        fillFittedText(ctx, '疾跑鞋', it.x, it.y + 24, 54, 8.8, { weight: 800, color: '#FEF08A' });
      }
      ctx.restore();
    }

    // 6. 3D-Beveled Haunted Dorm Brick Walls
    for (let i = 0; i < walls.length; i++) {
      const wl = walls[i];
      if (wl.y + wl.h < visTop - 10 || wl.y > visBot + 10) continue;
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(wl.x, wl.y, wl.w, wl.h);
      ctx.fillStyle = '#475569';
      ctx.fillRect(wl.x, wl.y, wl.w, Math.min(4, wl.h));
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1;
      ctx.strokeRect(wl.x, wl.y, wl.w, wl.h);
    }

    // 7. Tap-to-move destination ring
    if (player.moveTarget && !player.sleeping) {
      const pulse = 8 + Math.sin(t * 8) * 2.5;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(player.moveTarget.x, player.moveTarget.y, pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 8. Fierce Ghosts (猛鬼追捕者) + Vision Cones + State Callouts!
    for (let i = 0; i < hunters.length; i++) {
      const h = hunters[i];
      if (h.y < visTop - 140 || h.y > visBot + 140) continue;

      // Vision Cone (hidden when retreating or stunned)
      if (h.state === 'patrol' || h.state === 'chase') {
        const isChase = h.state === 'chase';
        ctx.save();
        ctx.fillStyle = isChase ? 'rgba(239, 68, 68, 0.24)' : 'rgba(244, 63, 94, 0.14)';
        ctx.beginPath();
        ctx.moveTo(h.x, h.y);
        const rays = 14;
        for (let r = 0; r <= rays; r++) {
          const a = h.angle - VISION_HALF_ANGLE + (r / rays) * (VISION_HALF_ANGLE * 2);
          // Clip cone ray visually against walls for crisp stealth readability!
          let dist = VISION_RANGE;
          for (let step = 28; step <= VISION_RANGE; step += 24) {
            const rx = h.x + Math.cos(a) * step;
            const ry = h.y + Math.sin(a) * step;
            if (!hasLineOfSight(h.x, h.y, rx, ry)) {
              dist = step - 12;
              break;
            }
          }
          ctx.lineTo(h.x + Math.cos(a) * dist, h.y + Math.sin(a) * dist);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Ground aura under Hunter
      ctx.save();
      ctx.fillStyle = h.state === 'chase'
        ? 'rgba(239, 68, 68, 0.36)'
        : (h.state === 'retreat' || h.state === 'stunned' ? 'rgba(148, 163, 184, 0.22)' : 'rgba(225, 29, 72, 0.24)');
      ctx.beginPath();
      ctx.arc(h.x, h.y + 10, 20 + Math.sin(t * 7 + i) * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const hBob = Math.sin(t * (h.state === 'chase' ? 14 : 6) + i) * 2.5;
      drawSprite(ctx, assets.getHunter(h.id), h.x, h.y - 6 + hBob, 56, 56, {
        shadow: true,
        flipX: h.facingX < 0,
        rot: h.state === 'stunned' ? Math.sin(t * 22) * 0.35 : 0,
      });

      // Clear AI State Tag above Hunter so mechanic is 100% transparent!
      let tagTxt = '';
      let tagBg = 'rgba(15, 23, 42, 0.90)';
      let tagCol = '#CBD5E1';
      let tagBorder = '#64748B';
      if (h.state === 'chase') {
        tagTxt = '! 发现蛋仔 · 狂追中';
        tagBg = 'rgba(127, 29, 29, 0.95)';
        tagCol = '#FECACA';
        tagBorder = '#EF4444';
      } else if (h.state === 'inspect_door') {
        tagTxt = '哐! 锁门睡着了?';
        tagBg = 'rgba(30, 41, 59, 0.94)';
        tagCol = '#FDE047';
        tagBorder = '#FACC15';
      } else if (h.state === 'retreat') {
        tagTxt = '↩ 没抓到 · 离开中';
        tagBg = 'rgba(6, 78, 59, 0.92)';
        tagCol = '#A7F3D0';
        tagBorder = '#34D399';
      } else if (h.state === 'stunned') {
        tagTxt = '💫 被咸鱼拍晕!';
        tagBg = 'rgba(120, 53, 15, 0.94)';
        tagCol = '#FEF08A';
        tagBorder = '#FACC15';
      } else {
        tagTxt = h.name;
      }

      drawBadge(ctx, h.x, h.y - 38, tagTxt, {
        bg: tagBg,
        color: tagCol,
        border: tagBorder,
        fontSize: 8.8,
        padX: 6,
        h: 16,
        noClamp: true,
      });
    }

    // 9. Player Eggy (Either fast asleep in bed as green_sleep OR sprinting through corridors!)
    if (player.sleeping) {
      drawSprite(ctx, assets.getEggy('green', 'sleep'), player.x, player.y - 3, 40, 40, { shadow: false });
      const zFloat = (t * 20) % 16;
      fillFittedText(ctx, 'Zzz...', player.x + 20, player.y - 22 - zFloat * 0.4, 42, 11, {
        weight: 900,
        color: '#BAE6FD',
      });
    } else {
      // Speed boost aura or Fish Shield ring
      if (player.speedBoostTimer > 0) {
        ctx.save();
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(player.x, player.y, 20 + Math.sin(t * 16) * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (player.hasFishShield) {
        const orbitA = t * 4.5;
        drawSprite(
          ctx,
          assets.getProp('prop_fish'),
          player.x + Math.cos(orbitA) * 22,
          player.y + Math.sin(orbitA) * 22,
          22,
          22,
          { rot: orbitA + 1.2 },
        );
      }

      const isMoving = Math.hypot(player.vx, player.vy) > 5;
      const anyChase = hunters.some((h) => h.state === 'chase');
      let eggSprite;
      if (anyChase || player.speedBoostTimer > 0) {
        const frame = Math.floor(player.runAnim) % 3;
        eggSprite = frame === 0
          ? assets.getEggy('red', 'walk')
          : (frame === 1 ? assets.getEggy('red', 'run2') : assets.getEggy('red', 'run3'));
      } else {
        eggSprite = isMoving ? assets.getEggy('yellow', 'walk') : assets.getEggy('yellow', 'std');
      }
      const hop = isMoving ? Math.abs(Math.sin(player.runAnim)) * -4 : Math.sin(t * 4) * 1.5;
      drawSprite(ctx, eggSprite, player.x, player.y - 3 + hop, 38, 38, {
        shadow: true,
        flipX: player.facingX < 0,
      });
    }

    ctx.restore();
  }

  function drawTopHudAndControls(ctx, w, h, m) {
    const { safe, cx } = m;
    const anyChasing = hunters.some((hu) => hu.state === 'chase');
    const anyInspect = hunters.some((hu) => hu.state === 'inspect_door');
    const minDist = hunters.reduce((acc, hu) => Math.min(acc, hypot2(hu.x, hu.y, player.x, player.y)), Infinity);

    // Subtle red horror edge vignette when chased or hunter is very close!
    if (!player.sleeping && (anyChasing || minDist < 190)) {
      const pulse = anyChasing
        ? 0.24 + Math.sin(t * 12) * 0.10
        : clamp((190 - minDist) / 190, 0, 1) * 0.16;
      ctx.save();
      ctx.strokeStyle = '#EF4444';
      ctx.globalAlpha = pulse;
      ctx.lineWidth = 12;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.restore();
    }

    // Clean dark top header scrim so scrolling world labels never bleed behind Douyin's top bar or our Timer HUD!
    const hudY = safe.top + 16;
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 26, 0.86)';
    ctx.fillRect(0, 0, w, hudY + 20);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, hudY + 20);
    ctx.lineTo(w, hudY + 20);
    ctx.stroke();
    ctx.restore();

    // 1. Left Speedrun Timer Pill
    const timerW = 114;
    const timerX = 12;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    roundRectPath(ctx, timerX, hudY - 14, timerW, 28, 14);
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    fillFittedText(ctx, `⏱ ${elapsedSec.toFixed(2)}s`, timerX + timerW * 0.5, hudY + 0.5, timerW - 12, 13.5, {
      weight: 900,
      family: '"Arial Black", system-ui, sans-serif',
      color: '#FEF08A',
    });
    ctx.restore();

    // 2. Center Escape Distance Progress Bar
    const totalDist = startY - exitZone.cy;
    const pct = clamp(Math.round(((startY - player.y) / totalDist) * 100), 0, 100);
    const barL = timerX + timerW + 8;
    const statusW = 96;
    const statusX = w - 12 - statusW;
    const barW = Math.max(84, statusX - 8 - barL);
    const barH = 24;
    const barY = hudY - barH * 0.5;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    roundRectPath(ctx, barL, barY, barW, barH, 12);
    ctx.fill();
    const fillW = Math.max(16, (barW - 4) * (pct / 100));
    ctx.fillStyle = '#10B981';
    roundRectPath(ctx, barL + 2, barY + 2, fillW, barH - 4, 10);
    ctx.fill();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    roundRectPath(ctx, barL + 2, barY + 2, barW - 4, barH - 4, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, barL, barY, barW, barH, 12);
    ctx.stroke();
    fillFittedText(ctx, `出口 ${pct}%`, barL + barW * 0.5, hudY + 0.5, barW - 10, 10.8, {
      weight: 900,
      color: '#ECFDF5',
      minSize: 8.8,
    });
    ctx.restore();

    // 3. Right Stealth / Alert Status Pill
    let stTxt = '安全潜行';
    let stBg = 'rgba(15, 23, 42, 0.88)';
    let stCol = '#A7F3D0';
    let stBorder = '#34D399';
    if (player.sleeping) {
      stTxt = anyInspect ? '哐! 猛鬼查房' : '装睡隐匿中';
      stBg = 'rgba(12, 34, 68, 0.92)';
      stCol = '#7DD3FC';
      stBorder = '#38BDF8';
    } else if (anyChasing) {
      stTxt = '! 猛鬼追击';
      stBg = 'rgba(127, 29, 29, 0.94)';
      stCol = '#FECACA';
      stBorder = '#EF4444';
    } else if (minDist < 210) {
      stTxt = '猛鬼靠近!';
      stBg = 'rgba(120, 53, 15, 0.92)';
      stCol = '#FDE047';
      stBorder = '#F59E0B';
    }
    drawBadge(ctx, statusX + statusW * 0.5, hudY, stTxt, {
      bg: stBg,
      color: stCol,
      border: stBorder,
      fontSize: 10.8,
      padX: 8,
      h: 26,
      maxWidth: statusW,
      noClamp: true,
    });

    // Optional Best Record sub-tag under timer
    if (bestTimeSec !== null) {
      fillFittedText(ctx, `最快纪录 ${bestTimeSec.toFixed(2)}s`, timerX + timerW * 0.5, hudY + 23, timerW, 9.5, {
        weight: 800,
        color: '#94A3B8',
      });
    }

    // Dynamic Situation Banner below Top HUD
    if (banner.timer > 0 && banner.text) {
      const fade = clamp(banner.timer / 0.3, 0, 1);
      ctx.save();
      ctx.globalAlpha = fade;
      drawBadge(ctx, cx, hudY + 42, banner.text, {
        bg: 'rgba(13, 20, 40, 0.93)',
        color: banner.color,
        border: banner.border,
        fontSize: 11.2,
        padX: 12,
        h: 24,
        maxWidth: w - 24,
        noClamp: true,
      });
      ctx.restore();
    }

    // Off-screen Hunter Direction Warning Indicators (if a chasing hunter is off-screen!)
    for (let i = 0; i < hunters.length; i++) {
      const hu = hunters[i];
      const sy = hu.y - camY;
      if (hu.state === 'chase' && (sy < safe.top + 30 || sy > h - 30)) {
        const edgeY = sy < safe.top + 30 ? safe.top + 64 : safe.bottom - 72;
        drawBadge(ctx, clamp(hu.x, 70, w - 70), edgeY, sy < safe.top + 30 ? '▲ 猛鬼从上方追来!' : '▼ 猛鬼从身后追来!', {
          bg: 'rgba(127, 29, 29, 0.94)',
          color: '#FECACA',
          border: '#EF4444',
          fontSize: 10,
          padX: 8,
          h: 20,
          noClamp: true,
        });
      }
    }

    // === BOTTOM SYMMETRIC ACTION BUTTON / JOYSTICK GUIDE ===
    const nearBedRoom = !player.sleeping ? findNearestAvailableBedRoom(76) : null;
    if (player.sleeping) {
      const ghostStillAtDoor = hunters.some((hu) => hu.state === 'inspect_door' && hu.targetRoom === player.sleepRoom);
      drawPillButton(
        ctx,
        actionBtnRect,
        ghostStillAtDoor ? '嘘…猛鬼正在门外!' : '起床冲向出口',
        {
          bg: ghostStillAtDoor ? '#1E3A8A' : '#10B981',
          bgBottom: ghostStillAtDoor ? '#172554' : '#047857',
          border: ghostStillAtDoor ? '#60A5FA' : '#A7F3D0',
          text: '#FFFFFF',
          fontSize: 16.5,
          subLabel: ghostStillAtDoor ? '等它转身离开再动' : '点击或划动屏幕立即冲刺',
          radius: 24,
          shimmer: ghostStillAtDoor ? null : t,
        },
      );
    } else if (nearBedRoom) {
      drawPillButton(ctx, actionBtnRect, `上床装睡 (${nearBedRoom.id}室)`, {
        bg: '#2563EB',
        bgBottom: '#1D4ED8',
        border: '#FEF08A',
        text: '#FFFFFF',
        fontSize: 16.5,
        subLabel: '锁死铁门 · 猛鬼即刻离开',
        radius: 24,
        shimmer: t,
      });
    } else {
      // Subtle translucent control guide pill (doesn't block view; clears bottom-right audio icon!)
      const hintTxt = player.hasFishShield
        ? '🐟 护身咸鱼已就绪 · 按住拖动冲向顶部出口'
        : (player.speedBoostTimer > 0
          ? `⚡ 疾跑冲刺中 (${player.speedBoostTimer.toFixed(1)}s) · 直奔顶部出口!`
          : '按住任意处拖动走位 · 遇猛鬼进【有床】房睡觉');
      drawBadge(ctx, cx, actionBtnRect.y + actionBtnRect.h * 0.5, hintTxt, {
        bg: 'rgba(15, 23, 42, 0.80)',
        color: '#CBD5E1',
        border: 'rgba(148, 163, 184, 0.30)',
        fontSize: 10.6,
        padX: 12,
        h: 28,
        maxWidth: actionBtnRect.w + 36,
        noClamp: true,
      });
    }

    // Floating Virtual Joystick visual under thumb while dragging
    if (joy.active && !player.sleeping) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(joy.startX, joy.startY, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const dist = Math.hypot(joy.dx, joy.dy);
      const clampR = Math.min(34, dist);
      const kx = dist > 0.1 ? joy.startX + (joy.dx / dist) * clampR : joy.startX;
      const ky = dist > 0.1 ? joy.startY + (joy.dy / dist) * clampR : joy.startY;

      ctx.fillStyle = 'rgba(250, 204, 21, 0.88)';
      ctx.beginPath();
      ctx.arc(kx, ky, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function getSpeedrunTitle(sec) {
    if (sec < 15.0) return '⚡ 闪电装睡神 · 宿管拦不住';
    if (sec < 22.0) return '🛏️ 殿堂戏精皇 · 丝滑逃生';
    if (sec < 32.0) return '🏃 惊魂逃生王 · 稳健通关';
    return '💤 佛系赖床蛋 · 惊险生还';
  }

  function pointer(type, pt) {
    if (type === 'pointerdown') {
      audio.unlock();

      if (gameState !== 'playing') {
        if (resultBtns?.btnRect && hitRect(pt, resultBtns.btnRect)) {
          vibrateShortSafe();
          audio.play('boing', 0.75);
          runIndex++;
          resetRun();
        }
        return;
      }

      // 1. Check bottom Sleep / Wake action button!
      const nearBed = !player.sleeping ? findNearestAvailableBedRoom(76) : null;
      if ((player.sleeping || nearBed) && hitRect(pt, actionBtnRect)) {
        if (player.sleeping) wakeUpFromBed();
        else if (nearBed) enterBedSleep(nearBed);
        return;
      }

      // 2. Respect Douyin Detail left return-swipe & right 44pt profile-swipe margins on gesture start
      if (pt.x < 20 || pt.x > viewW - 44) return;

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
      if (!joy.active || gameState !== 'playing') return;
      joy.curX = pt.x;
      joy.curY = pt.y;
      joy.dx = pt.x - joy.startX;
      joy.dy = pt.y - joy.startY;
      if (Math.hypot(joy.dx, joy.dy) > 10) {
        joy.moved = true;
        player.moveTarget = null;
        // Dragging while asleep wakes Eggy right up and sprints!
        if (player.sleeping) {
          const ghostAtDoor = hunters.some((hu) => hu.state === 'inspect_door' && hu.targetRoom === player.sleepRoom);
          if (!ghostAtDoor || Math.hypot(joy.dx, joy.dy) > 26) {
            wakeUpFromBed();
          }
        }
      }
      return;
    }

    if (type === 'pointerup' || type === 'pointercancel') {
      if (!joy.active) return;
      const wasTap = !joy.moved && type === 'pointerup' && gameState === 'playing';
      joy.active = false;
      joy.dx = 0;
      joy.dy = 0;

      // Quick tap on map: either tap a nearby bed to hop in, wake up, or tap-to-move to target point!
      if (wasTap) {
        const worldX = pt.x;
        const worldY = pt.y + camY;
        if (player.sleeping) {
          const ghostAtDoor = hunters.some((hu) => hu.state === 'inspect_door' && hu.targetRoom === player.sleepRoom);
          if (!ghostAtDoor) wakeUpFromBed();
          return;
        }
        if (!timerStarted) timerStarted = true;
        // Check if user tapped directly on a revealed intact bed Room
        let tappedBedRoom = null;
        for (let i = 0; i < rooms.length; i++) {
          const rm = rooms[i];
          if (rm.revealed && rm.hasBed && !rm.bedBroken && rm.bed && hypot2(worldX, worldY, rm.bed.x, rm.bed.y) < 42) {
            tappedBedRoom = rm;
            break;
          }
        }
        if (tappedBedRoom && hypot2(player.x, player.y, tappedBedRoom.bed.x, tappedBedRoom.bed.y) < 76) {
          enterBedSleep(tappedBedRoom);
        } else {
          player.moveTarget = {
            x: clamp(worldX, 30, WORLD_W - 30),
            y: clamp(worldY, 72, WORLD_H - 50),
            autoBedRoom: tappedBedRoom,
          };
          audio.play('click', 0.35, 1.15);
        }
      }
    }
  }

  function draw(ctx, w, h) {
    drawCachedBg(ctx, w, h, '#080C1A', '#10182E', '#0C1224');
    const m = computeHudLayout(w, h);

    ctx.save();
    juice.applyShake(ctx, w, h);
    drawDormWorld(ctx, w, h);
    drawTopHudAndControls(ctx, w, h, m);
    ctx.restore();

    juice.draw(ctx);

    if (gameState === 'won') {
      const recLine = brokeRecord
        ? `🔥 刷新最快逃生纪录！装睡骗过猛鬼 ${foolCount} 次`
        : `最快纪录 ${bestTimeSec.toFixed(2)} 秒 · 本局骗过猛鬼 ${foolCount} 次`;
      resultBtns = drawResultCard(ctx, w, h, {
        title: '🎉 逃出猛鬼宿舍！',
        scoreText: `用时 ${elapsedSec.toFixed(2)} 秒`,
        badge: getSpeedrunTitle(elapsedSec),
        subtitle: `${recLine} · 每局房间床位随机刷新，敢挑战更短秒数吗？`,
        img: assets.getEggy('green', 'happy'),
        accent: '#34D399',
        btnLabel: '再来一局刷最快秒数',
      });
    } else if (gameState === 'lost') {
      const totalDist = startY - exitZone.cy;
      const pct = clamp(Math.round(((startY - player.y) / totalDist) * 100), 0, 99);
      resultBtns = drawResultCard(ctx, w, h, {
        title: '😱 被猛鬼抓住了！',
        scoreText: `已冲至出口 ${pct}%`,
        badge: `存活 ${elapsedSec.toFixed(1)} 秒 · 骗过猛鬼 ${foolCount} 次`,
        subtitle: '诀窍：被猛鬼看到后立刻冲进【有床】房间上床装睡，猛鬼挠门后就会离开！',
        img: assets.getHunter(hunters[0]?.id || 'clown'),
        accent: '#F87171',
        btnLabel: '立即重开逃生',
      });
    }
  }

  resetRun();

  return {
    playable() { return true; },
    layout(w, h) { computeHudLayout(w, h); },
    update,
    pointer,
    draw,
    restart() {
      runIndex++;
      resetRun();
    },
    cancel() {
      joy.active = false;
      joy.dx = 0;
      joy.dy = 0;
    },
  };
}
