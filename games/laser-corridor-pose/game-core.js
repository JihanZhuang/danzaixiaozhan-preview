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

// Analytical 2-Bone Inverse Kinematics (Law of Cosines) — silky natural elbow & knee bending!
function solveIK2(rx, ry, tx, ty, L1, L2, bendSign = 1) {
  const dx = tx - rx, dy = ty - ry;
  const maxReach = (L1 + L2) * 0.992;
  const minReach = Math.abs(L1 - L2) + 2;
  const d = clamp(Math.hypot(dx, dy), minReach, maxReach);
  const baseAng = Math.atan2(dy, dx);
  const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const a = Math.acos(cosA);
  const jointAng = baseAng + bendSign * a;
  const jx = rx + Math.cos(jointAng) * L1;
  const jy = ry + Math.sin(jointAng) * L1;
  const ex = rx + (dx / Math.max(0.001, Math.hypot(dx, dy))) * d;
  const ey = ry + (dy / Math.max(0.001, Math.hypot(dx, dy))) * d;
  return { jx, jy, ex, ey };
}

// 8 Iconic Escalating Resident Evil Laser Formations in normalized corridor coords: nx ∈ [-1, 1], ny ∈ [0, 1]
const WAVES = [
  {
    name: '水平腰斩线',
    hint: '低伏贴地或撑墙跃过',
    dur: 3.1,
    lines: [[[-1, 0.56], [1, 0.56]]],
  },
  {
    name: '低空扫腿光',
    hint: '一键「撑墙悬」或抬起双腿!',
    dur: 3.1,
    lines: [[[-1, 0.80], [1, 0.80]]],
  },
  {
    name: '双线夹心缝',
    hint: '缩在上下红线中间缝隙',
    dur: 3.0,
    lines: [[[-1, 0.28], [1, 0.28]], [[-1, 0.80], [1, 0.80]]],
  },
  {
    name: '死神斜劈斩',
    hint: '贴角躲避或顺着斜线弯腰',
    dur: 2.9,
    lines: [[[-1, 0.16], [1, 0.88]]],
  },
  {
    name: '双刃 X 交叉',
    hint: '蹲进下方三角或顶角空档!',
    dur: 2.9,
    lines: [[[-1, 0.10], [1, 0.90]], [[1, 0.10], [-1, 0.90]]],
  },
  {
    name: '窄缝垂直门',
    hint: '收紧手脚穿过中央窄缝',
    dur: 2.8,
    lines: [[[-0.36, 0.0], [-0.36, 1.0]], [[0.36, 0.0], [0.36, 1.0]]],
  },
  {
    name: '三线封锁阵',
    hint: '找准唯一安全角塞进去!',
    dur: 2.9,
    lines: [[[-1, 0.42], [1, 0.42]], [[0.14, 0.0], [0.14, 1.0]], [[-1, 0.88], [0.40, 0.0]]],
  },
  {
    name: '生化终极网格!!',
    hint: '缩成一团钻进中央安全方格!',
    dur: 3.2,
    lines: [
      [[-0.44, 0.0], [-0.44, 1.0]],
      [[0.44, 0.0], [0.44, 1.0]],
      [[-1, 0.30], [1, 0.30]],
      [[-1, 0.72], [1, 0.72]],
    ],
  },
];

// 4 Ultra-Snappy 1-Tap Acrobatic Quick-Pose Presets (in normalized corridor coordinates!)
const QUICK_POSES = [
  {
    id: 'prone',
    label: '贴地趴',
    icon: '🧎',
    // Clean Hollywood low belly-crawl plank along the floor: head low right, legs stretched straight behind left!
    pose: { hipX: -0.04, hipY: 0.91, tilt: 1.48, hl: [0.34, 0.95], hr: [0.52, 0.95], fl: [-0.66, 0.94], fr: [-0.52, 0.96] },
  },
  {
    id: 'split',
    label: '一字马',
    icon: '🤸',
    pose: { hipX: 0.0, hipY: 0.90, tilt: 0.0, hl: [-0.26, 0.78], hr: [0.26, 0.78], fl: [-0.66, 0.96], fr: [0.66, 0.96] },
  },
  {
    id: 'wall',
    label: '撑墙悬',
    icon: '🕷️',
    pose: { hipX: 0.0, hipY: 0.30, tilt: 0.0, hl: [-0.74, 0.18], hr: [0.74, 0.18], fl: [-0.74, 0.48], fr: [0.74, 0.48] },
  },
  {
    id: 'tuck',
    label: '缩团球',
    icon: '🧘',
    // Neat compact cannonball tuck centered perfectly inside the Wave 8 Bio-Lab Grid safe square!
    pose: { hipX: 0.0, hipY: 0.56, tilt: 0.0, hl: [-0.20, 0.52], hr: [0.20, 0.52], fl: [-0.15, 0.65], fr: [0.15, 0.65] },
  },
];

const STAND_POSE = {
  hipX: 0.0, hipY: 0.68, tilt: 0.0,
  hl: [-0.36, 0.66], hr: [0.36, 0.66],
  fl: [-0.22, 0.96], fr: [0.22, 0.96],
};

