import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, EGGY_IDS, EGGY_INFO, HUNTERS } from '../../../shared/assets.js';
import {
  createJuice, drawBadge, drawResultCard, drawSoundButton,
  drawSprite, hitRect, roundRectPath,
} from '../../../shared/canvas-ui.js';

const FEATURED_HUNTER_IDS = ['stella', 'heather', 'catgirl', 'dorothy', 'eileen'];
const HUNTER_MAP = Object.fromEntries(HUNTERS.map((h) => [h.id, h]));

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  assets.preload([
    ...FEATURED_HUNTER_IDS.map((id) => ['hunters', id]),
    ...EGGY_IDS.flatMap((id) => [
      ['eggies', EGGY_INFO[id].poses.std],
      ['eggies', EGGY_INFO[id].poses.pose],
      ['eggies', EGGY_INFO[id].poses.walk],
      ['eggies', EGGY_INFO[id].poses.sit],
    ]),
    ['eggies', 'green_sleep'],
  ]);

  const juice = createJuice();
  let w = 390, h = 844;
  let t = 0;

  let runCounter = 0;
  let selectedEggy = progress.selectedEggy || 'yellow';
  let curHunterId = FEATURED_HUNTER_IDS[0];

  // Game state
  let phase = 'ready'; // 'ready' | 'playing' | 'caught' | 'win' | 'timeout'
  let timeLeft = 30.0;
  let elapsed = 0;
  let hitStop = 0;
  let resultDelay = 0;

  // Hunter Light State Machine: 'green' | 'warn' | 'red'
  let light = 'green';
  let lightTimer = 2.0;
  let warnDur = 0.65;
  let redElapsed = 0;
  let isFakeoutWarn = false;
  let hunterFlipAnim = 0; // 0 = facing away, 1 = facing player!
  let laserZap = null; // { targetX, targetY, timer }
  let noteTimer = 0;
  let fakeoutBanner = 0;

  // Player + 3 AI Eggy racers!
  let racers = [];
  let holding = false;
  let activePtr = null;
  let sprintTime = 0;
  let skidPuffs = [];

  // UI hitboxes
  let soundRect = { x: 0, y: 0, w: 0, h: 0 };
  let skinDots = [];
  let resultBtns = { btnRect: null, extraRect: null };

  function trackGeom() {
    const safe = bridge.getSafeRect();
    const stageTop = safe.top + 46;
    const balconyH = Math.min(168, Math.max(134, h * 0.195));
    const finishY = stageTop + balconyH + 14;
    const startY = Math.min(h - 92, safe.bottom - 76);
    const topHalfW = Math.min(w * 0.37, 162);
    const botHalfW = Math.min(w * 0.47, 208);
    return { stageTop, balconyH, finishY, startY, topHalfW, botHalfW };
  }

  function racerScreenPos(r) {
    const { finishY, startY, topHalfW, botHalfW } = trackGeom();
    const prog = Math.max(0, Math.min(1.06, r.progress));
    const clampedProg = Math.max(0, Math.min(1, prog));
    const y = startY + (finishY - startY) * prog;
    const curHalfW = botHalfW + (topHalfW - botHalfW) * clampedProg;
    const laneOffset = (r.lane - 1.5) * ((curHalfW * 2) / 4.15);
    const x = w * 0.5 + laneOffset + r.blastX;
    const skidOffY = r.skidTimer > 0 ? r.skidLagPx * Math.pow(r.skidTimer / 0.10, 2) : 0;
    const baseScale = Math.min(1.08, Math.max(0.88, Math.min(w / 390, h / 760)));
    return { x, y: y + r.blastY + skidOffY, scale: (1 - clampedProg * 0.18) * baseScale };
  }

  function buildRacers() {
    const others = EGGY_IDS.filter((id) => id !== selectedEggy);
    // Pick 3 AI buddies cleanly
    const shuffled = [...others].sort(() => Math.random() - 0.5).slice(0, 3);
    const lanes = [
      { id: shuffled[0], isPlayer: false, lane: 0 },
      { id: selectedEggy, isPlayer: true, lane: 1 },
      { id: shuffled[1], isPlayer: false, lane: 2 },
      { id: shuffled[2], isPlayer: false, lane: 3 },
    ];
    racers = lanes.map((spec) => ({
      ...spec,
      progress: 0,
      speed: spec.isPlayer ? 0.165 : 0.125 + Math.random() * 0.045,
      running: false,
      stride: Math.random() * 10,
      alive: true,
      finished: false,
      frozen: false,
      freezePose: spec.id === 'green' ? 'sleep' : (Math.random() < 0.5 ? 'sit' : 'std'),
      skidTimer: 0,
      skidLagPx: 0,
      skidTilt: 0,
      sx: 1,
      sy: 1,
      blastX: 0,
      blastY: 0,
      blastVx: 0,
      blastVy: 0,
      blastRot: 0,
      aiReactDelay: 0.14 + Math.random() * 0.34,
      aiClumsy: Math.random() < 0.36, // Some AI buddies hilariously panic & get caught!
      aiStopCountdown: 0,
      dustTimer: 0,
    }));
  }

  function playerRacer() {
    return racers.find((r) => r.isPlayer);
  }

  function computeDots() {
    const safe = bridge.getSafeRect();
    const cy = Math.min(h - 32, safe.bottom - 14);
    const step = Math.min(46, (w - 50) / EGGY_IDS.length);
    const x0 = w / 2 - ((EGGY_IDS.length - 1) * step) / 2;
    skinDots = EGGY_IDS.map((id, i) => ({
      id,
      cx: x0 + i * step,
      cy,
      r: 15,
      rect: { x: x0 + i * step - 20, y: cy - 20, w: 40, h: 40 },
    }));
  }

  function scheduleGreen() {
    light = 'green';
    const pr = playerRacer()?.progress || 0;
    // Slightly tighter green windows near finish for maximum excitement!
    lightTimer = Math.max(1.05, 1.55 + Math.random() * 1.45 - pr * 0.45);
    isFakeoutWarn = false;
  }

  function resetGame() {
    curHunterId = FEATURED_HUNTER_IDS[runCounter % FEATURED_HUNTER_IDS.length];
    runCounter++;
    phase = 'ready';
    timeLeft = 30.0;
    elapsed = 0;
    hitStop = 0;
    resultDelay = 0;
    holding = false;
    activePtr = null;
    sprintTime = 0;
    skidPuffs = [];
    light = 'green';
    lightTimer = 1.9;
    redElapsed = 0;
    isFakeoutWarn = false;
    hunterFlipAnim = 0;
    laserZap = null;
    fakeoutBanner = 0;
    juice.clear();
    buildRacers();
  }

  function zapRacer(r) {
    if (!r.alive) return;
    r.alive = false;
    r.running = false;
    const sp = racerScreenPos(r);
    r.blastVx = (r.lane < 1.5 ? -1 : 1) * (320 + Math.random() * 180);
    r.blastVy = -440;
    laserZap = { targetX: sp.x, targetY: sp.y - 22, timer: 0.48 };

    if (r.isPlayer) {
      phase = 'caught';
      resultDelay = 0.88;
      hitStop = 0.11;
      holding = false;
      sprintTime = 0;
      audio.play('fish_slap', 0.9);
      audio.play('fail', 0.88);
      juice.addShake(18);
      juice.ring(sp.x, sp.y - 20, 115, '#FF595E');
      juice.burst(sp.x, sp.y - 20, 28, ['#FF595E', '#FFD43B', '#FFFFFF'], 360, 8);
      juice.floatText(sp.x, sp.y - 56, '抓现行啦!! 💥', '#FF595E', 30);
    } else {
      audio.play('fish_slap', 0.55, 1.12);
      juice.addShake(7);
      juice.burst(sp.x, sp.y - 20, 16, ['#FF595E', '#FFD43B', '#FFFFFF'], 240, 6);
      juice.floatText(sp.x, sp.y - 46, '队友被拍飞!', '#FDA4AF', 20);
    }
  }

  function handlePlayerStart() {
    holding = true;
    const pr = playerRacer();
    if (pr) {
      pr.sx = 0.85;
      pr.sy = 1.2;
      pr.skidTimer = 0;
      pr.skidLagPx = 0;
      pr.skidTilt = 0;
    }
  }

  function handlePlayerStop() {
    if (!holding && sprintTime <= 0) return;
    holding = false;
    const wasSprint = sprintTime;
    sprintTime = 0;
    const pr = playerRacer();
    if (phase === 'playing' && pr && pr.alive && !pr.finished) {
      pr.running = false;
      pr.frozen = true;
      const oldSp = racerScreenPos(pr);

      if (wasSprint >= 0.45) {
        // Purely visual/comedic 0.1s brake-skid micro-slide (never penalizes running=false freeze state!)
        const { finishY, startY } = trackGeom();
        const trackLen = Math.max(220, startY - finishY);
        const slidePx = 11;
        if (pr.progress < 0.97) {
          pr.progress = Math.min(0.992, pr.progress + slidePx / trackLen);
          pr.skidLagPx = slidePx;
        } else {
          pr.skidLagPx = 6;
        }
        pr.skidTimer = 0.10;
        pr.freezePose = pr.id === 'green' ? 'sleep' : 'sit';
        pr.skidTilt = -0.21;
        pr.sx = 1.32;
        pr.sy = 0.72;
        audio.play('squish', 0.56, 1.28);

        // Spawn 5 white smoke puffs right at Eggy's shoes!
        for (let k = 0; k < 5; k++) {
          const spread = (k - 2) * 8.5 + (Math.random() - 0.5) * 3;
          skidPuffs.push({
            x: oldSp.x + spread,
            y: oldSp.y + 4 + (k % 2) * 2,
            vx: spread * 2.5,
            vy: 14 + Math.random() * 24,
            r: 6.5 + (k % 2) * 2.2,
            life: 0.36 + (k % 3) * 0.04,
            maxLife: 0.44,
          });
        }

        if (light === 'warn' || light === 'red') {
          juice.ring(oldSp.x, oldSp.y - 16, 54, '#4CC9F0');
          juice.floatText(oldSp.x, oldSp.y - 54, '💨 极限急刹!', '#4CC9F0', 22);
        }
      } else {
        pr.sx = 1.26;
        pr.sy = 0.76;
        pr.skidTilt = 0;
        audio.play('squish', 0.45, 1.15);
        if (light === 'warn' || light === 'red') {
          juice.ring(oldSp.x, oldSp.y - 16, 48, '#4CC9F0');
          juice.floatText(oldSp.x, oldSp.y - 52, '🧊 完美定身!', '#4CC9F0', 20);
        }
      }
    }
  }

  function onKeyDown(e) {
    if (bridge.isDetailActive && !bridge.isDetailActive()) return;
    if (e.code === 'Space' && !e.repeat) {
      audio.unlock();
      if (phase === 'ready') phase = 'playing';
      if (phase === 'playing') handlePlayerStart();
    }
  }
  function onKeyUp(e) {
    if (bridge.isDetailActive && !bridge.isDetailActive()) return;
    if (e.code === 'Space') handlePlayerStop();
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function getWinRank(sec) {
    if (sec <= 10.5) return { badge: '⚡ 极速影帝蛋', sub: '手速逆天，追捕者回头全扑空!' };
    if (sec <= 16.5) return { badge: '🧊 冰雕木头王', sub: '一秒急刹装睡，演技直接拉满!' };
    return { badge: '🏁 极限压哨通关', sub: '心跳飙到180，惊险冲过终点!' };
  }

  return {
    playable() { return true; },
    layout(width, height) {
      const first = racers.length === 0;
      w = width;
      h = height;
      computeDots();
      if (first) resetGame();
    },
    restart() {
      audio.play('click', 0.6);
      resetGame();
    },
    cancel() {
      holding = false;
      activePtr = null;
      sprintTime = 0;
    },
    pointer(type, pt) {
      if (type === 'pointerdown') {
        audio.unlock();
        if (hitRect(pt, soundRect)) {
          audio.toggleMute();
          audio.play('click', 0.5);
          return;
        }
        // Result card click
        if ((phase === 'caught' || phase === 'win' || phase === 'timeout') && resultDelay <= 0) {
          if (hitRect(pt, resultBtns.btnRect)) {
            audio.play('click', 0.7);
            resetGame();
          }
          return;
        }
        // Eggy color switcher dots while still at 0% start line
        if (phase === 'ready') {
          for (const d of skinDots) {
            if (hitRect(pt, d.rect)) {
              selectedEggy = d.id;
              progress.selectedEggy = d.id;
              buildRacers();
              audio.play('pop', 0.72, 1.08);
              juice.ring(d.cx, d.cy, 30, EGGY_INFO[d.id].color);
              return;
            }
          }
          phase = 'playing';
        }
        if (phase === 'playing') {
          activePtr = pt.id;
          handlePlayerStart();
        }
      } else if ((type === 'pointerup' || type === 'pointercancel') && pt.id === activePtr) {
        activePtr = null;
        handlePlayerStop();
      }
    },
    update(dt) {
      t += dt;
      juice.update(dt);

      // Update comedic shoe brake-smoke puffs
      for (let i = skidPuffs.length - 1; i >= 0; i--) {
        const p = skidPuffs[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.r += dt * 18;
        if (p.life <= 0) skidPuffs.splice(i, 1);
      }

      if (hitStop > 0) {
        hitStop -= dt;
        return;
      }
      if (resultDelay > 0) resultDelay = Math.max(0, resultDelay - dt);
      if (laserZap) {
        laserZap.timer -= dt;
        if (laserZap.timer <= 0) laserZap = null;
      }
      if (fakeoutBanner > 0) fakeoutBanner = Math.max(0, fakeoutBanner - dt);

      // Smooth hunter turn animation (keep full shoulder silhouette during warn, snap fast on red!)
      const targetFlip = light === 'red' ? 1 : light === 'warn' ? 0.12 : 0;
      const flipRate = light === 'red' ? 24 : 18;
      hunterFlipAnim += (targetFlip - hunterFlipAnim) * Math.min(1, dt * flipRate);

      // Update blasted racers & visual brake-skid timer
      for (const r of racers) {
        r.sx += (1 - r.sx) * Math.min(1, dt * 12);
        r.sy += (1 - r.sy) * Math.min(1, dt * 12);
        if (r.skidTimer > 0) r.skidTimer = Math.max(0, r.skidTimer - dt);
        if (!r.alive) {
          r.blastVy += 1100 * dt;
          r.blastX += r.blastVx * dt;
          r.blastY += r.blastVy * dt;
          r.blastRot += dt * 14;
        }
      }

      if (phase !== 'playing') return;

      // Countdown clock
      elapsed += dt;
      timeLeft = Math.max(0, 30.0 - elapsed);
      if (timeLeft <= 0) {
        phase = 'timeout';
        holding = false;
        sprintTime = 0;
        resultDelay = 0.25;
        audio.play('alarm', 0.7);
        audio.play('fail', 0.85);
        return;
      }

      const pr = playerRacer();

      // Hunter Red-Light / Green-Light State Machine
      lightTimer -= dt;
      if (light === 'green') {
        noteTimer -= dt;
        if (noteTimer <= 0) {
          noteTimer = 0.56;
          const { stageTop } = trackGeom();
          const sideX = w * 0.5 + (Math.random() < 0.5 ? -94 : 94);
          juice.floatText(sideX, stageTop + 56, Math.random() < 0.5 ? '♪ 1·2·3~' : '♫ 快跑~', '#8CE99A', 17);
          audio.play('click', 0.24, 0.95 + Math.random() * 0.2);
        }
        if (lightTimer <= 0) {
          // Enter Yellow Warning (shorter as progress approaches 100%!)
          light = 'warn';
          const prog = pr ? pr.progress : 0;
          // Devious late-stage fakeout after 45% progress!
          isFakeoutWarn = prog >= 0.45 && Math.random() < 0.28;
          warnDur = isFakeoutWarn ? 0.28 : Math.max(0.38, 0.68 - prog * 0.26);
          lightTimer = warnDur;
          audio.play('alarm', 0.72, 1.0 + prog * 0.25);
          // Notify AI buddies of incoming warning
          for (const r of racers) {
            if (!r.isPlayer && r.alive) {
              r.aiStopCountdown = r.aiClumsy ? warnDur + 0.14 + Math.random() * 0.16 : r.aiReactDelay * warnDur;
            }
          }
        }
      } else if (light === 'warn') {
        if (lightTimer <= 0) {
          if (isFakeoutWarn) {
            // FAKEOUT! Snaps right back to green!
            scheduleGreen();
            fakeoutBanner = 0.95;
            audio.play('pop', 0.8, 1.25);
            const { stageTop } = trackGeom();
            juice.floatText(w * 0.5, stageTop + 72, '😜 哈哈假回头!', '#FFD43B', 24);
          } else {
            // SNAP TO RED LIGHT!!
            light = 'red';
            redElapsed = 0;
            lightTimer = 1.35 + Math.random() * 0.95;
            audio.play('slam', 0.68, 1.12);
            audio.play('heartbeat', 0.68, 1.04);
            juice.addShake(6);
          }
        }
      } else if (light === 'red') {
        const prevBeat = Math.floor(redElapsed / 0.62);
        redElapsed += dt;
        const curBeat = Math.floor(redElapsed / 0.62);
        if (curBeat > prevBeat && lightTimer > 0.25) {
          audio.play('heartbeat', 0.64, 1.06 + Math.min(0.18, redElapsed * 0.06));
        }
        if (lightTimer <= 0) {
          scheduleGreen();
          audio.play('pop', 0.65, 1.15);
        }
      }

      // Update Player & AI Racers
      for (const r of racers) {
        if (!r.alive || r.finished) continue;

        if (r.isPlayer) {
          r.running = holding;
          if (r.running) {
            sprintTime += dt;
            r.skidTilt = 0;
          }
        } else {
          if (light === 'green') {
            r.running = true;
          } else if (light === 'warn' || light === 'red') {
            if (r.aiStopCountdown > 0) {
              r.aiStopCountdown -= dt;
              r.running = true;
            } else {
              r.running = false;
            }
          }
        }

        r.frozen = !r.running;

        if (r.running) {
          r.progress += r.speed * dt;
          r.stride += dt * 17;
          r.dustTimer -= dt;
          if (r.dustTimer <= 0) {
            r.dustTimer = 0.14;
            const sp = racerScreenPos(r);
            juice.burst(sp.x, sp.y + 4, 2, ['#E2E8F0', '#FFFFFF'], 75, 4);
          }

          // Caught moving during RED LIGHT (with fair 0.13s human reaction grace window!)
          if (light === 'red' && redElapsed > 0.13) {
            zapRacer(r);
            continue;
          }

          // Finish line check!
          if (r.progress >= 1.0) {
            r.progress = 1.0;
            r.finished = true;
            r.running = false;
            if (r.isPlayer) {
              phase = 'win';
              holding = false;
              resultDelay = 0.7;
              progress.score = Math.round((30 - elapsed) * 100);
              audio.play('win', 0.9);
              audio.play('firework', 0.88);
              juice.addShake(10);
              const sp = racerScreenPos(r);
              juice.burst(sp.x, sp.y - 20, 42, ['#FFD43B', '#FF7EB6', '#4CC9F0', '#8CE99A', '#FFFFFF'], 380, 8);
              juice.floatText(w / 2, sp.y - 45, '🏁 完美通关!!', '#FFD43B', 32);
            }
          }
        }
      }
    },
    draw(ctx, width, height) {
      const safe = bridge.getSafeRect();
      const { stageTop, balconyH, finishY, startY, topHalfW, botHalfW } = trackGeom();
      const hunterInfo = HUNTER_MAP[curHunterId] || HUNTERS[0];
      const pr = playerRacer();

      ctx.save();
      juice.applyShake(ctx);

      // 1. Dramatic Theater & Track Backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      if (light === 'red') {
        bg.addColorStop(0, '#450A0A');
        bg.addColorStop(0.35, '#2A0A18');
        bg.addColorStop(1, '#1E1B2E');
      } else if (light === 'warn') {
        bg.addColorStop(0, '#451A03');
        bg.addColorStop(0.35, '#2E1810');
        bg.addColorStop(1, '#1E1B2E');
      } else {
        bg.addColorStop(0, '#064E3B');
        bg.addColorStop(0.35, '#132A2E');
        bg.addColorStop(1, '#1E1B4B');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // 2. Perspective Race Track
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.moveTo(width / 2 - topHalfW, finishY);
      ctx.lineTo(width / 2 + topHalfW, finishY);
      ctx.lineTo(width / 2 + botHalfW, startY + 26);
      ctx.lineTo(width / 2 - botHalfW, startY + 26);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Lane divider lines
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.setLineDash([8, 8]);
      for (let i = 1; i <= 3; i++) {
        const f = i / 4;
        const tx = width / 2 - topHalfW + topHalfW * 2 * f;
        const bx = width / 2 - botHalfW + botHalfW * 2 * f;
        ctx.beginPath();
        ctx.moveTo(tx, finishY);
        ctx.lineTo(bx, startY + 26);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Distance markers (25%, 50%, 75%)
      ctx.font = '800 12px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      for (const pct of [0.25, 0.5, 0.75]) {
        const my = startY + (finishY - startY) * pct;
        const hw = botHalfW + (topHalfW - botHalfW) * pct;
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.beginPath();
        ctx.moveTo(width / 2 - hw, my);
        ctx.lineTo(width / 2 + hw, my);
        ctx.stroke();
        ctx.fillText(`${Math.round(pct * 100)}%`, width / 2 + hw - 6, my - 4);
      }

      // Checkered Neon FINISH LINE!
      const cols = 12;
      const cellW = (topHalfW * 2) / cols;
      for (let c = 0; c < cols; c++) {
        for (let row = 0; row < 2; row++) {
          ctx.fillStyle = (c + row) % 2 === 0 ? '#FFFFFF' : '#0F172A';
          ctx.fillRect(width / 2 - topHalfW + c * cellW, finishY - 8 + row * 8, cellW, 8);
        }
      }
      ctx.restore();

      // 3. Top Spotlight Balcony + Giant High-Res Hunter!
      const hunterCx = width / 2;
      const hunterSize = Math.min(138, balconyH * 0.80);
      const hunterCy = stageTop + hunterSize * 0.48 + 2;

      // Sweeping red laser eyes cones when RED LIGHT is active!
      if (light === 'red') {
        const sweep = Math.sin(t * 7.5) * (width * 0.34);
        ctx.save();
        const beamGrad = ctx.createLinearGradient(hunterCx, hunterCy - 16, hunterCx + sweep, startY);
        beamGrad.addColorStop(0, 'rgba(239, 68, 68, 0.65)');
        beamGrad.addColorStop(1, 'rgba(239, 68, 68, 0.04)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(hunterCx, hunterCy - 18);
        ctx.lineTo(hunterCx + sweep - 95, startY + 20);
        ctx.lineTo(hunterCx + sweep + 95, startY + 20);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Spotlight glow behind Hunter
      ctx.save();
      const spotCol = light === 'red' ? 'rgba(239,68,68,0.48)' : light === 'warn' ? 'rgba(249,115,22,0.52)' : 'rgba(52,211,153,0.3)';
      const spot = ctx.createRadialGradient(hunterCx, hunterCy, 12, hunterCx, hunterCy, hunterSize * 0.76);
      spot.addColorStop(0, spotCol);
      spot.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = spot;
      ctx.beginPath();
      ctx.arc(hunterCx, hunterCy, hunterSize * 0.76, 0, Math.PI * 2);
      ctx.fill();

      // Physical Hunter Shoulder-Shudder Telegraph & Pulsing Yellow-Orange Warning Ring!
      const warnProg = light === 'warn' ? (1 - Math.max(0, lightTimer) / Math.max(0.18, warnDur)) : 0;
      if (light === 'warn') {
        const wave = (t * 4.2) % 1;
        ctx.save();
        ctx.strokeStyle = `rgba(249, 115, 22, ${0.85 * (1 - wave)})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(hunterCx, hunterCy, hunterSize * (0.44 + wave * 0.24), 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.arc(hunterCx, hunterCy, hunterSize * (0.48 + Math.sin(t * 28) * 0.035 + warnProg * 0.04), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Hunter sprite
      const shakeX = light === 'warn' ? Math.sin(t * 60) * (7 + warnProg * 5) : 0;
      const warnTilt = light === 'warn' ? Math.sin(t * 42) * (0.14 + warnProg * 0.09) : 0;
      const warnSwell = light === 'warn' ? (1.06 + warnProg * 0.09 + Math.sin(t * 32) * 0.03) : 1.0;
      const flipScaleX = Math.cos((1 - hunterFlipAnim) * Math.PI);
      const safeSX = Math.abs(flipScaleX) < 0.14 ? 0.14 : flipScaleX;
      const hImg = assets.getHunter(curHunterId);
      drawSprite(ctx, hImg, hunterCx + shakeX, hunterCy, hunterSize, hunterSize, {
        scaleX: safeSX * warnSwell,
        scaleY: warnSwell,
        rot: warnTilt,
        alpha: light === 'green' ? 0.45 : light === 'warn' ? (0.88 + warnProg * 0.12) : 1.0,
      });

      // Glowing red eyes overlay during RED LIGHT!
      if (light === 'red') {
        ctx.fillStyle = '#FF2A4B';
        ctx.shadowColor = '#FF2A4B';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(hunterCx - 10, hunterCy - hunterSize * 0.14, 4, 0, Math.PI * 2);
        ctx.arc(hunterCx + 10, hunterCy - hunterSize * 0.14, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Pulsing "!" Warning icon beside Hunter's upper shoulder (never overlaps Top HUD!)
      if (light === 'warn') {
        ctx.font = '900 38px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#7F1D1D';
        const bangX = hunterCx + shakeX + hunterSize * 0.42;
        const bangY = Math.max(stageTop + 18, hunterCy - hunterSize * 0.28);
        ctx.strokeText('!', bangX, bangY);
        ctx.fillStyle = '#FACC15';
        ctx.fillText('!', bangX, bangY);
      }
      ctx.restore();

      // Traffic Light Status Pill cleanly seated between Hunter base and checkered finish line
      const statusText = light === 'red'
        ? `🔴 ${hunterInfo.short}回头了! 别动!`
        : light === 'warn'
          ? '🟡 要回头了!! 快松手!'
          : `🟢 ${hunterInfo.short}背过身 · 按住狂奔!`;
      const statusBg = light === 'red' ? 'rgba(220,38,38,0.92)' : light === 'warn' ? 'rgba(234,179,8,0.94)' : 'rgba(16,185,129,0.88)';
      drawBadge(ctx, width / 2, finishY - 24, statusText, {
        bg: statusBg,
        color: light === 'warn' ? '#111827' : '#FFFFFF',
        fontSize: 14, h: 29, padX: 14,
      });

      // Comedic white brake-skid smoke puffs at Eggy's shoes!
      for (const p of skidPuffs) {
        const a = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = a * 0.85;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.arc(p.x + p.r * 0.25, p.y + p.r * 0.18, p.r * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. Draw All 4 Racers (sorted top-to-bottom by y so closer racers overlap farther ones!)
      const sortedRacers = [...racers].sort((a, b) => b.progress - a.progress);
      for (const r of sortedRacers) {
        const sp = racerScreenPos(r);
        const bounce = r.running ? Math.abs(Math.sin(r.stride)) * 10 : 0;
        const tilt = !r.alive
          ? r.blastRot
          : r.running
            ? Math.sin(r.stride) * 0.14
            : (r.skidTilt || 0);

        // Golden ring + arrow indicator for Player Eggy!
        if (r.isPlayer && r.alive) {
          ctx.save();
          ctx.strokeStyle = r.running ? '#4ADE80' : '#38BDF8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(sp.x, sp.y + 4, 24 * sp.scale, 10 * sp.scale, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#FFD43B';
          ctx.font = '900 13px "PingFang SC", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('▼ 你', sp.x, sp.y - 68 * sp.scale);
          ctx.restore();
        }

        // Choose sprite pose: running alternates walk/pose; frozen switches to sit/green_sleep/std!
        let img;
        if (!r.alive) {
          img = assets.getEggy(r.id, 'sit');
        } else if (r.finished) {
          img = assets.getEggy(r.id, 'pose');
        } else if (r.running) {
          img = assets.getEggy(r.id, Math.sin(r.stride) > 0 ? 'walk' : 'pose');
        } else if (r.frozen && phase === 'playing') {
          img = r.freezePose === 'sleep' ? assets.get('eggies', 'green_sleep') : assets.getEggy(r.id, r.freezePose);
        } else {
          img = assets.getEggy(r.id, 'std');
        }

        drawSprite(ctx, img, sp.x, sp.y - bounce, 68 * sp.scale, 68 * sp.scale, {
          scaleX: r.sx,
          scaleY: r.sy,
          rot: tilt,
          anchorY: 0.92,
          shadow: r.alive,
        });

        // Cute Zzz / frozen sparkle when stopped during Red Light!
        if (r.alive && r.frozen && phase === 'playing' && light === 'red') {
          ctx.save();
          ctx.font = '800 13px system-ui, sans-serif';
          ctx.fillStyle = '#BAE6FD';
          ctx.textAlign = 'center';
          ctx.fillText(r.freezePose === 'sleep' ? 'Zzz' : '❄️', sp.x + 20, sp.y - 54 * sp.scale);
          ctx.restore();
        }
      }

      // Hunter cartoon laser shockwave bolt when someone gets caught!
      if (laserZap) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, laserZap.timer * 3);
        ctx.strokeStyle = '#FF2A4B';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(hunterCx, hunterCy - 14);
        ctx.lineTo(laserZap.targetX, laserZap.targetY);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

      juice.draw(ctx);
      ctx.restore();

      // 5. Single-Row Compact Top HUD (y = safe.top + 22): Timer + Progress Bar + Sound
      const topHudY = safe.top + 22;
      const timerColor = timeLeft <= 8 ? '#FF595E' : '#FFD43B';
      const timerStr = `⏱ ${timeLeft.toFixed(1)}s`;
      ctx.save();
      ctx.font = '800 17.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      const timerW = ctx.measureText(timerStr).width + 24;
      ctx.restore();
      const timerCx = 12 + timerW * 0.5;
      drawBadge(ctx, timerCx, topHudY, timerStr, {
        bg: 'rgba(15,23,42,0.75)', color: timerColor, fontSize: 17.5, h: 34, padX: 12,
      });

      const pct = Math.min(100, Math.round((pr?.progress || 0) * 100));
      const barAvailLeft = 12 + timerW + 10;
      const barAvailRight = width - 64;
      const pBarW = Math.min(186, Math.max(96, barAvailRight - barAvailLeft));
      const pBarX = Math.round((barAvailLeft + barAvailRight) * 0.5 - pBarW * 0.5);
      const pBarH = 22;
      const pBarY = topHudY - pBarH * 0.5;
      ctx.fillStyle = 'rgba(15,23,42,0.68)';
      roundRectPath(ctx, pBarX, pBarY, pBarW, pBarH, 11);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#4ADE80';
      roundRectPath(ctx, pBarX + 2, pBarY + 2, Math.max(8, (pBarW - 4) * (pct / 100)), pBarH - 4, 9);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`进度 ${pct}%`, pBarX + pBarW / 2, topHudY + 0.5);

      soundRect = drawSoundButton(ctx, width - 32, topHudY, audio.muted);

      // 6. Bottom Interactive Cue + Ready Eggy Color Selector Dots
      if (phase === 'ready') {
        drawBadge(ctx, width / 2, skinDots[0].cy - 34, '👆 按住屏幕任意处狂奔 · 松手立刻定身', {
          bg: 'rgba(15,23,42,0.76)', color: '#FFD43B', fontSize: 14, h: 32,
        });
        for (const d of skinDots) {
          const act = d.id === selectedEggy;
          ctx.fillStyle = EGGY_INFO[d.id].color;
          ctx.beginPath();
          ctx.arc(d.cx, d.cy, act ? d.r + 2 : d.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = act ? '#FFFFFF' : 'rgba(255,255,255,0.4)';
          ctx.lineWidth = act ? 3 : 1.5;
          ctx.stroke();
        }
      } else if (phase === 'playing') {
        const cueText = holding ? '🏃 狂奔中!! 松手急刹!' : '🧊 定身装睡中 · 按住继续冲!';
        const cueBg = holding ? 'rgba(34,197,94,0.88)' : 'rgba(14,165,233,0.82)';
        drawBadge(ctx, width / 2, Math.min(height - 32, safe.bottom - 14), cueText, {
          bg: cueBg, color: '#FFFFFF', fontSize: 15, h: 36, padX: 20,
        });
      }

      // 7. Result Card
      if ((phase === 'caught' || phase === 'win' || phase === 'timeout') && resultDelay <= 0) {
        if (phase === 'win') {
          const rk = getWinRank(elapsed);
          resultBtns = drawResultCard(ctx, width, height, {
            title: '🏁 123木头人通关!',
            scoreText: `${elapsed.toFixed(2)} 秒`,
            badge: rk.badge,
            subtitle: rk.sub,
            img: assets.getEggy(selectedEggy, 'pose'),
            accent: '#4ADE80',
            btnLabel: '再来一局',
          });
        } else if (phase === 'caught') {
          resultBtns = drawResultCard(ctx, width, height, {
            title: '🚨 被追捕者抓现行!',
            scoreText: `推进 ${pct}%`,
            badge: `被 ${hunterInfo.name} 拍飞`,
            subtitle: '听见警报立刻松手，小心后半程假回头!',
            img: assets.getHunter(curHunterId),
            accent: '#FF595E',
            btnLabel: '不服再来!',
          });
        } else {
          resultBtns = drawResultCard(ctx, width, height, {
            title: '⏱ 30秒时间到!',
            scoreText: `推进 ${pct}%`,
            badge: '差一点就冲线啦!',
            subtitle: '绿灯大胆按住冲，30秒内冲破终点线!',
            img: assets.getEggy(selectedEggy, 'sit'),
            accent: '#FFD43B',
            btnLabel: '再来一局',
          });
        }
      }
    },
  };
}
