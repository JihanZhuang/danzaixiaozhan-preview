import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, EGGY_IDS, EGGY_INFO } from '../../../shared/assets.js';
import {
  createEndlessGoal, createJuice, drawBadge, drawCachedBg, drawCashOutChip,
  drawResultCard, drawSoundButton, drawSprite, drawZeigarnikBar, hitRect, roundRectPath,
} from '../../../shared/canvas-ui.js';

function lerpColor(hexA, hexB, t) {
  const k = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) * (1 - k) + ((b >> 16) & 255) * k);
  const g = Math.round(((a >> 8) & 255) * (1 - k) + ((b >> 8) & 255) * k);
  const bl = Math.round((a & 255) * (1 - k) + (b & 255) * k);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

const SKY_STOPS = [
  { m: 0, top: '#60D5FF', bot: '#E0F7FF' },
  { m: 500, top: '#FB7185', bot: '#FDE68A' },
  { m: 1200, top: '#1E1B4B', bot: '#4338CA' },
  { m: 2200, top: '#0F172A', bot: '#701A75' },
  { m: 3500, top: '#090D1F', bot: '#0F766E' },
];

const PASTEL_PLATS = ['#FFD43B', '#FF85B8', '#4CC9F0', '#8CE99A', '#C084FC'];
const HAZARD_TYPES = [
  { kind: 'survivor', id: 'bomber', name: '小捣蛋', size: 54 },
  { kind: 'hunter', id: 'clown', name: '惊魂小丑', size: 64 },
  { kind: 'hunter', id: 'elephant', name: '疯象', size: 68 },
  { kind: 'hunter', id: 'catgirl', name: '影爪', size: 62 },
];

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  assets.preload([
    ...EGGY_IDS.flatMap((id) => [
      ['eggies', EGGY_INFO[id].poses.std],
      ['eggies', EGGY_INFO[id].poses.pose],
      ['eggies', EGGY_INFO[id].poses.walk],
      ['eggies', EGGY_INFO[id].poses.sit],
    ]),
    ['props', 'prop_fish'],
    ['props', 'prop_headphones'],
    ['survivors', 'bomber'],
    ['hunters', 'clown'],
    ['hunters', 'elephant'],
    ['hunters', 'catgirl'],
  ]);

  const juice = createJuice();
  const endlessGoal = createEndlessGoal(
    progress,
    't2_doodle',
    250,
    ['🌱云端小蛋', '🚀平流层飞蛋', '🌌星河宇航员', '👑九天太空神'],
    'm'
  );
  let w = 390, h = 844;
  let t = 0;

  // Physics constants
  const GRAVITY = 1580;
  const JUMP_VY = -790;
  const SPRING_VY = -1480; // ~2.2x height boost!
  const ROCKET_VY = -1180;
  const CANNON_VY = -1560;
  const CANNON_LOAD_DUR = 0.28;
  const CANNON_BLAST_DUR = 1.4;
  const MAX_JUMP_H = (JUMP_VY * JUMP_VY) / (2 * GRAVITY); // ~197px

  let selectedEggy = progress.selectedEggy || 'yellow';
  let phase = 'ready'; // 'ready' | 'playing' | 'knocked' | 'gameover'
  let camY = 0;
  let camAnchorFrac = 0.44;
  let highestY = 0;
  let bonusMeters = 0;
  let maxAltitude = 0;
  let highestPlatY = 0;
  let lastSafePlatY = 0;
  let nextCannonMeters = 130;
  let comboStreak = 0;
  let comboTimer = 0;

  // Rechargeable Salted-Fish Bottom-Save Shield (`🐟 咸鱼弹簧免死底垫 ×1`, recharges every 500m!)
  let bottomShield = 1;
  let nextShieldRechargeM = 500;
  let fishPadSaveFx = null; // { x, timer }

  // Player state
  const player = {
    x: 195,
    y: 660,
    vx: 0,
    vy: 0,
    facing: 1,
    sx: 1,
    sy: 1,
    flipAng: 0,
    flipping: false,
    rocketTimer: 0,
    inCannon: null,
    cannonLoadTimer: 0,
    cannonTickPlayed: false,
    cannonBlastTimer: 0,
    shield: false,
    invulnTimer: 0,
    poseTimer: 0,
    pose: 'std',
  };

  let platforms = [];
  let items = [];
  let cannons = [];
  let rainbowStars = [];
  let hazards = [];
  let brokenBits = [];
  let clouds = [];
  let stars = [];

  // Input state (touch / pointer)
  let pointerActive = false;
  let pointerId = null;
  let pointerX = 0;
  let lastPointerX = 0;
  let pointerDownTime = 0;
  let dragAccum = 0;

  // UI hitboxes
  let soundRect = { x: 0, y: 0, w: 0, h: 0 };
  let cashOutRect = null;
  let chipRects = [];
  let resultBtns = { btnRect: null, extraRect: null };

  function initBgProps() {
    clouds = [];
    for (let i = 0; i < 10; i++) {
      clouds.push({
        x: Math.random() * 420,
        y: Math.random() * 900,
        r: 26 + Math.random() * 34,
        speed: 8 + Math.random() * 14,
      });
    }
    stars = [];
    for (let i = 0; i < 42; i++) {
      stars.push({
        x: Math.random(),
        y: Math.random(),
        r: 1.2 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  function currentMeters() {
    const climb = Math.max(0, Math.floor((h * 0.78 - highestY) / 4.2));
    return climb + bonusMeters;
  }

  function spawnPlatformsUpTo(targetTopY) {
    let consecutiveCracked = 0;

    while (highestPlatY > targetTopY) {
      const m = Math.max(0, Math.floor((h * 0.78 - highestPlatY) / 4.2));
      const diff = Math.min(1, m / 2200);
      const minGap = 54 + diff * 28;
      const maxGap = Math.min(MAX_JUMP_H * 0.68, 92 + diff * 42);
      let gap = minGap + Math.random() * (maxGap - minGap);
      let nextY = highestPlatY - gap;

      // Guarantee strict reachability from last solid/moving/spring platform!
      if (lastSafePlatY - nextY > MAX_JUMP_H * 0.72) {
        nextY = lastSafePlatY - MAX_JUMP_H * 0.65;
      }

      const spawnCannonHere = m >= nextCannonMeters;
      const pw = spawnCannonHere ? Math.max(82, 88 - diff * 10) : Math.max(66, 86 - diff * 16);
      const px = 14 + Math.random() * Math.max(40, w - pw - 28);

      // Pick platform type (force sturdy solid platform when mounting a Party Cannon!)
      let type = 'solid';
      if (!spawnCannonHere) {
        const roll = Math.random();
        const canCrack = consecutiveCracked < 1 && (lastSafePlatY - nextY < MAX_JUMP_H * 0.56);
        if (roll < 0.14) {
          type = 'spring';
        } else if (roll < 0.14 + 0.16 + diff * 0.24) {
          type = 'moving';
        } else if (canCrack && roll < 0.14 + 0.16 + diff * 0.24 + 0.14 + diff * 0.12) {
          type = 'cracked';
        }
      }

      const plat = {
        x: px,
        y: nextY,
        w: pw,
        h: 18,
        type,
        color: spawnCannonHere ? '#C084FC' : PASTEL_PLATS[Math.floor(Math.random() * PASTEL_PLATS.length)],
        vx: type === 'moving' ? (Math.random() < 0.5 ? -1 : 1) * (62 + diff * 85) : 0,
        springBounce: 0,
        broken: false,
      };
      platforms.push(plat);

      if (type === 'cracked') {
        consecutiveCracked++;
      } else {
        consecutiveCracked = 0;
        lastSafePlatY = nextY;
      }

      // Periodically spawn Eggy Party Obstacle-Course Launch Cannons (~120m+, every ~220-280m)
      if (spawnCannonHere) {
        nextCannonMeters = m + 220 + Math.floor(Math.random() * 61);
        cannons.push({
          x: px + pw * 0.5,
          y: nextY - 30,
          used: false,
          loading: false,
          recoil: 0,
          phase: Math.random() * Math.PI * 2,
          aimAng: 0,
        });
      } else if ((type === 'solid' || type === 'moving') && m > 40) {
        // Spawn power-ups above solid/moving platforms
        const pRoll = Math.random();
        if (pRoll < 0.048) {
          items.push({ kind: 'fish', x: px + pw * 0.5, y: nextY - 30, taken: false, bob: Math.random() * 6 });
        } else if (pRoll < 0.088 && !player.shield) {
          items.push({ kind: 'headphones', x: px + pw * 0.5, y: nextY - 30, taken: false, bob: Math.random() * 6 });
        }
      }

      // Spawn floating Q-version Eggy hazards above 220m (keep clear of cannon platforms)
      if (!spawnCannonHere && m > 220 && Math.random() < 0.065 + diff * 0.055) {
        const hSpec = HAZARD_TYPES[Math.floor(Math.random() * HAZARD_TYPES.length)];
        hazards.push({
          ...hSpec,
          x: 44 + Math.random() * Math.max(60, w - 88),
          y: nextY - 48,
          vx: (Math.random() < 0.5 ? -1 : 1) * (48 + diff * 65),
          alive: true,
          vy: 0,
          rot: 0,
        });
      }

      highestPlatY = nextY;
    }
  }

  function resetGame() {
    phase = 'ready';
    camY = 0;
    camAnchorFrac = 0.44;
    bonusMeters = 0;
    maxAltitude = 0;
    comboStreak = 0;
    comboTimer = 0;
    bottomShield = 1;
    nextShieldRechargeM = 500;
    fishPadSaveFx = null;
    cashOutRect = null;
    endlessGoal.reset();
    nextCannonMeters = 120 + Math.floor(Math.random() * 26);
    platforms = [];
    items = [];
    cannons = [];
    rainbowStars = [];
    hazards = [];
    brokenBits = [];
    juice.clear();

    const floorY = h * 0.78;
    // Wide friendly launchpad floor!
    platforms.push({
      x: 16, y: floorY, w: w - 32, h: 24, type: 'launch',
      color: '#FFD43B', vx: 0, springBounce: 0, broken: false,
    });

    // Deterministically place starter platforms 1 & 2 offset left/right so no platform
    // ever spawns behind Eggy's face/antenna on the ready frame, and Jump #1 -> #2 is ultra-rewarding!
    const pw1 = 88;
    const px1 = Math.min(w - pw1 - 16, Math.round(w * 0.5 + 34));
    const py1 = floorY - 126;
    platforms.push({
      x: px1, y: py1, w: pw1, h: 18, type: 'solid',
      color: '#4CC9F0', vx: 0, springBounce: 0, broken: false,
    });

    const pw2 = 86;
    const px2 = Math.max(16, Math.round(w * 0.5 - 34 - pw2));
    const py2 = floorY - 210;
    platforms.push({
      x: px2, y: py2, w: pw2, h: 18, type: 'spring',
      color: '#FF85B8', vx: 0, springBounce: 0, broken: false,
    });

    highestPlatY = py2;
    lastSafePlatY = py2;
    highestY = floorY - 38;

    player.x = w * 0.5;
    player.y = floorY - 38;
    player.vx = 0;
    player.vy = JUMP_VY * 0.65;
    player.facing = 1;
    player.sx = 1;
    player.sy = 1;
    player.flipAng = 0;
    player.flipping = false;
    player.rocketTimer = 0;
    player.inCannon = null;
    player.cannonLoadTimer = 0;
    player.cannonTickPlayed = false;
    player.cannonBlastTimer = 0;
    player.shield = false;
    player.invulnTimer = 0;
    player.poseTimer = 0;
    player.pose = 'std';

    spawnPlatformsUpTo(-h * 1.4);
  }

  function startRun() {
    if (phase !== 'ready') return;
    phase = 'playing';
    player.vy = JUMP_VY;
    player.sx = 0.8;
    player.sy = 1.28;
    audio.play('jump', 0.75);
  }

  function computeChips() {
    const safe = bridge.getSafeRect();
    const cy = Math.min(h - 38, safe.bottom - 22);
    const step = Math.min(54, (w - 36) / EGGY_IDS.length);
    const sx = w / 2 - ((EGGY_IDS.length - 1) * step) / 2;
    chipRects = EGGY_IDS.map((id, i) => ({
      id,
      cx: sx + i * step,
      cy,
      r: 21,
      rect: { x: sx + i * step - 24, y: cy - 24, w: 48, h: 48 },
    }));
  }

  function getRankTitle(m) {
    if (m >= 2500) return { badge: '🌌 宇宙冲天蛋神', sub: '冲出蛋仔岛大气层 · 无人能挡!' };
    if (m >= 1500) return { badge: '🚀 咸鱼火箭王', sub: '弹簧连踩接火箭 · 一飞冲天!' };
    if (m >= 800) return { badge: '☁️ 云端蹦迪达人', sub: '节奏稳准 · 云朵都被踩出火星!' };
    if (m >= 350) return { badge: '🎈 盲盒跃迁手', sub: '抢咸鱼钻大炮 · 直冲星空!' };
    return { badge: '🥚 萌新蹦蹦蛋', sub: '左右滑屏踩弹簧 · 还能飞更高!' };
  }

  initBgProps();

  return {
    playable() { return true; },
    layout(width, height) {
      const first = platforms.length === 0;
      const prevW = w || width;
      w = width;
      h = height;
      computeChips();
      if (first || (phase === 'ready' && maxAltitude === 0)) {
        resetGame();
      } else {
        const xRatio = w / Math.max(1, prevW);
        player.x = Math.max(-20, Math.min(w + 20, player.x * xRatio));
        for (const p of platforms) {
          if (p.type === 'launch') {
            p.x = 16;
            p.w = w - 32;
          } else {
            p.x = Math.max(10, Math.min(Math.max(10, w - p.w - 10), p.x * xRatio));
          }
        }
        for (const it of items) it.x = Math.max(24, Math.min(w - 24, it.x * xRatio));
        for (const cn of cannons) cn.x = Math.max(36, Math.min(w - 36, cn.x * xRatio));
        for (const hz of hazards) hz.x = Math.max(34, Math.min(w - 34, hz.x * xRatio));
      }
    },
    restart() {
      audio.play('click', 0.6);
      resetGame();
    },
    cancel() {
      pointerActive = false;
      pointerId = null;
    },
    pointer(type, pt) {
      if (type === 'pointerdown') {
        audio.unlock();
        if (hitRect(pt, soundRect)) {
          audio.toggleMute();
          audio.play('click', 0.5);
          return;
        }
        if (phase === 'gameover') {
          if (hitRect(pt, resultBtns.btnRect)) {
            audio.play('click', 0.7);
            resetGame();
          }
          return;
        }
        if (phase === 'playing' && cashOutRect && hitRect(pt, cashOutRect)) {
          phase = 'gameover';
          pointerActive = false;
          pointerId = null;
          progress.score = Math.max(progress.score || 0, maxAltitude);
          audio.play('win', 0.85);
          audio.play('firework', 0.80);
          return;
        }
        // Check 6 Eggy selector chips while near launchpad (< 80m)
        if (maxAltitude < 80) {
          for (const c of chipRects) {
            if (hitRect(pt, c.rect)) {
              selectedEggy = c.id;
              progress.selectedEggy = c.id;
              audio.play('pop', 0.75, 1.05);
              juice.ring(c.cx, c.cy, 36, EGGY_INFO[c.id].color);
              player.sx = 1.24;
              player.sy = 0.8;
              return;
            }
          }
        }
        if (phase === 'ready') startRun();
        pointerActive = true;
        pointerId = pt.id;
        pointerX = pt.x;
        lastPointerX = pt.x;
        pointerDownTime = t;
        dragAccum = 0;
      } else if (type === 'pointermove' && pointerActive && pt.id === pointerId) {
        const dx = pt.x - lastPointerX;
        lastPointerX = pt.x;
        pointerX = pt.x;
        dragAccum += Math.abs(dx);
        if (phase === 'playing' && !player.inCannon) {
          // Crisp zero-lag 1:1 relative horizontal thumb delta (no conflict with absolute pointerX!)
          player.x += dx * 1.24;
          player.vx = Math.max(-680, Math.min(680, player.vx * 0.28 + dx * 24));
          if (Math.abs(dx) > 0.6) player.facing = dx > 0 ? 1 : -1;
          if (player.x < -22) player.x += w + 44;
          else if (player.x > w + 22) player.x -= w + 44;
        }
      } else if ((type === 'pointerup' || type === 'pointercancel') && pt.id === pointerId) {
        if (type === 'pointerup' && phase === 'playing' && !player.inCannon && dragAccum < 6 && (t - pointerDownTime) < 0.24) {
          // Gentle tap-left / tap-right nudge ONLY when user taps stationary without dragging
          const diffX = pointerX - player.x;
          if (Math.abs(diffX) > 18) {
            const dir = diffX > 0 ? 1 : -1;
            player.vx = dir * 235;
            player.facing = dir;
          }
        }
        pointerActive = false;
        pointerId = null;
      }
    },
    update(dt) {
      t += dt;
      juice.update(dt);
      const simDt = juice.consumeDt(dt);

      if (fishPadSaveFx) {
        fishPadSaveFx.timer -= dt;
        if (fishPadSaveFx.timer <= 0) fishPadSaveFx = null;
      }

      if (comboTimer > 0) {
        comboTimer -= simDt;
        if (comboTimer <= 0) comboStreak = 0;
      }

      // Recover squash & stretch smoothly
      player.sx += (1 - player.sx) * Math.min(1, simDt * 11);
      player.sy += (1 - player.sy) * Math.min(1, simDt * 11);
      if (player.invulnTimer > 0) player.invulnTimer -= simDt;
      if (player.poseTimer > 0) {
        player.poseTimer -= simDt;
        if (player.poseTimer <= 0) player.pose = 'std';
      }

      // Ambient clouds
      for (const c of clouds) {
        c.x += c.speed * simDt;
        if (c.x > w + 70) c.x = -70;
      }

      // Falling cracked biscuit debris
      for (let i = brokenBits.length - 1; i >= 0; i--) {
        const b = brokenBits[i];
        b.vy += 1200 * simDt;
        b.x += b.vx * simDt;
        b.y += b.vy * simDt;
        b.rot += b.vr * simDt;
        b.life -= simDt;
        if (b.life <= 0) brokenBits.splice(i, 1);
      }

      // Update rainbow star trail particles
      for (let i = rainbowStars.length - 1; i >= 0; i--) {
        const rs = rainbowStars[i];
        rs.life -= simDt;
        rs.x += rs.vx * simDt;
        rs.y += rs.vy * simDt;
        rs.rot += rs.vr * simDt;
        if (rs.life <= 0) rainbowStars.splice(i, 1);
      }

      // Animate Party Launch Cannons (idle inviting tilt / aim-up charge / blast recoil)
      for (const cn of cannons) {
        if (cn.loading) {
          cn.aimAng += (0 - cn.aimAng) * Math.min(1, simDt * 24);
        } else if (!cn.used) {
          cn.aimAng = Math.sin(t * 3.4 + cn.phase) * 0.34;
        }
        if (cn.recoil > 0) cn.recoil = Math.max(0, cn.recoil - simDt * 3.6);
      }

      if (phase === 'gameover') return;

      // Idle cheerful hop on launchpad before player touches/moves
      if (phase === 'ready') {
        player.vy += GRAVITY * simDt;
        player.y += player.vy * simDt;
        const floorY = h * 0.78;
        if (player.y >= floorY - 34 && player.vy > 0) {
          player.y = floorY - 34;
          player.vy = -520;
          player.sx = 1.22;
          player.sy = 0.78;
        }
        return;
      }

      // Horizontal steering (1:1 relative thumb delta when dragging, gentle nudge on stationary hold)
      if (phase === 'playing' && !player.inCannon) {
        if (pointerActive) {
          if (dragAccum >= 6) {
            // Position already moved 1:1 in pointermove; decay residual velocity smoothly without fighting finger!
            player.vx *= Math.exp(-simDt * 15);
            player.x += player.vx * simDt * 0.16;
          } else if (t - pointerDownTime > 0.06) {
            // Stationary hold without dragging: gentle nudge toward held side
            const diffX = pointerX - player.x;
            if (Math.abs(diffX) > 18) {
              const dir = diffX > 0 ? 1 : -1;
              const targetVx = dir * Math.min(330, Math.abs(diffX) * 3.4);
              player.vx += (targetVx - player.vx) * Math.min(1, simDt * 14);
              player.x += player.vx * simDt;
              player.facing = dir;
            }
          }
        } else {
          player.vx *= Math.exp(-simDt * 9.5);
          player.x += player.vx * simDt;
        }

        // Seamless screen wrap-around preserving fractional delta!
        if (player.x < -22) player.x += w + 44;
        else if (player.x > w + 22) player.x -= w + 44;
      }

      // Check Party Cannon barrel entry & 0.28s charge -> BLAST!
      if (phase === 'playing' && !player.inCannon) {
        for (const cn of cannons) {
          if (cn.used) continue;
          if (Math.hypot(player.x - cn.x, player.y - cn.y) < 48) {
            cn.used = true;
            cn.loading = true;
            player.inCannon = cn;
            player.cannonLoadTimer = CANNON_LOAD_DUR;
            player.cannonTickPlayed = false;
            player.cannonBlastTimer = 0;
            player.rocketTimer = 0;
            player.vx = 0;
            player.vy = 0;
            player.flipping = false;
            player.flipAng = 0;
            audio.play('click', 0.85, 1.08);
            audio.play('pop', 0.72, 0.94);
            juice.punch(5, 0, 1, 0.014);
            juice.slash(cn.x, cn.y - camY, Math.PI * 0.25, 64, '#E9D5FF', 5.5);
            juice.ring(cn.x, cn.y - camY, 68, '#C084FC');
            break;
          }
        }
      }

      let prevFootY = player.y + 30;
      let footY = prevFootY;

      if (player.inCannon && phase === 'playing') {
        const cn = player.inCannon;
        player.cannonLoadTimer -= simDt;
        player.x += (cn.x - player.x) * Math.min(1, simDt * 28);
        player.y += (cn.y - 6 - player.y) * Math.min(1, simDt * 28);
        if (!player.cannonTickPlayed && player.cannonLoadTimer <= CANNON_LOAD_DUR * 0.5) {
          player.cannonTickPlayed = true;
          audio.play('click', 0.88, 1.42);
        }
        if (player.cannonLoadTimer <= 0) {
          // BLAST Eggy skyward!
          cn.loading = false;
          cn.recoil = 1.0;
          player.inCannon = null;
          player.cannonBlastTimer = CANNON_BLAST_DUR;
          player.invulnTimer = CANNON_BLAST_DUR + 0.65;
          player.vy = CANNON_VY;
          player.sx = 0.72;
          player.sy = 1.38;
          player.pose = 'pose';
          player.poseTimer = 1.6;
          player.flipping = true;
          player.flipAng = 0;
          bonusMeters += 150;
          comboStreak++;
          comboTimer = 6.5;
          const comboBounceStep = Math.max(0, comboStreak - 1);
          const px = cn.x;
          const py = cn.y - camY - 12;
          audio.play('slam', 0.92, 1.06);
          audio.play('rocket', 0.95, 1.14);
          audio.playCombo('boing', comboBounceStep, 0.88);
          juice.hitStop(0.038);
          juice.punch(10, 0, 1, 0.022);
          juice.slash(px, py, 0, 82, '#FEF08A', 7);
          juice.flash('#FEF08A', 0.22, 0.08);
          juice.addShake(16);
          juice.ring(px, py, 145, '#FFD43B');
          juice.ring(px, py, 105, '#C084FC');
          juice.burst(px, py - 2, 34, ['#FFD43B', '#C084FC', '#FF7EB6', '#4CC9F0', '#8CE99A', '#FFFFFF'], 430, 8.5);
          juice.floatText(px, (player.y - camY) + 44, '🎪 派对大炮冲天! +150m', '#FFD43B', 24);
        }
      } else {
        // Party Cannon 1.4s Invincible Skyward Blast OR Salted Fish Rocket OR Normal Gravity
        if (player.cannonBlastTimer > 0 && phase === 'playing') {
          player.cannonBlastTimer -= simDt;
          player.vy = CANNON_VY;
          player.sx = 0.78;
          player.sy = 1.30;
          player.pose = 'pose';
          const rainbowCols = ['#FF595E', '#FFD43B', '#8CE99A', '#4CC9F0', '#C084FC', '#FF85B8'];
          if (simDt > 0.002) {
            rainbowStars.push({
              x: player.x + (Math.random() - 0.5) * 26,
              y: player.y + 26,
              vx: (Math.random() - 0.5) * 75,
              vy: 120 + Math.random() * 90,
              r: 7 + Math.random() * 5,
              rot: Math.random() * Math.PI * 2,
              vr: (Math.random() - 0.5) * 12,
              color: rainbowCols[Math.floor(Math.random() * rainbowCols.length)],
              life: 0.46,
              maxLife: 0.46,
            });
            if (Math.random() < 0.75) {
              juice.burst(player.x, player.y - camY + 32, 2, [...rainbowCols, '#FFFFFF'], 165, 6);
            }
          }
          if (player.cannonBlastTimer <= 0) {
            player.vy = JUMP_VY * 0.96;
            player.invulnTimer = Math.max(player.invulnTimer, 0.65);
          }
        } else if (player.rocketTimer > 0 && phase === 'playing') {
          player.rocketTimer -= simDt;
          player.vy = ROCKET_VY;
          player.sx = 0.84;
          player.sy = 1.24;
          player.pose = 'pose';
          // Fiery star exhaust!
          if (simDt > 0.002 && Math.random() < 0.7) {
            juice.burst(player.x, player.y - camY + 34, 2, ['#FFD43B', '#FF595E', '#38BDF8', '#FFFFFF'], 140, 6);
          }
          if (player.rocketTimer <= 0) {
            player.vy = JUMP_VY * 0.92;
            player.invulnTimer = 0.6;
          }
        } else {
          player.vy += GRAVITY * simDt;
        }

        prevFootY = player.y + 30;
        player.y += player.vy * simDt;
        footY = player.y + 30;
      }

      // Flip spin when spring-jumping or cannon-blasting!
      if (player.flipping) {
        player.flipAng += simDt * Math.PI * 4.4 * player.facing;
        if (Math.abs(player.flipAng) >= Math.PI * 2) {
          player.flipAng = 0;
          player.flipping = false;
        }
      }

      // Move platforms & spring animations
      for (const p of platforms) {
        if (p.type === 'moving') {
          p.x += p.vx * simDt;
          if (p.x < 10) { p.x = 10; p.vx = Math.abs(p.vx); }
          if (p.x + p.w > w - 10) { p.x = w - 10 - p.w; p.vx = -Math.abs(p.vx); }
        }
        if (p.springBounce > 0) p.springBounce = Math.max(0, p.springBounce - simDt * 5);
      }

      // Platform landing check (only when falling and alive!)
      if (phase === 'playing' && !player.inCannon && player.vy > 0) {
        for (const p of platforms) {
          if (p.broken) continue;
          const withinX = player.x + 20 > p.x && player.x - 20 < p.x + p.w;
          const crossedTop = prevFootY <= p.y + 12 && footY >= p.y - 2;
          if (withinX && crossedTop) {
            player.y = p.y - 30;
            if (p.type === 'cracked') {
              p.broken = true;
              player.vy = JUMP_VY * 0.72;
              player.sx = 1.24;
              player.sy = 0.76;
              audio.play('crack', 0.85);
              juice.punch(5, 0, 1, 0.012);
              juice.slash(p.x + p.w * 0.5, p.y - camY, 0, 56, '#FDE68A', 5, false);
              // Spawn 2 tumbling biscuit halves
              brokenBits.push(
                { x: p.x + p.w * 0.25, y: p.y, w: p.w * 0.48, h: p.h, vx: -65, vy: -90, rot: 0, vr: -5, life: 0.9 },
                { x: p.w * 0.75 + p.x, y: p.y, w: p.w * 0.48, h: p.h, vx: 65, vy: -90, rot: 0, vr: 5, life: 0.9 }
              );
              juice.burst(p.x + p.w * 0.5, p.y - camY, 10, ['#D97706', '#FDE68A', '#FFFFFF'], 180, 5);
            } else if (p.type === 'spring') {
              p.springBounce = 1;
              player.vy = SPRING_VY;
              player.sx = 0.72;
              player.sy = 1.38;
              player.flipping = true;
              player.flipAng = 0;
              player.pose = 'pose';
              player.poseTimer = 0.7;
              comboStreak++;
              comboTimer = 5.2;
              const comboBounceStep = Math.max(0, comboStreak - 1);
              const px = player.x;
              const py = p.y - camY;
              juice.hitStop(0.038);
              juice.punch(10, 0, 1, 0.022);
              juice.slash(px, py, 0, 82, '#FEF08A', 7);
              audio.playCombo('boing', comboBounceStep, 0.92);
              juice.ring(px, py, 86, '#FFD43B');
              juice.burst(px, py, 18, ['#FFD43B', '#4CC9F0', '#FFFFFF'], 280, 7);
              juice.floatText(px, (player.y - camY) + 44, comboStreak >= 2 ? `⚡超级弹簧 x${comboStreak}!` : '超级弹簧!!', '#FFD43B', 23);
            } else {
              player.vy = JUMP_VY;
              player.sx = 1.28;
              player.sy = 0.72;
              player.pose = 'walk';
              player.poseTimer = 0.22;
              if (comboTimer > 0) comboTimer = Math.max(comboTimer, 3.2);
              audio.play('jump', 0.55, 0.96 + Math.random() * 0.08);
              juice.burst(player.x, p.y - camY, 6, ['#FFFFFF', p.color], 120, 4);
            }
            break;
          }
        }
      }

      // Collect official asset power-ups (Salted Fish Rocket & Headphones Shield)
      if (phase === 'playing' && !player.inCannon) {
        for (const it of items) {
          if (it.taken) continue;
          const dist = Math.hypot(player.x - it.x, player.y - it.y);
          if (dist < 44) {
            it.taken = true;
            if (it.kind === 'fish') {
              player.rocketTimer = 2.2;
              comboStreak++;
              comboTimer = 6.0;
              const comboBounceStep = Math.max(0, comboStreak - 1);
              const px = player.x;
              const py = player.y - camY;
              juice.hitStop(0.038);
              juice.punch(10, 0, 1, 0.022);
              juice.slash(px, py, 0, 82, '#FEF08A', 7);
              juice.flash('#FEF08A', 0.16, 0.07);
              audio.play('rocket', 0.88, 1.05);
              audio.playCombo('boing', comboBounceStep, 0.84);
              juice.ring(px, it.y - camY, 110, '#FFD43B');
              juice.floatText(px, py + 44, '🐟 咸鱼喷射冲天!!', '#FFD43B', 24);
            } else if (it.kind === 'headphones') {
              player.shield = true;
              audio.play('combo', 0.85, 1.1);
              juice.punch(5, 0, -1, 0.014);
              juice.ring(player.x, it.y - camY, 90, '#4CC9F0');
              juice.floatText(player.x, (player.y - camY) + 44, '🎧 电音护盾 GET!', '#4CC9F0', 22);
            }
          }
        }
      }

      // Floating hazards update & collision
      for (const hz of hazards) {
        if (hz.alive) {
          hz.x += hz.vx * simDt;
          if (hz.x < 34) { hz.x = 34; hz.vx = Math.abs(hz.vx); }
          if (hz.x > w - 34) { hz.x = w - 34; hz.vx = -Math.abs(hz.vx); }

          if (phase === 'playing' && !player.inCannon) {
            const dx = Math.abs(player.x - hz.x);
            const dy = player.y - hz.y;
            if (dx < hz.size * 0.52 && Math.abs(dy) < hz.size * 0.54) {
              const boosting = player.rocketTimer > 0 || player.cannonBlastTimer > 0;
              // Cannon / Rocket blasts straight through OR stomping from above!
              if (boosting || (player.vy > 0 && dy < 8)) {
                hz.alive = false;
                hz.vy = 260;
                bonusMeters += 100;
                comboStreak++;
                comboTimer = 5.2;
                const comboBounceStep = Math.max(0, comboStreak - 1);
                const px = hz.x;
                const py = hz.y - camY;
                if (!boosting) {
                  player.vy = SPRING_VY * 0.88;
                  player.flipping = true;
                  player.flipAng = 0;
                  player.sx = 1.32;
                  player.sy = 0.7;
                  juice.hitStop(0.038);
                  juice.punch(10, 0, 1, 0.022);
                  juice.slash(px, py, 0, 82, '#FEF08A', 7);
                  juice.flash('#FEF08A', 0.16, 0.07);
                  audio.playCombo('boing', comboBounceStep, 0.88);
                } else {
                  juice.punch(9, 0, 1, 0.018);
                  juice.slash(px, py, Math.PI * 0.25, 82, '#FEF08A', 7);
                }
                audio.playCombo('combo', comboBounceStep, 0.88);
                juice.burst(px, py, 22, ['#FFD43B', '#FF595E', '#FFFFFF'], 310, 7);
                juice.floatText(px, (player.y - camY) + 44, comboStreak >= 2 ? `⚡踩飞 x${comboStreak}! +100m` : '踩飞! +100m', '#FFD43B', 24);
              } else if (player.shield) {
                // Shield absorbs hit!
                player.shield = false;
                player.invulnTimer = 0.85;
                player.vy = JUMP_VY * 1.15;
                hz.alive = false;
                hz.vy = -220;
                audio.play('combo', 0.85, 0.82);
                juice.hitStop(0.035);
                juice.punch(10, 0, 1, 0.022);
                juice.slash(player.x, player.y - camY, 0, 78, '#4CC9F0', 7);
                juice.flash('#4CC9F0', 0.18, 0.08);
                juice.ring(player.x, player.y - camY, 105, '#4CC9F0');
                juice.floatText(player.x, (player.y - camY) + 44, '🎧 护盾挡下啦!', '#4CC9F0', 23);
              } else if (player.invulnTimer <= 0) {
                // Side hit -> dizzy knockoff!
                phase = 'knocked';
                player.vy = -420;
                player.vx = player.x < hz.x ? -220 : 220;
                audio.play('fail', 0.85);
                juice.hitStop(0.045);
                juice.punch(13, player.x < hz.x ? -1 : 1, 0.5, 0.025);
                juice.flash('#FF595E', 0.22, 0.09);
                juice.burst(player.x, player.y - camY, 20, ['#FF595E', '#FFFFFF', '#FFD43B'], 260, 7);
                juice.floatText(player.x, player.y - camY - 26, '撞晕啦!', '#FF595E', 28);
              }
            }
          }
        } else {
          hz.vy += 1200 * simDt;
          hz.y += hz.vy * simDt;
          hz.rot += simDt * 10;
        }
      }

      // Smooth upward-only camera follow:
      // Lower Eggy's screen anchor to h * 0.58 during high-speed skyward flight so ~60% above Eggy is clear!
      const highSpeedSkyward = player.cannonBlastTimer > 0 || player.rocketTimer > 0 || player.vy < -750;
      const targetAnchor = highSpeedSkyward ? 0.58 : 0.44;
      camAnchorFrac += (targetAnchor - camAnchorFrac) * Math.min(1, simDt * (highSpeedSkyward ? 8.5 : 3.6));

      if (player.y < highestY) highestY = player.y;
      const desiredCam = Math.min(camY, player.y - h * camAnchorFrac);
      camY += (desiredCam - camY) * Math.min(1, simDt * (highSpeedSkyward ? 16 : 12));

      const alt = currentMeters();
      if (alt > maxAltitude) {
        maxAltitude = alt;
        const gRes = endlessGoal.updateScore(maxAltitude);
        if (gRes.leveledUp) {
          audio.play('win', 0.70, 1.15);
          juice.ring(player.x, Math.max(96, player.y - camY), 118, '#FFD43B');
          juice.floatText(w * 0.5, Math.max(108, player.y - camY - 36), `🎖️ 晋升 ${gRes.unlockedTitle}!`, '#FEF08A', 23);
        } else if (gRes.justBrokeBest) {
          audio.play('coin', 0.78, 1.22);
          juice.floatText(w * 0.5, Math.max(108, player.y - camY - 36), '🏆 刷新最高海拔纪录!', '#FFD43B', 22);
        }
        while (maxAltitude >= nextShieldRechargeM) {
          const milestoneM = nextShieldRechargeM;
          nextShieldRechargeM += 500;
          if (bottomShield < 1) {
            bottomShield = 1;
            audio.play('coin', 0.86, 1.16);
            audio.play('giggle', 0.74, 1.08);
            juice.ring(player.x, Math.max(96, player.y - camY), 110, '#FFD43B');
            juice.floatText(w * 0.5, Math.max(112, player.y - camY - 26), `🐟 突破${milestoneM}m! 免死底垫充能×1!`, '#FFD43B', 22);
          } else {
            bonusMeters += 60;
            audio.play('coin', 0.78, 1.22);
            juice.floatText(w * 0.5, Math.max(112, player.y - camY - 26), `🐟 ${milestoneM}m满盾奖 +60m!`, '#FEF08A', 21);
          }
        }
      }

      // Spawn new platforms well ahead of extra lookahead & prune below camera
      spawnPlatformsUpTo(camY - h * 1.15);
      const cullY = camY + h + 120;
      platforms = platforms.filter((p) => p.y < cullY && !p.broken);
      items = items.filter((it) => it.y < cullY && !it.taken);
      cannons = cannons.filter((cn) => cn.y < cullY || player.inCannon === cn);
      hazards = hazards.filter((hz) => hz.y < cullY);

      // Rechargeable Salted-Fish Bottom-Save Shield (`🐟 咸鱼弹簧免死底垫 ×1`) launches Eggy sky-high instead of abrupt death!
      if (!player.inCannon && bottomShield > 0 && player.y - camY > h + 4 && player.vy > 0) {
        bottomShield = 0;
        phase = 'playing';
        player.x = Math.max(36, Math.min(w - 36, player.x));
        player.y = camY + h - 38;
        player.vx *= 0.35;
        player.vy = ROCKET_VY;
        player.rocketTimer = 1.38;
        player.invulnTimer = 1.95;
        player.sx = 0.72;
        player.sy = 1.38;
        player.flipping = true;
        player.flipAng = 0;
        player.pose = 'pose';
        player.poseTimer = 1.5;
        fishPadSaveFx = { x: player.x, timer: 0.95 };

        audio.play('fish_slap', 0.94, 1.04);
        audio.play('boing', 0.95, 1.14);
        audio.play('rocket', 0.90, 1.08);
        juice.hitStop(0.042);
        juice.punch(12, 0, -1, 0.026);
        juice.flash('#FEF08A', 0.24, 0.09);
        juice.ring(player.x, h - 32, 142, '#FFD43B');
        juice.burst(player.x, h - 32, 30, ['#FFD43B', '#FEF08A', '#4CC9F0', '#FF85B8', '#FFFFFF'], 385, 8);
        juice.floatText(w * 0.5, h - 106, '🚀 咸鱼神级救场冲天!', '#FFD43B', 26);
      } else if (!player.inCannon && player.y - camY > h + 70) {
        if (phase !== 'knocked') audio.play('fail', 0.8);
        phase = 'gameover';
        progress.score = Math.max(progress.score || 0, maxAltitude);
      }
    },
    draw(ctx, width, height) {
      const safe = bridge.getSafeRect();
      ctx.save();
      juice.applyShake(ctx, width, height);

      // 1. Dynamic sky background rising from Eggy Island blue -> sunset -> starry space -> cosmic rainbow! (4-step quantized offscreen cache — C2D-06 safe!)
      let stopA = SKY_STOPS[0];
      let stopB = SKY_STOPS[1];
      for (let i = 0; i < SKY_STOPS.length - 1; i++) {
        if (maxAltitude >= SKY_STOPS[i].m) {
          stopA = SKY_STOPS[i];
          stopB = SKY_STOPS[i + 1];
        }
      }
      const blend = Math.max(0, Math.min(1, (maxAltitude - stopA.m) / Math.max(1, stopB.m - stopA.m)));
      const qSteps = [0, 0.33, 0.67, 1.0];
      const qBlend = qSteps[Math.min(3, Math.max(0, Math.round(blend * 3)))];
      drawCachedBg(ctx, width, height, lerpColor(stopA.top, stopB.top, qBlend), lerpColor(stopA.bot, stopB.bot, qBlend));

      // Subtle doodle notebook grid lines (fades gently into stars in outer space)
      const gridAlpha = Math.max(0.03, 0.12 - maxAltitude / 15000);
      ctx.strokeStyle = `rgba(255,255,255,${gridAlpha})`;
      ctx.lineWidth = 1;
      const gridSize = 36;
      const offY = ((-camY * 0.35) % gridSize + gridSize) % gridSize;
      ctx.beginPath();
      for (let gx = 0; gx < width; gx += gridSize) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
      }
      for (let gy = offY; gy < height; gy += gridSize) {
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
      }
      ctx.stroke();

      // Twinkling stars & aurora glow above 850m!
      if (maxAltitude > 750) {
        const starAlpha = Math.min(1, (maxAltitude - 750) / 500);
        for (const s of stars) {
          const tw = 0.45 + 0.55 * Math.sin(t * 3 + s.phase);
          ctx.fillStyle = `rgba(255,255,255,${starAlpha * tw})`;
          ctx.beginPath();
          ctx.arc(s.x * width, ((s.y * height - camY * 0.08) % height + height) % height, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Cosmic rainbow aurora waves above 2000m! (layered translucent ribbons — zero CanvasGradient)
      if (maxAltitude > 1900) {
        const aurAlpha = Math.min(0.20, (maxAltitude - 1900) / 1600);
        const sway = Math.sin(t * 1.4) * 18;
        ctx.fillStyle = `rgba(244,114,182,${aurAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(width * 0.25 + sway, height * 0.22, width * 0.48, height * 0.16, -0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(56,189,248,${aurAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(width * 0.55 - sway, height * 0.34, width * 0.52, height * 0.15, -0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(167,139,250,${aurAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(width * 0.78 + sway * 0.7, height * 0.48, width * 0.46, height * 0.16, -0.24, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft parallax clouds in lower atmosphere
      if (maxAltitude < 1400) {
        const cAlpha = Math.max(0, 0.55 * (1 - maxAltitude / 1400));
        ctx.fillStyle = `rgba(255,255,255,${cAlpha})`;
        for (const c of clouds) {
          const cy = ((c.y - camY * 0.22) % (height + 160) + (height + 160)) % (height + 160) - 80;
          ctx.beginPath();
          ctx.arc(c.x, cy, c.r, 0, Math.PI * 2);
          ctx.arc(c.x + c.r * 0.75, cy + 5, c.r * 0.75, 0, Math.PI * 2);
          ctx.arc(c.x - c.r * 0.7, cy + 7, c.r * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Platforms
      for (const p of platforms) {
        const sy = p.y - camY;
        if (sy < -60 || sy > height + 60) continue;

        if (p.type === 'moving') {
          // Fluffy moving cloud platform!
          ctx.save();
          ctx.fillStyle = 'rgba(15,23,42,0.16)';
          roundRectPath(ctx, p.x, sy + 5, p.w, p.h, 10);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 2.5;
          roundRectPath(ctx, p.x, sy, p.w, p.h, 10);
          ctx.fill();
          ctx.stroke();
          // Cloud puffs on top
          ctx.beginPath();
          ctx.arc(p.x + p.w * 0.26, sy + 3, 11, 0, Math.PI * 2);
          ctx.arc(p.x + p.w * 0.5, sy - 1, 13, 0, Math.PI * 2);
          ctx.arc(p.x + p.w * 0.74, sy + 3, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (p.type === 'cracked') {
          // Golden cracked biscuit platform!
          ctx.save();
          ctx.fillStyle = '#D97706';
          roundRectPath(ctx, p.x, sy + 3, p.w, p.h, 8);
          ctx.fill();
          ctx.fillStyle = '#FBBF24';
          ctx.strokeStyle = '#92400E';
          ctx.lineWidth = 2.5;
          roundRectPath(ctx, p.x, sy, p.w, p.h, 8);
          ctx.fill();
          ctx.stroke();
          // Zigzag crack line in middle
          ctx.strokeStyle = '#78350F';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(p.x + p.w * 0.46, sy + 1);
          ctx.lineTo(p.x + p.w * 0.53, sy + p.h * 0.45);
          ctx.lineTo(p.x + p.w * 0.44, sy + p.h - 1);
          ctx.stroke();
          ctx.restore();
        } else {
          // Pastel Eggy Blind-Box Platform (or Launchpad)
          ctx.save();
          ctx.fillStyle = 'rgba(15,23,42,0.22)';
          roundRectPath(ctx, p.x, sy + 5, p.w, p.h, 9);
          ctx.fill();
          ctx.fillStyle = p.color;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.5;
          roundRectPath(ctx, p.x, sy, p.w, p.h, 9);
          ctx.fill();
          ctx.stroke();
          // Gloss strip
          ctx.fillStyle = 'rgba(255,255,255,0.38)';
          roundRectPath(ctx, p.x + 6, sy + 3, p.w - 12, 5, 3);
          ctx.fill();

          // Coiled spring coil on spring platforms!
          if (p.type === 'spring') {
            const spH = 12 + p.springBounce * 18;
            const cx = p.x + p.w * 0.5;
            ctx.strokeStyle = '#1E293B';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(cx - 10, sy);
            ctx.lineTo(cx + 10, sy - spH * 0.35);
            ctx.lineTo(cx - 10, sy - spH * 0.7);
            ctx.lineTo(cx + 10, sy - spH);
            ctx.stroke();
            ctx.fillStyle = '#FF595E';
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 2;
            roundRectPath(ctx, cx - 15, sy - spH - 7, 30, 9, 4);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // Tumbling cracked biscuit halves
      for (const b of brokenBits) {
        const sy = b.y - camY;
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.life);
        ctx.translate(b.x, sy);
        ctx.rotate(b.rot);
        ctx.fillStyle = '#FBBF24';
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 2;
        roundRectPath(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 5);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 3. Official Asset Power-ups (Salted Fish & Headphones — concentric halos, C2D-06 safe)
      for (const it of items) {
        const sy = it.y - camY + Math.sin(t * 5 + it.bob) * 6;
        if (sy < -60 || sy > height + 60) continue;
        const rPulse = 31 + Math.sin(t * 6) * 3;
        ctx.save();
        ctx.fillStyle = it.kind === 'fish' ? 'rgba(255, 212, 59, 0.20)' : 'rgba(76, 201, 240, 0.20)';
        ctx.beginPath();
        ctx.arc(it.x, sy, rPulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = it.kind === 'fish' ? 'rgba(255, 243, 191, 0.44)' : 'rgba(204, 242, 255, 0.44)';
        ctx.beginPath();
        ctx.arc(it.x, sy, rPulse * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = it.kind === 'fish' ? 'rgba(255, 212, 59, 0.72)' : 'rgba(76, 201, 240, 0.78)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(it.x, sy, 26 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
        ctx.stroke();
        const img = it.kind === 'fish' ? assets.getProp('prop_fish') : assets.getProp('prop_headphones');
        drawSprite(ctx, img, it.x, sy, 52, 52, { rot: Math.sin(t * 4 + it.bob) * 0.18 });
        ctx.restore();
      }

      // 3b. Eggy Party Obstacle-Course Launch Cannons (🎪 派对弹射炮筒)!
      for (const cn of cannons) {
        const sy = cn.y - camY;
        if (sy < -90 || sy > height + 90) continue;
        ctx.save();

        // Glowing purple-gold party aura on active/loading cannons (concentric circles — C2D-06 safe)
        if (!cn.used || cn.loading) {
          const rAura = cn.loading ? 46 : 36 + Math.sin(t * 6 + cn.phase) * 4;
          ctx.fillStyle = 'rgba(168, 85, 247, 0.22)';
          ctx.beginPath();
          ctx.arc(cn.x, sy - 4, rAura, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = cn.loading ? 'rgba(254, 240, 138, 0.54)' : 'rgba(216, 180, 254, 0.38)';
          ctx.beginPath();
          ctx.arc(cn.x, sy - 4, rAura * 0.62, 0, Math.PI * 2);
          ctx.fill();
        }

        const loadProg = cn.loading ? 1 - Math.max(0, player.cannonLoadTimer) / CANNON_LOAD_DUR : 0;
        const swellX = 1 + loadProg * 0.28 + cn.recoil * 0.18;
        const swellY = 1 - loadProg * 0.12 - cn.recoil * 0.24;

        // Tilting purple-gold barrel pivoted near platform base
        ctx.save();
        ctx.translate(cn.x, sy + 16);
        ctx.rotate(cn.aimAng);
        ctx.scale(swellX, swellY);

        // If Eggy is tucked inside the barrel, peek Eggy's cute head out of the muzzle!
        if (cn.loading) {
          const peekImg = assets.getEggy(selectedEggy, 'pose');
          drawSprite(ctx, peekImg, 0, -42 + loadProg * 8, 52, 52);
        }

        // Main tapered purple barrel body (opaque layered 3D shading — zero CanvasGradient!)
        ctx.fillStyle = '#7E22CE';
        ctx.beginPath();
        ctx.moveTo(-15, 2);
        ctx.lineTo(-20, -38);
        ctx.lineTo(20, -38);
        ctx.lineTo(15, 2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#581C87';
        ctx.beginPath();
        ctx.moveTo(-15, 2);
        ctx.lineTo(-20, -38);
        ctx.lineTo(-9, -38);
        ctx.lineTo(-7, 2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#C084FC';
        ctx.beginPath();
        ctx.moveTo(3, 2);
        ctx.lineTo(5, -38);
        ctx.lineTo(14, -38);
        ctx.lineTo(10, 2);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-15, 2);
        ctx.lineTo(-20, -38);
        ctx.lineTo(20, -38);
        ctx.lineTo(15, 2);
        ctx.closePath();
        ctx.stroke();

        // Diagonal golden party stripe on barrel
        ctx.fillStyle = '#FFD43B';
        roundRectPath(ctx, -17, -23, 34, 7, 3);
        ctx.fill();

        // Flared golden muzzle lip at top
        ctx.fillStyle = '#F59E0B';
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2.2;
        roundRectPath(ctx, -23, -44, 46, 9, 4.5);
        ctx.fill();
        ctx.stroke();

        // Cute golden star emblem on barrel chest
        ctx.fillStyle = '#FFFBEB';
        ctx.font = '900 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', 0, -10);
        ctx.restore();

        // Sturdy golden pedestal mount & purple wheel hub at base
        ctx.fillStyle = '#F59E0B';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.2;
        roundRectPath(ctx, cn.x - 20, sy + 14, 40, 12, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#7E22CE';
        ctx.beginPath();
        ctx.arc(cn.x, sy + 16, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(cn.x, sy + 16, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Rainbow star trail behind Eggy during Party Cannon skyward blast!
      for (const rs of rainbowStars) {
        const sy = rs.y - camY;
        const a = Math.max(0, rs.life / rs.maxLife);
        ctx.save();
        ctx.globalAlpha = a * 0.92;
        ctx.translate(rs.x, sy);
        ctx.rotate(rs.rot);
        ctx.fillStyle = rs.color;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const ang = (k * Math.PI) / 5 - Math.PI / 2;
          const rad = (k % 2 === 0 ? rs.r : rs.r * 0.45) * (0.4 + a * 0.6);
          const sx = Math.cos(ang) * rad;
          const syPt = Math.sin(ang) * rad;
          if (k === 0) ctx.moveTo(sx, syPt);
          else ctx.lineTo(sx, syPt);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 4. Floating Q-version Eggy Hazards
      for (const hz of hazards) {
        const sy = hz.y - camY;
        if (sy < -80 || sy > height + 80) continue;
        const img = hz.kind === 'survivor' ? assets.getSurvivor(hz.id) : assets.getHunter(hz.id);
        ctx.save();
        if (hz.alive) {
          // Soft red danger aura
          ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
          ctx.beginPath();
          ctx.arc(hz.x, sy, hz.size * 0.54, 0, Math.PI * 2);
          ctx.fill();
        }
        drawSprite(ctx, img, hz.x, sy, hz.size, hz.size, {
          flipX: hz.vx < 0,
          rot: hz.alive ? Math.sin(t * 6) * 0.1 : hz.rot,
        });
        ctx.restore();
      }

      // 4b. Instant Onboarding Upward Dotted Jump Arc to Platform #1 on ready frame!
      if (phase === 'ready' && platforms.length > 1) {
        const p1 = platforms[1];
        const startArcX = width * 0.5 + 16;
        const startArcY = height * 0.78 - 68 - camY;
        const endArcX = p1.x + p1.w * 0.5;
        const endArcY = p1.y - camY - 6;
        const ctrlX = (startArcX + endArcX) * 0.5 + 18;
        const ctrlY = Math.min(startArcY, endArcY) - 62;

        ctx.save();
        // Pulsing landing target halo on first platform
        const pPulse = 0.55 + 0.35 * Math.sin(t * 6.5);
        ctx.strokeStyle = `rgba(255, 212, 59, ${pPulse})`;
        ctx.lineWidth = 3;
        roundRectPath(ctx, p1.x - 5, p1.y - camY - 5, p1.w + 10, p1.h + 10, 13);
        ctx.stroke();

        // Dotted parabolic jump arc pointing from Eggy to first platform
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.38)';
        ctx.lineWidth = 5;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(startArcX, startArcY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, endArcX, endArcY);
        ctx.stroke();

        ctx.strokeStyle = '#FFFBEB';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.setLineDash([]);

        // Glowing landing dot & arrowhead on Platform #1
        const bobY = Math.sin(t * 6.5) * 3;
        ctx.fillStyle = '#FFD43B';
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(endArcX, endArcY - 2 + bobY);
        ctx.lineTo(endArcX - 8, endArcY - 14 + bobY);
        ctx.lineTo(endArcX + 8, endArcY - 14 + bobY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 5. Player Eggy (plus wrap-around ghost on opposite edge for seamless visual wrap!)
      if (!player.inCannon) {
        const py = player.y - camY;
        const drawOffsets = [0];
        if (player.x < 34) drawOffsets.push(width);
        if (player.x > width - 34) drawOffsets.push(-width);

        const eggyPose = phase === 'knocked' ? 'sit' : player.vy > 260 ? 'sit' : player.pose;
        const eggyImg = assets.getEggy(selectedEggy, eggyPose);
        const tilt = player.flipping ? player.flipAng : Math.max(-0.28, Math.min(0.28, player.vx * 0.0007));

        for (const ox of drawOffsets) {
          const px = player.x + ox;
          // Rainbow golden aura ring around Eggy during Party Cannon skyward blast!
          if (player.cannonBlastTimer > 0) {
            ctx.save();
            ctx.strokeStyle = '#FFD43B';
            ctx.fillStyle = 'rgba(192, 132, 252, 0.28)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(px, py, 42 + Math.sin(t * 18) * 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
          // Rocket Salted Fish behind Eggy during boost!
          if (player.rocketTimer > 0) {
            const fishImg = assets.getProp('prop_fish');
            drawSprite(ctx, fishImg, px, py + 24, 58, 58, { rot: -Math.PI * 0.5 });
          }
          // Electric Cyan Shield Bubble!
          if (player.shield) {
            ctx.save();
            ctx.strokeStyle = '#4CC9F0';
            ctx.fillStyle = 'rgba(76, 201, 240, 0.22)';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.arc(px, py, 40 + Math.sin(t * 8) * 2.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
          drawSprite(ctx, eggyImg, px, py, 74, 74, {
            scaleX: player.sx,
            scaleY: player.sy,
            rot: tilt,
            flipX: player.facing < 0,
          });
        }
      }

      // 5b. Active Bottom Salted-Fish Trampoline Safety Mat & Rescue Spring FX!
      if (bottomShield > 0 && maxAltitude >= 80 && phase === 'playing') {
        const padY = Math.min(height - 10, safe.bottom - 6);
        const pulseA = 0.52 + 0.28 * Math.sin(t * 5.5);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 212, 59, ${pulseA.toFixed(3)})`;
        ctx.lineWidth = 3.2;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(22, padY);
        ctx.lineTo(width - 22, padY);
        ctx.stroke();
        ctx.setLineDash([]);
        drawBadge(ctx, width * 0.5, padY - 11, '🐟 咸鱼弹簧免死底垫守护中', {
          bg: 'rgba(15, 23, 42, 0.76)',
          color: '#FEF08A',
          border: 'rgba(255, 212, 59, 0.65)',
          fontSize: 11,
          h: 20,
          padX: 10,
        });
        ctx.restore();
      }

      if (fishPadSaveFx) {
        const pFx = 1 - fishPadSaveFx.timer / 0.95;
        const fxY = height - 24 - Math.sin(Math.min(1, pFx * 1.45) * Math.PI) * 68;
        ctx.save();
        ctx.globalAlpha = Math.min(1, fishPadSaveFx.timer * 2.4);
        ctx.fillStyle = 'rgba(255, 212, 59, 0.34)';
        ctx.beginPath();
        ctx.ellipse(fishPadSaveFx.x, height - 14, 62 + pFx * 24, 16 + pFx * 8, 0, 0, Math.PI * 2);
        ctx.fill();
        drawSprite(ctx, assets.getProp('prop_fish'), fishPadSaveFx.x, fxY, 118, 118, {
          rot: -0.25 + Math.sin(pFx * Math.PI * 3) * 0.32,
        });
        ctx.restore();
      }

      juice.draw(ctx);
      ctx.restore();

      // 6. Clean 2-Row Safe-Area Top HUD: Altitude + Buff/Shield + CashOut + Sound, plus Zeigarnik Bar!
      const topHudY = safe.top + 20;
      const soundX = Math.min(width - 32, safe.right - 22);
      const leftStart = Math.max(12, safe.left);
      const altText = `🚀 ${maxAltitude.toLocaleString()}m`;
      ctx.save();
      ctx.font = '800 16.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      const altW = ctx.measureText(altText).width + 22;
      ctx.restore();
      const altCx = leftStart + altW * 0.5;
      drawBadge(ctx, altCx, topHudY, altText, {
        bg: 'rgba(15,23,42,0.76)', color: '#FFD43B', border: 'rgba(255,212,59,0.52)', fontSize: 16.5, h: 32, padX: 11,
      });

      if (phase === 'playing' && maxAltitude > 0) {
        cashOutRect = drawCashOutChip(ctx, soundX - 72, topHudY, '🏆结算', { w: 70, h: 28 });
      } else {
        cashOutRect = null;
      }

      let buffText = '';
      let buffOpts = null;
      const fishTag = bottomShield > 0 ? ' · 🐟×1' : '';
      if (player.cannonBlastTimer > 0) {
        buffText = `🎪${player.cannonBlastTimer.toFixed(1)}s${player.shield ? '·🎧' : ''}${fishTag}`;
        buffOpts = { bg: 'rgba(147,51,234,0.88)', color: '#FEF08A', border: '#FFD43B', fontSize: 12, h: 28, padX: 9 };
      } else if (player.rocketTimer > 0) {
        buffText = `🐟${player.rocketTimer.toFixed(1)}s${player.shield ? '·🎧' : ''}`;
        buffOpts = { bg: 'rgba(245,158,11,0.90)', color: '#111827', border: '#FEF08A', fontSize: 12, h: 28, padX: 9 };
      } else if (player.shield) {
        buffText = `🎧护盾${fishTag}`;
        buffOpts = { bg: 'rgba(14,165,233,0.85)', color: '#FFFFFF', border: 'rgba(255,255,255,0.42)', fontSize: 12, h: 28, padX: 9 };
      } else if (bottomShield > 0) {
        buffText = '🐟底垫×1';
        buffOpts = { bg: 'rgba(15,23,42,0.78)', color: '#FEF08A', border: 'rgba(255,212,59,0.58)', fontSize: 12, h: 27, padX: 9 };
      } else {
        buffText = `🐟差${Math.max(1, nextShieldRechargeM - maxAltitude)}m充能`;
        buffOpts = { bg: 'rgba(15,23,42,0.68)', color: '#CBD5E1', border: 'rgba(148,163,184,0.35)', fontSize: 11.5, h: 26, padX: 8 };
      }

      const midLeft = leftStart + altW + 6;
      const midRight = cashOutRect ? (soundX - 72 - 40) : (soundX - 32);
      const midAvail = midRight - midLeft;
      if (buffText && buffOpts && midAvail >= 58) {
        drawBadge(ctx, (midLeft + midRight) * 0.5, topHudY, buffText, {
          ...buffOpts,
          maxWidth: midAvail,
        });
      }

      soundRect = drawSoundButton(ctx, soundX, topHudY, audio.muted);

      const zeigY = safe.top + 48;
      const zeigW = Math.min(276, bridge.getSymSafeWidth(zeigY, 12));
      drawZeigarnikBar(ctx, width * 0.5, zeigY, endlessGoal, maxAltitude, {
        w: zeigW,
        h: 21,
      });

      // 7. Quick 6 Eggy Selector Chips + Animated Glowing Slider Finger Cue at launchpad!
      if (maxAltitude < 80 && phase !== 'gameover') {
        const slideOff = Math.max(0, (maxAltitude / 80) * 100);
        ctx.save();
        ctx.translate(0, slideOff);
        if (phase === 'ready') {
          const launchBotY = height * 0.78 + 26;
          const chipsTopY = chipRects[0].cy - 24;
          const sliderY = Math.round(Math.min(chipsTopY - 17, Math.max(launchBotY + 15, (launchBotY + chipsTopY) * 0.5)));
          const trackW = Math.min(258, width - 48);
          const trackH = 28;
          const trackX = width * 0.5 - trackW * 0.5;

          // Glowing horizontal slider bar
          ctx.fillStyle = 'rgba(15, 23, 42, 0.76)';
          roundRectPath(ctx, trackX, sliderY - trackH * 0.5, trackW, trackH, trackH * 0.5);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 212, 59, 0.88)';
          ctx.lineWidth = 2.2;
          ctx.stroke();

          ctx.fillStyle = '#FFFBEB';
          ctx.font = '800 13px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('◀ 左右滑动冲天 ▶', width * 0.5, sliderY + 0.5);

          // Gliding glowing thumb knob + 👆 finger icon sweeping left & right!
          const sweep = Math.sin(t * 3.5);
          const fingerX = width * 0.5 + sweep * (trackW * 0.36);
          ctx.fillStyle = 'rgba(255, 212, 59, 0.36)';
          ctx.beginPath();
          ctx.arc(fingerX, sliderY, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFD43B';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.font = '900 22px system-ui, sans-serif';
          ctx.fillText('👆', fingerX, sliderY + 8);
        }
        for (const c of chipRects) {
          const active = c.id === selectedEggy;
          ctx.fillStyle = active ? '#FFFFFF' : 'rgba(15,23,42,0.52)';
          ctx.beginPath();
          ctx.arc(c.cx, c.cy, c.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = active ? '#FFD43B' : EGGY_INFO[c.id].color;
          ctx.lineWidth = active ? 3.5 : 2;
          ctx.stroke();
          drawSprite(ctx, assets.getEggy(c.id, 'std'), c.cx, c.cy, 36, 36);
        }
        ctx.restore();
      }

      // 8. Result Card on Game Over
      if (phase === 'gameover') {
        const rank = getRankTitle(maxAltitude);
        resultBtns = drawResultCard(ctx, width, height, {
          title: '🚀 涂鸦跳跃战报',
          scoreText: `${maxAltitude.toLocaleString()}m`,
          badge: rank.badge,
          subtitle: rank.sub,
          img: assets.getEggy(selectedEggy, 'pose'),
          accent: '#FFD43B',
          btnLabel: '再来一局',
        });
      }
    },
  };
}