export function createLaserCorridorCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio(
    ['corridor_hum', 'laser_charge', 'laser_sweep', 'graze_ting', 'limb_slice', 'door_escape', 'base:click'],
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
  let waveZ = 0;      // 0.0 (far door) -> 1.0 (Spy plane!) -> 1.18 (past camera)
  let waveDur = 3.0;
  let waveTimer = 0;
  let sweepChecked = false;
  let closestGrazeMm = 999;
  let bestWaveGrazeMm = 999;
  let cleanWaves = 0;
  let hitStop = 0;
  let flashAlpha = 0;
  let alertFlash = 0;
  let activeWave = WAVES[0];

  // Spy pose in normalized corridor space (smoothly lerped from target pose!)
  const pose = {
    hipX: 0, hipY: 0.66, tilt: 0,
    hl: [-0.30, 0.56], hr: [0.30, 0.56],
    fl: [-0.20, 0.97], fr: [0.20, 0.97],
  };
  const targetPose = {
    hipX: 0, hipY: 0.66, tilt: 0,
    hl: [-0.30, 0.56], hr: [0.30, 0.56],
    fl: [-0.20, 0.97], fr: [0.20, 0.97],
  };

  // Limb integrity (`true` = attached, `false` = cleanly cyber-severed by laser!)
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
    let n = 2; // Head + Torso core = 40% base + 15% per limb = 100%!
    if (limbsAlive.armL) n++;
    if (limbsAlive.armR) n++;
    if (limbsAlive.legL) n++;
    if (limbsAlive.legR) n++;
    return Math.round((40 + (n - 2) * 15));
  }

  function buildWave(idx) {
    if (idx < WAVES.length) return WAVES[idx];
    // Endless procedural high-intensity Resident Evil waves!
    const pick = WAVES[(idx * 3 + 2) % WAVES.length];
    return {
      name: `无尽红线 #${idx + 1}`,
      hint: '极限闪避!',
      dur: Math.max(1.85, 2.7 - (idx - WAVES.length) * 0.08),
      lines: pick.lines,
    };
  }

  function startWave(idx) {
    waveIdx = idx;
    activeWave = buildWave(idx);
    phase = 'pose';
    phaseT = 0;
    waveZ = 0.04;
    waveDur = isFeed ? 1.85 : activeWave.dur;
    waveTimer = waveDur;
    sweepChecked = false;
    if (!isFeed) audio.play('laser_charge', 0.56, 0.96 + Math.min(0.25, idx * 0.03));
  }

  function startRun(isEndless = false) {
    endlessMode = isEndless;
    limbsAlive.armL = true; limbsAlive.armR = true;
    limbsAlive.legL = true; limbsAlive.legR = true;
    clonePoseTo(STAND_POSE, pose);
    clonePoseTo(STAND_POSE, targetPose);
    activeDragHandle = null;
    detachedLimbs.length = 0;
    sparks.length = 0;
    callouts.length = 0;
    closestGrazeMm = 999;
    bestWaveGrazeMm = 999;
    cleanWaves = 0;
    hitStop = 0;
    flashAlpha = 0;
    alertFlash = 0;
    startWave(0);
    if (!isFeed) syncBgm(true);
  }

  function applyQuickPose(presetId) {
    if (phase !== 'pose') return;
    const found = QUICK_POSES.find((p) => p.id === presetId);
    if (!found) return;
    clonePoseTo(found.pose, targetPose);
    // Keep current horizontal corridor bias if player already slid left/right for asymmetric waves
    if (presetId === 'tuck' || presetId === 'prone') {
      const shiftX = clamp(pose.hipX, -0.58, 0.58);
      targetPose.hipX = shiftX;
      targetPose.hl[0] = clamp(found.pose.hl[0] + shiftX, -0.94, 0.94);
      targetPose.hr[0] = clamp(found.pose.hr[0] + shiftX, -0.94, 0.94);
      targetPose.fl[0] = clamp(found.pose.fl[0] + shiftX, -0.94, 0.94);
      targetPose.fr[0] = clamp(found.pose.fr[0] + shiftX, -0.94, 0.94);
    }
    if (!isFeed) audio.play('base:click', 0.55, 1.18);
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
      // Far vault door rectangle matching corridor_bg.jpg!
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

  // Solve Full Spy Skeleton in Screen Pixels (`box` at z=1.0)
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

    // Shoulder left/right offset perpendicular to spine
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

    // Natural anatomical IK bend directions: elbows & knees bend cleanly outward (zero pretzel tangling!)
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

  // Evaluate Exact Collision Between Spy Skeleton & Current Wave's Red Laser Lines!
  function evaluateLaserHits(skel, box) {
    const hits = { core: false, armL: false, armR: false, legL: false, legR: false };
    const hitPts = [];
    let minClearPx = 999;
    const beamR = 4.5;

    for (const seg of activeWave.lines) {
      const p0 = normToScreen(seg[0][0], seg[0][1], box, 1.0);
      const p1 = normToScreen(seg[1][0], seg[1][1], box, 1.0);

      // 1. Head & Torso (FATAL if sliced!)
      const dHead = pointSegDist(skel.head.x, skel.head.y, p0.x, p0.y, p1.x, p1.y) - (skel.headR * 0.82 + beamR);
      minClearPx = Math.min(minClearPx, dHead);
      if (dHead <= 0) { hits.core = true; hitPts.push({ x: skel.head.x, y: skel.head.y }); }

      const dTorso = segSegDist(skel.hip.x, skel.hip.y, skel.sh.x, skel.sh.y, p0.x, p0.y, p1.x, p1.y) - (10 * skel.scale + beamR);
      minClearPx = Math.min(minClearPx, dTorso);
      if (dTorso <= 0) { hits.core = true; hitPts.push({ x: (skel.hip.x + skel.sh.x) * 0.5, y: (skel.hip.y + skel.sh.y) * 0.5 }); }

      // 2. Articulated Limbs (Severable PG-13 cyber-limbs!)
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
      checkLimb('armL', skel.shL, skel.armL, 6.5 * skel.scale);
      checkLimb('armR', skel.shR, skel.armR, 6.5 * skel.scale);
      checkLimb('legL', skel.hipL, skel.legL, 7.5 * skel.scale);
      checkLimb('legR', skel.hipR, skel.legR, 7.5 * skel.scale);
    }

    const anyHit = hits.core || hits.armL || hits.armR || hits.legL || hits.legR;
    return { hits, hitPts, anyHit, clearMm: Math.max(1, Math.round(minClearPx * 1.4)) };
  }

  function spawnSeveredLimb(x0, y0, x1, y1, sideDir) {
    detachedLimbs.push({
      x: (x0 + x1) * 0.5,
      y: (y0 + y1) * 0.5,
      len: Math.max(24, dist2(x0, y0, x1, y1)),
      ang: Math.atan2(y1 - y0, x1 - x0),
      vx: sideDir * (95 + Math.random() * 110),
      vy: -135 - Math.random() * 80,
      vang: sideDir * (7 + Math.random() * 6),
      life: 3.5,
    });
    for (let k = 0; k < 18; k++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 210;
      sparks.push({ x: (x0 + x1) * 0.5, y: (y0 + y1) * 0.5, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 60, r: 2.2 + Math.random() * 2.4, color: k % 2 === 0 ? '#38BDF8' : '#FFFFFF', life: 0.55 });
    }
  }

  function resolveLaserSweep(layout) {
    if (!layout || !layout.box) return;
    const skel = computeSkeleton(layout.box);
    const ev = evaluateLaserHits(skel, layout.box);

    if (ev.hits.core) {
      // FATAL CORE/HEAD SLICE -> Shatter into cyber-pieces!
      phase = 'dead';
      phaseT = 0;
      hitStop = 0.11;
      flashAlpha = 0.80;
      alertFlash = 1.0;
      syncBgm(false);
      if (!isFeed) audio.play('limb_slice', 0.98, 0.82);
      juice.punch(16, 1, 0.4, 0.04);
      spawnSeveredLimb(skel.hip.x, skel.hip.y, skel.sh.x, skel.sh.y, -1);
      spawnSeveredLimb(skel.sh.x, skel.sh.y, skel.head.x, skel.head.y, 1);
      if (limbsAlive.armL) spawnSeveredLimb(skel.shL.x, skel.shL.y, skel.armL.ex, skel.armL.ey, -1);
      if (limbsAlive.armR) spawnSeveredLimb(skel.shR.x, skel.shR.y, skel.armR.ex, skel.armR.ey, 1);
      if (limbsAlive.legL) spawnSeveredLimb(skel.hipL.x, skel.hipL.y, skel.legL.ex, skel.legL.ey, -1);
      if (limbsAlive.legR) spawnSeveredLimb(skel.hipR.x, skel.hipR.y, skel.legR.ex, skel.legR.ey, 1);
      return;
    }

    const lostNames = [];
    if (ev.hits.armL && limbsAlive.armL) {
      limbsAlive.armL = false; lostNames.push('左臂');
      spawnSeveredLimb(skel.shL.x, skel.shL.y, skel.armL.ex, skel.armL.ey, -1);
    }
    if (ev.hits.armR && limbsAlive.armR) {
      limbsAlive.armR = false; lostNames.push('右臂');
      spawnSeveredLimb(skel.shR.x, skel.shR.y, skel.armR.ex, skel.armR.ey, 1);
    }
    if (ev.hits.legL && limbsAlive.legL) {
      limbsAlive.legL = false; lostNames.push('左腿');
      spawnSeveredLimb(skel.hipL.x, skel.hipL.y, skel.legL.ex, skel.legL.ey, -1);
    }
    if (ev.hits.legR && limbsAlive.legR) {
      limbsAlive.legR = false; lostNames.push('右腿');
      spawnSeveredLimb(skel.hipR.x, skel.hipR.y, skel.legR.ex, skel.legR.ey, 1);
    }

    if (lostNames.length > 0) {
      hitStop = 0.085;
      flashAlpha = 0.45;
      alertFlash = 0.85;
      if (!isFeed) audio.play('limb_slice', 0.90, 1.05);
      juice.punch(10, 1, 0, 0.02);
      callouts.length = 0;
      callouts.push({
        x: layout.box.cx, y: layout.box.top + 38,
        text: `${lostNames.join('+')}被切! 完好度 ${getIntegrityPct()}%`,
        color: '#FCA5A5', life: 1.15, maxLife: 1.15,
      });
    } else {
      // 100% CLEAN MILLIMETER DODGE!!
      cleanWaves++;
      bestWaveGrazeMm = ev.clearMm;
      if (ev.clearMm < closestGrazeMm) closestGrazeMm = ev.clearMm;
      if (!isFeed) audio.play('graze_ting', 0.86, 1.0 + Math.min(0.4, cleanWaves * 0.04));
      juice.punch(4.5, 0, 1, 0);
      const txt = ev.clearMm <= 12 ? `极限贴线 · 仅差 ${ev.clearMm}mm!!` : `丝滑躲过! (余量 ${ev.clearMm}mm)`;
      callouts.length = 0;
      callouts.push({
        x: layout.box.cx, y: layout.box.top + 38,
        text: txt,
        color: ev.clearMm <= 12 ? '#FEF08A' : '#34D399',
        life: 1.05, maxLife: 1.05,
      });
      for (let k = 0; k < 16; k++) {
        const a = Math.random() * Math.PI * 2;
        sparks.push({ x: skel.sh.x, y: skel.sh.y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150 - 50, r: 2.2, color: '#FEF08A', life: 0.48 });
      }
    }
  }

  // Pointer Interaction: Grab ANY joint handle, drag body, or tap Quick-Poses / Instant Pass!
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

    // 1. Check 1-Tap Quick-Pose buttons
    if (layout.quickBtns) {
      for (const qb of layout.quickBtns) {
        if (pt.x >= qb.x && pt.x <= qb.x + qb.w && pt.y >= qb.y && pt.y <= qb.y + qb.h) {
          applyQuickPose(qb.id);
          return true;
        }
      }
    }
    // 2. Check Instant Pass (`⚡ 过线!`) button
    if (layout.goBtn) {
      const b = layout.goBtn;
      if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
        triggerInstantSweep();
        return true;
      }
    }

    // 3. Grab nearest Joint Handle (generous 40px touch radius!) or grab whole Spy body!
    const skel = computeSkeleton(layout.box);
    const handles = [
      { id: 'head', x: skel.head.x, y: skel.head.y, alive: true },
      { id: 'hl', x: skel.armL.ex, y: skel.armL.ey, alive: limbsAlive.armL },
      { id: 'hr', x: skel.armR.ex, y: skel.armR.ey, alive: limbsAlive.armR },
      { id: 'fl', x: skel.legL.ex, y: skel.legL.ey, alive: limbsAlive.legL },
      { id: 'fr', x: skel.legR.ex, y: skel.legR.ey, alive: limbsAlive.legR },
      { id: 'body', x: skel.hip.x, y: skel.hip.y, alive: true },
    ];
    let best = null, bestD = 42;
    for (const hd of handles) {
      if (!hd.alive) continue;
      const d = Math.hypot(pt.x - hd.x, pt.y - hd.y);
      if (d < bestD) { bestD = d; best = hd.id; }
    }
    activeDragHandle = best || 'body';
    dragPrev = { x: pt.x, y: pt.y };
    return true;
  }

  function onPointerMove(pt, layout) {
    if (!activeDragHandle || phase !== 'pose' || !layout || !layout.box) return;
    const box = layout.box;
    const n = screenToNorm(pt.x, pt.y, box);

    if (activeDragHandle === 'body') {
      const prevN = screenToNorm(dragPrev.x, dragPrev.y, box);
      const dx = n.nx - prevN.nx;
      const dy = n.ny - prevN.ny;
      targetPose.hipX = clamp(targetPose.hipX + dx, -0.82, 0.82);
      targetPose.hipY = clamp(targetPose.hipY + dy, 0.16, 0.95);
      // Carry hands & feet smoothly along with whole-body shift!
      targetPose.hl = [clamp(targetPose.hl[0] + dx, -0.96, 0.96), clamp(targetPose.hl[1] + dy, 0.06, 0.98)];
      targetPose.hr = [clamp(targetPose.hr[0] + dx, -0.96, 0.96), clamp(targetPose.hr[1] + dy, 0.06, 0.98)];
      targetPose.fl = [clamp(targetPose.fl[0] + dx, -0.96, 0.96), clamp(targetPose.fl[1] + dy, 0.06, 0.98)];
      targetPose.fr = [clamp(targetPose.fr[0] + dx, -0.96, 0.96), clamp(targetPose.fr[1] + dy, 0.06, 0.98)];
      dragPrev = { x: pt.x, y: pt.y };
    } else if (activeDragHandle === 'head') {
      const hip = normToScreen(targetPose.hipX, targetPose.hipY, box, 1.0);
      const ang = Math.atan2(pt.x - hip.x, -(pt.y - hip.y));
      targetPose.tilt = clamp(ang, -1.52, 1.52);
    } else {
      targetPose[activeDragHandle] = [n.nx, n.ny];
    }
  }

  function onPointerUp() {
    activeDragHandle = null;
    dragPrev = null;
  }

  function update(dt, layout) {
    const step = Math.min(dt, 0.05);
    t += step;
    juice.update(step);

    if (hitStop > 0) { hitStop -= step; return; }
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - step * 3.2);
    if (alertFlash > 0) alertFlash = Math.max(0, alertFlash - step * 2.5);

    // Silky snappy interpolation toward target pose
    const k = Math.min(1, step * 18.0);
    pose.hipX = lerp(pose.hipX, targetPose.hipX, k);
    pose.hipY = lerp(pose.hipY, targetPose.hipY, k);
    pose.tilt = lerp(pose.tilt, targetPose.tilt, k);
    pose.hl[0] = lerp(pose.hl[0], targetPose.hl[0], k); pose.hl[1] = lerp(pose.hl[1], targetPose.hl[1], k);
    pose.hr[0] = lerp(pose.hr[0], targetPose.hr[0], k); pose.hr[1] = lerp(pose.hr[1], targetPose.hr[1], k);
    pose.fl[0] = lerp(pose.fl[0], targetPose.fl[0], k); pose.fl[1] = lerp(pose.fl[1], targetPose.fl[1], k);
    pose.fr[0] = lerp(pose.fr[0], targetPose.fr[0], k); pose.fr[1] = lerp(pose.fr[1], targetPose.fr[1], k);

    // Feed auto-demo: gracefully cycles iconic poses matching each incoming laser!
    if (isFeed && phase === 'pose') {
      const autoMap = ['prone', 'wall', 'tuck', 'split', 'split', 'tuck', 'prone', 'tuck'];
      if (phaseT > 0.32 && phaseT < 0.45) applyQuickPose(autoMap[waveIdx % autoMap.length]);
    }

    if (phase === 'pose') {
      phaseT += step;
      waveTimer -= step;
      // Red laser wall visibly glides from far vault door (z=0.04) down to warning edge (z=0.68)!
      const frac = clamp(1 - waveTimer / Math.max(0.1, waveDur), 0, 1);
      waveZ = 0.04 + frac * 0.64;
      if (waveTimer <= 0) {
        phase = 'sweep';
        phaseT = 0;
        if (!isFeed) audio.play('laser_sweep', 0.84, 1.0);
      }
    } else if (phase === 'sweep') {
      phaseT += step;
      // High-speed dramatic Resident Evil laser sweep right past Spy (z=0.68 -> 1.00 -> 1.20)!
      waveZ += step * 1.48;
      if (!sweepChecked && waveZ >= 1.0) {
        sweepChecked = true;
        if (!isFeed) resolveLaserSweep(layout);
        if (phase === 'dead') return;
      }
      if (waveZ >= 1.24) {
        const next = waveIdx + 1;
        if (isFeed) {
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
          startWave(next);
        }
      }
    } else {
      phaseT += step;
    }

    // Update tumbling detached cyber-limbs, sparks, and callouts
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

  function drawTacticalSpy(ctx, skel, ev) {
    const sc = skel.scale;
    const isAllSafe = !ev.anyHit;
    const accentSafe = isAllSafe ? '#10B981' : '#38BDF8';

    // Sculpted tapered anatomical tactical armor limb segment!
    const drawTaperedLimb = (x0, y0, x1, y1, r0, r1, isHit) => {
      const dx = x1 - x0, dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      if (len < 1) return;
      const nx = -dy / len, ny = dx / len;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0 + nx * r0, y0 + ny * r0);
      ctx.lineTo(x1 + nx * r1, y1 + ny * r1);
      ctx.arc(x1, y1, r1, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false);
      ctx.lineTo(x0 - nx * r0, y0 - ny * r0);
      ctx.arc(x0, y0, r0, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false);
      ctx.closePath();

      const grad = ctx.createLinearGradient(x0 + nx * r0, y0 + ny * r0, x0 - nx * r0, y0 - ny * r0);
      if (isHit) {
        grad.addColorStop(0, '#991B1B'); grad.addColorStop(0.5, '#DC2626'); grad.addColorStop(1, '#450A0A');
      } else {
        grad.addColorStop(0, '#334155'); grad.addColorStop(0.35, '#1E293B'); grad.addColorStop(1, '#090D16');
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = isHit ? '#FF4D4D' : (isAllSafe ? 'rgba(52, 211, 153, 0.85)' : 'rgba(56, 189, 248, 0.62)');
      ctx.lineWidth = isHit ? 2.0 : 1.3;
      ctx.stroke();

      // Sleek centered glowing exo-seam along limb
      ctx.strokeStyle = isHit ? '#FCA5A5' : accentSafe;
      ctx.globalAlpha = isHit ? 0.95 : 0.72;
      ctx.lineWidth = Math.max(1.5, r1 * 0.34);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lerp(x0, x1, 0.14), lerp(y0, y1, 0.14));
      ctx.lineTo(lerp(x0, x1, 0.86), lerp(y0, y1, 0.86));
      ctx.stroke();
      ctx.restore();
    };

    const drawArmorJoint = (x, y, r, isHit) => {
      ctx.save();
      ctx.fillStyle = isHit ? '#EF4444' : '#1E293B';
      ctx.strokeStyle = isHit ? '#FECACA' : '#64748B';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = isHit ? '#FFFFFF' : accentSafe;
      ctx.beginPath(); ctx.arc(x, y, r * 0.36, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    };

    // Soft ambient shadow cast onto glossy corridor floor
    const shadowY = Math.max(skel.hip.y + 8, skel.legL.ey, skel.legR.ey);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.beginPath(); ctx.ellipse(skel.hip.x, shadowY + 2, 36 * sc, 7 * sc, 0, 0, Math.PI * 2); ctx.fill();

    // 1. Sculpted Armored Legs + Tactical Boots
    if (limbsAlive.legL) {
      drawTaperedLimb(skel.hipL.x, skel.hipL.y, skel.legL.jx, skel.legL.jy, 8.2 * sc, 6.2 * sc, ev.hits.legL);
      drawTaperedLimb(skel.legL.jx, skel.legL.jy, skel.legL.ex, skel.legL.ey, 6.0 * sc, 4.6 * sc, ev.hits.legL);
      drawArmorJoint(skel.legL.jx, skel.legL.jy, 5.0 * sc, ev.hits.legL);
      drawArmorJoint(skel.legL.ex, skel.legL.ey, 5.2 * sc, ev.hits.legL);
    }
    if (limbsAlive.legR) {
      drawTaperedLimb(skel.hipR.x, skel.hipR.y, skel.legR.jx, skel.legR.jy, 8.2 * sc, 6.2 * sc, ev.hits.legR);
      drawTaperedLimb(skel.legR.jx, skel.legR.jy, skel.legR.ex, skel.legR.ey, 6.0 * sc, 4.6 * sc, ev.hits.legR);
      drawArmorJoint(skel.legR.jx, skel.legR.jy, 5.0 * sc, ev.hits.legR);
      drawArmorJoint(skel.legR.ex, skel.legR.ey, 5.2 * sc, ev.hits.legR);
    }

    // 2. Athletic V-Tapered Stealth Chest Vest + Waist Belt + Shoulder Pauldrons!
    ctx.save();
    const dxT = skel.sh.x - skel.hip.x, dyT = skel.sh.y - skel.hip.y;
    const tLen = Math.max(1, Math.hypot(dxT, dyT));
    const px = -dyT / tLen, py = dxT / tLen;
    const shHalf = 17.5 * sc, waistHalf = 10.5 * sc;
    ctx.beginPath();
    ctx.moveTo(skel.sh.x - px * shHalf, skel.sh.y - py * shHalf);
    ctx.lineTo(skel.sh.x + px * shHalf, skel.sh.y + py * shHalf);
    ctx.lineTo(skel.hip.x + px * waistHalf, skel.hip.y + py * waistHalf);
    ctx.arc(skel.hip.x, skel.hip.y, waistHalf, Math.atan2(py, px), Math.atan2(-py, -px), false);
    ctx.closePath();
    const vestGrad = ctx.createLinearGradient(skel.sh.x - px * shHalf, skel.sh.y, skel.sh.x + px * shHalf, skel.sh.y);
    if (ev.hits.core) {
      vestGrad.addColorStop(0, '#991B1B'); vestGrad.addColorStop(0.5, '#DC2626'); vestGrad.addColorStop(1, '#450A0A');
    } else {
      vestGrad.addColorStop(0, '#334155'); vestGrad.addColorStop(0.42, '#0F172A'); vestGrad.addColorStop(1, '#020617');
    }
    ctx.fillStyle = vestGrad; ctx.fill();
    ctx.strokeStyle = ev.hits.core ? '#FF4D4D' : accentSafe;
    ctx.lineWidth = ev.hits.core ? 2.2 : 1.6; ctx.stroke();

    // Glowing Tactical Reactor Core / V-Harness on chest
    const midX = lerp(skel.hip.x, skel.sh.x, 0.54), midY = lerp(skel.hip.y, skel.sh.y, 0.54);
    ctx.strokeStyle = ev.hits.core ? '#FCA5A5' : accentSafe;
    ctx.lineWidth = 2.4 * sc; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(skel.shL.x, skel.shL.y); ctx.lineTo(midX, midY); ctx.lineTo(skel.shR.x, skel.shR.y);
    ctx.stroke();
    ctx.fillStyle = ev.hits.core ? '#FFFFFF' : (isAllSafe ? '#6EE7B7' : '#7DD3FC');
    ctx.beginPath(); ctx.arc(midX, midY, 3.6 * sc, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 3. Sculpted Armored Arms + Tactical Gloves
    if (limbsAlive.armL) {
      drawTaperedLimb(skel.shL.x, skel.shL.y, skel.armL.jx, skel.armL.jy, 6.4 * sc, 5.0 * sc, ev.hits.armL);
      drawTaperedLimb(skel.armL.jx, skel.armL.jy, skel.armL.ex, skel.armL.ey, 4.8 * sc, 3.8 * sc, ev.hits.armL);
      drawArmorJoint(skel.shL.x, skel.shL.y, 6.0 * sc, ev.hits.armL);
      drawArmorJoint(skel.armL.jx, skel.armL.jy, 4.2 * sc, ev.hits.armL);
    }
    if (limbsAlive.armR) {
      drawTaperedLimb(skel.shR.x, skel.shR.y, skel.armR.jx, skel.armR.jy, 6.4 * sc, 5.0 * sc, ev.hits.armR);
      drawTaperedLimb(skel.armR.jx, skel.armR.jy, skel.armR.ex, skel.armR.ey, 4.8 * sc, 3.8 * sc, ev.hits.armR);
      drawArmorJoint(skel.shR.x, skel.shR.y, 6.0 * sc, ev.hits.armR);
      drawArmorJoint(skel.armR.jx, skel.armR.jy, 4.2 * sc, ev.hits.armR);
    }

    // 4. Sleek Cyber-Ops Tactical Helmet + Glowing Spec-Ops Visor!
    ctx.save();
    ctx.translate(skel.head.x, skel.head.y);
    ctx.rotate(pose.tilt);
    const hr = skel.headR;
    const hGrad = ctx.createRadialGradient(-hr * 0.25, -hr * 0.3, hr * 0.1, 0, 0, hr);
    if (ev.hits.core) {
      hGrad.addColorStop(0, '#EF4444'); hGrad.addColorStop(1, '#450A0A');
    } else {
      hGrad.addColorStop(0, '#475569'); hGrad.addColorStop(0.55, '#0F172A'); hGrad.addColorStop(1, '#020617');
    }
    ctx.fillStyle = hGrad;
    ctx.strokeStyle = ev.hits.core ? '#FF4D4D' : accentSafe;
    ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.ellipse(0, 0, hr * 0.94, hr * 1.04, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Glowing dual-slit Spec-Ops Goggle Visor!
    ctx.fillStyle = ev.hits.core ? '#FECACA' : (isAllSafe ? '#34D399' : '#38BDF8');
    ctx.shadowColor = ev.hits.core ? '#EF4444' : accentSafe;
    ctx.shadowBlur = 8;
    roundRectPath(ctx, -hr * 0.64, -hr * 0.22, hr * 1.28, hr * 0.32, 4);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-hr * 0.44, -hr * 0.13, hr * 0.32, hr * 0.11);
    ctx.fillRect(hr * 0.12, -hr * 0.13, hr * 0.32, hr * 0.11);
    ctx.restore();

    // 5. Sleek Understated Drag Handles during Pose Phase (Zero clutter — pops bright when grabbed!)
    if (phase === 'pose' && !isFeed) {
      const rings = [
        { id: 'head', x: skel.head.x, y: skel.head.y, ok: true },
        { id: 'body', x: skel.hip.x, y: skel.hip.y, ok: true },
        { id: 'hl', x: skel.armL.ex, y: skel.armL.ey, ok: limbsAlive.armL },
        { id: 'hr', x: skel.armR.ex, y: skel.armR.ey, ok: limbsAlive.armR },
        { id: 'fl', x: skel.legL.ex, y: skel.legL.ey, ok: limbsAlive.legL },
        { id: 'fr', x: skel.legR.ex, y: skel.legR.ey, ok: limbsAlive.legR },
      ];
      const pulse = 1 + Math.sin(t * 6.0) * 0.10;
      for (const rg of rings) {
        if (!rg.ok) continue;
        const active = activeDragHandle === rg.id;
        ctx.save();
        ctx.strokeStyle = active ? '#FEF08A' : (isAllSafe ? 'rgba(52, 211, 153, 0.55)' : 'rgba(56, 189, 248, 0.62)');
        ctx.fillStyle = active ? 'rgba(254, 240, 138, 0.28)' : 'rgba(56, 189, 248, 0.08)';
        ctx.lineWidth = active ? 2.4 : 1.3;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, (active ? 14 : 8.5) * pulse, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }

    // Crisp Compact Crimson Danger Crosshairs on exact laser-limb intersections (no messy giant red rings!)
    if (phase === 'pose' && ev.hitPts.length > 0) {
      const p = 0.72 + Math.sin(t * 20) * 0.28;
      for (const hp of ev.hitPts) {
        ctx.save();
        ctx.translate(hp.x, hp.y);
        ctx.strokeStyle = `rgba(255, 59, 48, ${p.toFixed(3)})`;
        ctx.lineWidth = 2.2;
        const r = 7;
        ctx.beginPath();
        ctx.moveTo(-r, -r); ctx.lineTo(r, r);
        ctx.moveTo(r, -r); ctx.lineTo(-r, r);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function drawLaserWall(ctx, box, z, isPreview = false) {
    ctx.save();
    for (const seg of activeWave.lines) {
      const p0 = normToScreen(seg[0][0], seg[0][1], box, z);
      const p1 = normToScreen(seg[1][0], seg[1][1], box, z);

      if (isPreview) {
        // 1. Subtle 3D Perspective Wall Emitter Rails connecting approaching laser `(waveZ)` forward to Spy's slice plane `(z=1.0)`!
        const f0 = normToScreen(seg[0][0], seg[0][1], box, waveZ);
        const f1 = normToScreen(seg[1][0], seg[1][1], box, waveZ);
        ctx.save();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.28)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(f0.x, f0.y); ctx.lineTo(p0.x, p0.y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(f1.x, f1.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();

        // 2. Unmistakable Crimson Danger Slice Ribbon + Crisp Dashed Laser Arrival Line right on the Spy's z=1.0 plane!
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.16)';
        ctx.lineWidth = 11;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();

        ctx.strokeStyle = 'rgba(220, 38, 38, 0.82)';
        ctx.lineWidth = 2.4;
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
        // Outer volumetric crimson bloom
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.42)';
        ctx.shadowColor = '#EF4444';
        ctx.shadowBlur = 22 * intensity;
        ctx.lineWidth = 14 * intensity;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();

        // Rich neon scarlet laser body
        ctx.strokeStyle = '#FF2D20';
        ctx.lineWidth = 5.2 * intensity;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();

        // Blinding pure-white hot laser filament core!
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.0 * intensity;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();

        // Glowing red emitter contact orbs on left/right chrome rails!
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

    // 2. APPROACHING 3D LASER WALL BEHIND SPY (when waveZ < 1.0) + TARGET PROJECTION ON SPY PLANE!
    if (phase === 'pose' || (phase === 'sweep' && waveZ < 1.0)) {
      drawLaserWall(ctx, box, waveZ, false);
      if (phase === 'pose') drawLaserWall(ctx, box, 1.0, true);
    }

    // 3. TUMBLING DETACHED CYBER-LIMBS ON GLOSSY CORRIDOR FLOOR!
    for (const d of detachedLimbs) {
      ctx.save();
      ctx.globalAlpha = clamp(d.life, 0, 1);
      ctx.translate(d.x, d.y);
      ctx.rotate(d.ang);
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-d.len * 0.5, 0); ctx.lineTo(d.len * 0.5, 0); ctx.stroke();
      ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    }

    // 4. SLEEK ARTICULATED IK TACTICAL SPY
    if (phase !== 'dead') {
      drawTacticalSpy(ctx, skel, ev);
    }

    // 5. FOREGROUND LASER SWEEP PASSING IN FRONT OF SPY (`waveZ >= 1.0`)!
    if (phase === 'sweep' && waveZ >= 1.0 && waveZ <= 1.24) {
      drawLaserWall(ctx, box, waveZ, false);
    }

    // Cyber-sparks & floating millimeter / sever callouts
    for (const s of sparks) {
      ctx.fillStyle = s.color;
      ctx.globalAlpha = clamp(s.life * 2, 0, 1);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const c of callouts) {
      ctx.save();
      ctx.globalAlpha = clamp(c.life / c.maxLife * 1.4, 0, 1);
      fillFittedText(ctx, c.text, clamp(c.x, 95, w - 95), c.y, w - 36, 17, {
        weight: 900, color: c.color, strokeColor: 'rgba(15, 23, 42, 0.90)', strokeWidth: 4,
      });
      ctx.restore();
    }

    juice.draw(ctx);
    ctx.restore();

    if (alertFlash > 0) {
      ctx.strokeStyle = `rgba(239, 68, 68, ${(alertFlash * 0.72).toFixed(3)})`;
      ctx.lineWidth = 12;
      ctx.strokeRect(0, 0, w, h);
    }
    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 6. ULTRA-CLEAN TOP HUD CAPSULE (`第 3/8 关 · 完好度 100%` + LIVE SAFE/DANGER PILL!)
    const quickBtns = [];
    let goBtn = null;
    let endlessBtn = null;

    if (!isFeed && (phase === 'pose' || phase === 'sweep')) {
      const capW = Math.min(264, w * 0.74);
      const capH = 28;
      const capX = cx - capW * 0.5;
      const capY = safe.top + 4;
      roundRectPath(ctx, capX, capY, capW, capH, 14);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.80)'; ctx.fill();
      ctx.strokeStyle = ev.anyHit ? 'rgba(239, 68, 68, 0.85)' : 'rgba(16, 185, 129, 0.85)';
      ctx.lineWidth = 1.5; ctx.stroke();

      const waveLbl = endlessMode ? `无尽 #${waveIdx + 1}` : `第 ${waveIdx + 1}/${WAVES.length} 道红线`;
      const intPct = getIntegrityPct();
      fillFittedText(ctx, `${waveLbl} · 完好 ${intPct}%`, cx - 34, capY + 14.5, capW - 92, 12, {
        weight: 900, color: '#FFFFFF',
      });

      // Live Safe / Danger status badge inside top capsule!
      const statusTxt = ev.anyHit ? '⚠️ 压线' : '✅ 安全';
      const statusBg = ev.anyHit ? '#DC2626' : '#059669';
      roundRectPath(ctx, capX + capW - 64, capY + 4, 58, 20, 10);
      ctx.fillStyle = statusBg; ctx.fill();
      fillFittedText(ctx, statusTxt, capX + capW - 35, capY + 14.5, 52, 11, {
        weight: 900, color: '#FFFFFF',
      });

      // Wave name + countdown bar right beneath capsule
      if (phase === 'pose') {
        const timerFrac = clamp(waveTimer / Math.max(0.1, waveDur), 0, 1);
        const bw = 152, bx = cx - bw * 0.5, by = capY + 35;
        roundRectPath(ctx, bx, by, bw, 6, 3);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.38)'; ctx.fill();
        roundRectPath(ctx, bx, by, Math.max(6, bw * timerFrac), 6, 3);
        ctx.fillStyle = timerFrac < 0.3 ? '#EF4444' : '#38BDF8'; ctx.fill();

        fillFittedText(ctx, `${activeWave.name} · ${waveTimer.toFixed(1)}s`, cx, by + 18, w - 40, 13.5, {
          weight: 900, color: '#0F172A', strokeColor: 'rgba(255,255,255,0.92)', strokeWidth: 3.5,
        });
      }

      // 7. BOTTOM ERGONOMIC POSE BAR (4 Instant Quick-Poses + Instant `⚡过线!` Trigger!)
      const barY = safe.bottom - 58;
      const gap = 6;
      const totalBtns = 5;
      const btnW = Math.min(68, (w - 24 - gap * (totalBtns - 1)) / totalBtns);
      const btnH = 48;
      const startX = cx - (btnW * totalBtns + gap * (totalBtns - 1)) * 0.5;

      for (let i = 0; i < QUICK_POSES.length; i++) {
        const qp = QUICK_POSES[i];
        const rx = startX + i * (btnW + gap);
        const r = { id: qp.id, x: rx, y: barY, w: btnW, h: btnH };
        quickBtns.push(r);
        roundRectPath(ctx, r.x, r.y, r.w, r.h, 14);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.82)'; ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)'; ctx.lineWidth = 1.3; ctx.stroke();
        fillFittedText(ctx, qp.icon, r.x + r.w * 0.5, r.y + 17, r.w - 8, 17, { weight: 800, color: '#FFFFFF' });
        fillFittedText(ctx, qp.label, r.x + r.w * 0.5, r.y + 37, r.w - 6, 10.5, { weight: 800, color: '#E2E8F0' });
      }

      // 5th slot: Instant Pass (`⚡ 过线!`) glowing bright emerald when pose is 100% safe!
      const gx = startX + 4 * (btnW + gap);
      goBtn = { x: gx, y: barY, w: btnW, h: btnH };
      roundRectPath(ctx, goBtn.x, goBtn.y, goBtn.w, goBtn.h, 14);
      ctx.fillStyle = ev.anyHit ? 'rgba(51, 65, 85, 0.72)' : '#059669';
      ctx.fill();
      ctx.strokeStyle = ev.anyHit ? 'rgba(148, 163, 184, 0.4)' : '#6EE7B7';
      ctx.lineWidth = ev.anyHit ? 1.2 : 2.0; ctx.stroke();
      fillFittedText(ctx, '⚡', goBtn.x + goBtn.w * 0.5, goBtn.y + 17, goBtn.w - 8, 16, { weight: 900, color: '#FFFFFF' });
      fillFittedText(ctx, '过线!', goBtn.x + goBtn.w * 0.5, goBtn.y + 37, goBtn.w - 6, 11, { weight: 900, color: '#FFFFFF' });

      // Crisp 1-line drag hint directly above pose bar
      fillFittedText(ctx, '拽动人物任意关节摆姿势，或点下方一键特技', cx, barY - 12, w - 24, 11, {
        weight: 800, color: '#1E293B', strokeColor: 'rgba(255,255,255,0.9)', strokeWidth: 3,
      });
    }

    // 8. DEFEAT & VICTORY OVERLAYS!
    const btnCy = opts.btnCy ?? (safe.bottom - 56);
    if (!isFeed && phase === 'dead') {
      const cardW = Math.min(308, w - 36), cardH = 114;
      const cardX = cx - cardW * 0.5, cardY = h * 0.44 - cardH * 0.5;
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 22);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)'; ctx.fill();
      ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 2; ctx.stroke();

      fillFittedText(ctx, '被红线切中核心!', cx, cardY + 38, cardW - 24, 28, { weight: 900, color: '#FCA5A5' });
      fillFittedText(ctx, `止步第 ${waveIdx + 1} 道红线 · 完美过关 ${cleanWaves} 次`, cx, cardY + 76, cardW - 24, 14.5, { weight: 800, color: '#E2E8F0' });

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
      const title = intPct === 100 ? '完美逃出生化廊!' : (intPct >= 70 ? '轻伤绝境逃生!' : '残躯极限逃生!!');
      const cardW = Math.min(316, w - 32), cardH = 126;
      const cardX = cx - cardW * 0.5, cardY = safe.top + 54;
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 22);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)'; ctx.fill();
      ctx.strokeStyle = '#34D399'; ctx.lineWidth = 2.2; ctx.stroke();

      fillFittedText(ctx, title, cx, cardY + 38, cardW - 24, 29, { weight: 900, color: '#FEF08A' });
      fillFittedText(ctx, `身体完好度 ${intPct}% · 完美躲过 ${cleanWaves}/${WAVES.length} 关`, cx, cardY + 74, cardW - 24, 15, { weight: 800, color: '#FFFFFF' });
      const grazeLbl = closestGrazeMm < 900 ? `最极限贴线：仅差 ${closestGrazeMm}mm!` : '硬核铁血特工!';
      fillFittedText(ctx, grazeLbl, cx, cardY + 102, cardW - 24, 13.5, { weight: 800, color: '#6EE7B7' });

      if (phaseT >= 0.85) {
        const bw = 132, bh = 46;
        const r1 = { x: cx - bw - 8, y: btnCy - bh * 0.5, w: bw, h: bh };
        const r2 = { x: cx + 8, y: btnCy - bh * 0.5, w: bw, h: bh };
        endlessBtn = r2;
        roundRectPath(ctx, r1.x, r1.y, r1.w, r1.h, 23);
        ctx.fillStyle = '#10B981'; ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.8; ctx.stroke();
        fillFittedText(ctx, '再闯一次', r1.x + r1.w * 0.5, btnCy + 1, r1.w - 16, 15.5, { weight: 900, color: '#FFFFFF' });

        roundRectPath(ctx, r2.x, r2.y, r2.w, r2.h, 23);
        ctx.fillStyle = '#DC2626'; ctx.fill();
        ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 2; ctx.stroke();
        fillFittedText(ctx, '无尽地狱廊', r2.x + r2.w * 0.5, btnCy + 1, r2.w - 16, 15.5, { weight: 900, color: '#FEF08A' });
      }
    }

    return { w, h, box, quickBtns, goBtn, endlessBtn };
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
    applyQuickPose,
    triggerInstantSweep,
    reset() { startRun(false); },
    getState() {
      return { phase, waveIdx, waveName: activeWave.name, integrity: getIntegrityPct(), cleanWaves, closestGrazeMm, limbsAlive: { ...limbsAlive } };
    },
    // Deterministic verification hook for Playwright mobile testing
    _testWave(idx, presetId, zOverride = null, severArm = false) {
      callouts.length = 0;
      startWave(idx);
      if (presetId) {
        applyQuickPose(presetId);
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
    _testVictory(intMode = 'partial') {
      callouts.length = 0;
      limbsAlive.armL = intMode !== 'partial';
      limbsAlive.armR = true;
      limbsAlive.legL = true;
      limbsAlive.legR = intMode !== 'partial';
      const vicPose = { hipX: 0, hipY: 0.72, tilt: 0, hl: [-0.46, 0.36], hr: [0.46, 0.36], fl: [-0.22, 0.96], fr: [0.22, 0.96] };
      clonePoseTo(vicPose, targetPose);
      clonePoseTo(vicPose, pose);
      cleanWaves = 6; closestGrazeMm = 4; phase = 'victory'; phaseT = 1.2;
    },
  };
}
