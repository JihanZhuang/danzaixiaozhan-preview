/**
 * 《绝壁跷跷板：离谱载具悬崖急刹》
 * Full 2.5D side-view 1,000m vertical sheer cliff perspective!
 * 4 absurd blind-box vehicles (8-tier Malatang delivery e-scooter, Sunglasses Orange Cat
 * shopping cart, Watermelon farm trike, Exotic Supercar) + real Italian-Job cliff-edge
 * teetering physics (center-of-gravity suspense!) + hilarious abyss plunge & late parachute!
 */
import {
  roundRectPath, fillFittedText, drawBadge, createJuice,
} from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const VEHICLES = [
  {
    id: 'scooter',
    name: '🛵 8层麻辣烫外卖电驴',
    tag: '后座8层餐箱疯狂前倾 · 刹车靠祈祷!',
    speed: 255,
    decel: 250,
    len: 74,
    fallJoke: '外卖小哥拉出降落伞：顾客您好，麻辣烫变成海鲜味啦！',
    teeterWin: '8层餐箱悬在半空纹丝不动！顾客直接打赏 888 元！',
  },
  {
    id: 'cart',
    name: '🛒 墨镜大橘猫失控购物车',
    tag: '万向轮丝滑打滑 · 大橘抓紧扶手喵!',
    speed: 272,
    decel: 215,
    len: 78,
    fallJoke: '大橘猫淡定打开粉色小降落伞，顺便在空中舔了口毛！',
    teeterWin: '大橘一个后仰压住重心！稳坐超市飙车之王宝座！',
  },
  {
    id: 'trike',
    name: '🚜 满载大西瓜村口三轮车',
    tag: '一车大西瓜惯性拉满 · 刹晚瓜全飞海里!',
    speed: 262,
    decel: 228,
    len: 92,
    fallJoke: '一车大西瓜噗通全砸进太平洋，海豚连夜开起吃瓜大会！',
    teeterWin: '前轮已经探出万丈深渊，车斗里一颗西瓜都没掉！',
  },
  {
    id: 'supercar',
    name: '🏎️ 200码超跑悬崖漂移',
    tag: '极速狂飙冲向悬崖 · 挑战 0.1mm 极限!',
    speed: 318,
    decel: 285,
    len: 96,
    fallJoke: '喜提价值五千万海底潜水艇！鱼群围着超跑疯狂拍照！',
    teeterWin: '车头悬空一半稳稳压住！物理老师连夜撕掉力学课本！',
  },
];

export function createSupercarBrakeCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'tire_screech', 'car_crash', 'splash_spill', 'jade_jackpot',
    'slowmo_whoosh', 'ouch_bonk', 'clock_tick', 'base:heartbeat', 'base:boing', 'base:click',
  ]);
  const juice = createJuice();

  let t = 0;
  let roundNum = 0;
  let veh = VEHICLES[0];
  let phase = 'driving'; // 'driving' | 'braking' | 'teeter' | 'falling' | 'result'
  let phaseT = 0;

  // World coordinates: cliff edge is at worldX = 0; vehicle approaches from negative X (-560 -> 0)
  // frontX = pos + veh.len * 0.5 (frontX > 0 means overhanging the cliff!)
  let frontX = -520;
  let speed = 260;
  let decel = 240;
  let worldScroll = 0;
  let pitch = 0; // radians (+ = nose tipping down into abyss!)
  let cargoLean = 0; // inertial forward whip of Malatang boxes / watermelons!
  let teeterOverhangPct = 0;
  let teeterWillFall = false;
  let lastBeepMark = 99;
  let heartbeatTimer = 0;

  // Plunge kinematics
  let fallX = 0;
  let fallY = 0;
  let fallVx = 0;
  let fallVy = 0;
  let fallRot = 0;
  let parachuteOpen = false;
  let splashDone = false;

  let bestOverhang = null;
  let streak = 0;
  let outcome = null;

  const smoke = [];
  const sparks = [];
  const rocks = [];
  const splashes = [];
  const looseCargo = [];

  function startRound() {
    roundNum++;
    veh = VEHICLES[(roundNum - 1) % VEHICLES.length];
    phase = 'driving';
    phaseT = 0;
    frontX = isFeed ? -205 : (-215 - Math.random() * 25);
    speed = isFeed ? veh.speed * 0.56 : veh.speed * (0.58 + Math.min(0.24, (roundNum - 1) * 0.04));
    decel = veh.decel * (0.52 + Math.random() * 0.08);
    worldScroll = 0;
    pitch = 0;
    cargoLean = 0;
    teeterOverhangPct = 0;
    teeterWillFall = false;
    lastBeepMark = 99;
    heartbeatTimer = 0;
    fallX = 0;
    fallY = 0;
    fallVx = 0;
    fallVy = 0;
    fallRot = 0;
    parachuteOpen = false;
    splashDone = false;
    outcome = null;
    smoke.length = 0;
    sparks.length = 0;
    rocks.length = 0;
    splashes.length = 0;
    looseCargo.length = 0;
  }

  function emitSmoke(x, y, n = 2) {
    for (let i = 0; i < n; i++) {
      if (smoke.length >= 42) break;
      smoke.push({ x, y, vx: -40 - Math.random() * 60, vy: -12 - Math.random() * 26, r: 6 + Math.random() * 7, life: 0.48, maxLife: 0.48 });
    }
  }

  function emitSparks(x, y, n = 3) {
    for (let i = 0; i < n; i++) {
      if (sparks.length >= 34) break;
      sparks.push({ x, y, vx: -70 - Math.random() * 110, vy: -25 - Math.random() * 65, life: 0.28, col: i % 2 === 0 ? '#FEF08A' : '#FB923C' });
    }
  }

  function emitRocks(x, y, n = 8) {
    for (let i = 0; i < n; i++) {
      if (rocks.length >= 40) break;
      rocks.push({ x: x + (Math.random() - 0.3) * 20, y: y + Math.random() * 10, vx: 18 + Math.random() * 55, vy: 15 + Math.random() * 45, r: 2.5 + Math.random() * 4, col: i % 2 === 0 ? '#78716C' : '#A8A29E', life: 1.4 });
    }
  }

  function emitSplash(x, y) {
    for (let i = 0; i < 32; i++) {
      const a = -Math.PI * (0.12 + Math.random() * 0.76);
      const spd = 80 + Math.random() * 190;
      splashes.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: 3.5 + Math.random() * 6.5, col: i % 2 === 0 ? '#FFFFFF' : '#BAE6FD', life: 0.9 + Math.random() * 0.4 });
    }
  }

  function beginFall(startSpeed, layout) {
    phase = 'falling';
    phaseT = 0;
    fallX = layout ? layout.cliffX + Math.max(8, frontX - veh.len * 0.35) : 250;
    fallY = layout ? layout.roadY - 18 : 340;
    fallVx = Math.max(68, startSpeed * 0.42);
    fallVy = -32;
    fallRot = Math.max(0.25, pitch);
    parachuteOpen = false;
    splashDone = false;
    audio.play('car_crash', 0.84, 1.06);
    juice.punch(10, 1, 0, 0.02);
    if (layout) {
      emitRocks(layout.cliffX, layout.roadY, 16);
      // Scatter flying watermelons / food boxes off the cliff!
      const count = veh.id === 'trike' ? 7 : veh.id === 'scooter' ? 6 : 3;
      for (let i = 0; i < count; i++) {
        looseCargo.push({
          x: fallX + (Math.random() - 0.5) * 24,
          y: fallY - 14 - i * 6,
          vx: fallVx + 25 + Math.random() * 80,
          vy: -80 - Math.random() * 120,
          rot: Math.random() * 6,
          vrot: (Math.random() - 0.5) * 14,
          kind: veh.id === 'trike' ? 'melon' : veh.id === 'scooter' ? 'box' : 'debris',
          life: 2.0,
        });
      }
    }
  }

  function finalizeResult(fell) {
    phase = 'result';
    phaseT = 0;

    if (fell) {
      streak = 0;
      outcome = {
        kind: 'fall',
        headline: '🌊 失重坠崖！连人带货飞进太平洋！',
        bigValue: '坠崖 1000 米',
        sub: veh.fallJoke,
        bg: 'rgba(127, 29, 29, 0.95)',
        border: '#F87171',
        valCol: '#FEF08A',
      };
      return;
    }

    if (frontX > 0) {
      // Survived the cliff-edge teeter overhang! THE ULTIMATE FLEX!!
      const pct = Math.min(48, Math.max(4, Math.round((frontX / veh.len) * 100)));
      streak++;
      if (!isFeed && (bestOverhang === null || pct > bestOverhang)) bestOverhang = pct;
      audio.play('jade_jackpot', 0.94, 1.06);
      outcome = {
        kind: 'god',
        headline: `🏆 绝壁封神！车身悬空 ${pct}% 居然没掉！`,
        bigValue: `悬空 ${pct}% 绝命稳住!`,
        sub: veh.teeterWin,
        bg: 'rgba(15, 23, 42, 0.96)',
        border: '#FACC15',
        valCol: '#FEF08A',
      };
    } else {
      const gapMm = Math.max(0.2, Number((Math.abs(frontX) * 0.45).toFixed(1)));
      if (gapMm <= 12) {
        streak++;
        if (!isFeed && bestOverhang === null) bestOverhang = 1;
        audio.play('jade_jackpot', 0.80, 1.02);
        outcome = {
          kind: 'pro',
          headline: '🔥 差半厘米就翘头悬空！心跳爆表！',
          bigValue: `距崖边 ${gapMm} mm`,
          sub: '再晚 0.03 秒就能解锁「悬崖跷跷板」极限悬空神迹！',
          bg: 'rgba(6, 78, 59, 0.95)',
          border: '#34D399',
          valCol: '#A7F3D0',
        };
      } else {
        streak = 0;
        audio.play('ouch_bonk', 0.72, 1.04);
        outcome = {
          kind: 'safe',
          headline: '🐢 刹太早啦！离悬崖还差一截呢！',
          bigValue: `距崖边 ${Math.round(gapMm)} mm`,
          sub: '胆子再大一点！冲到车身悬空一半才够刺激！',
          bg: 'rgba(30, 58, 138, 0.94)',
          border: '#60A5FA',
          valCol: '#DBEAFE',
        };
      }
    }
  }

  function triggerTap() {
    audio.unlock();
    if (phase === 'driving') {
      phase = 'braking';
      phaseT = 0;
      audio.play('tire_screech', 0.88, veh.id === 'cart' ? 1.25 : 1.0);
      juice.punch(5, 0, 1, 0);
      return true;
    }
    if (phase === 'result' && phaseT >= 0.42) {
      audio.play('base:click', 0.58, 1.12);
      startRound();
      return true;
    }
    return false;
  }

  function update(dt, layout) {
    const step = Math.min(dt, 0.05);
    t += step;
    juice.update(step);

    // Update particles
    for (let i = smoke.length - 1; i >= 0; i--) {
      const s = smoke[i];
      s.x += s.vx * step; s.y += s.vy * step; s.r += 18 * step; s.life -= step;
      if (s.life <= 0) smoke.splice(i, 1);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx * step; sp.y += sp.vy * step; sp.vy += 260 * step; sp.life -= step;
      if (sp.life <= 0) sparks.splice(i, 1);
    }
    for (let i = rocks.length - 1; i >= 0; i--) {
      const r = rocks[i];
      r.x += r.vx * step; r.y += r.vy * step; r.vy += 520 * step; r.life -= step;
      if (r.life <= 0) rocks.splice(i, 1);
    }
    for (let i = splashes.length - 1; i >= 0; i--) {
      const d = splashes[i];
      d.x += d.vx * step; d.y += d.vy * step; d.vy += 380 * step; d.life -= step;
      if (d.life <= 0) splashes.splice(i, 1);
    }
    for (let i = looseCargo.length - 1; i >= 0; i--) {
      const c = looseCargo[i];
      c.x += c.vx * step; c.y += c.vy * step; c.vy += 460 * step; c.rot += c.vrot * step; c.life -= step;
      if (c.life <= 0) looseCargo.splice(i, 1);
    }

    if (phase === 'driving') {
      frontX += speed * step;
      worldScroll += speed * step;
      cargoLean += (-0.06 - cargoLean) * Math.min(1, step * 8);

      if (!isFeed) {
        const mark = frontX > -90 ? 1 : frontX > -190 ? 2 : frontX > -310 ? 3 : 99;
        if (mark < lastBeepMark) {
          lastBeepMark = mark;
          audio.play('clock_tick', 0.42, 0.95 + (4 - mark) * 0.16);
        }
      }

      if (frontX > veh.len * 0.56) {
        if (isFeed) startRound();
        else beginFall(speed, layout);
      }
    } else if (phase === 'braking') {
      phaseT += step;
      speed = Math.max(0, speed - decel * step);
      frontX += speed * step;
      worldScroll += speed * step;
      // Violent inertial lean forward of Malatang boxes / cargo under hard braking!
      cargoLean += (0.48 - cargoLean) * Math.min(1, step * 10);

      if (layout && speed > 22) {
        const vx = layout.cliffX + frontX - veh.len * 0.5;
        if (Math.random() < 0.78) {
          emitSmoke(vx - veh.len * 0.28, layout.roadY - 2, 1);
          if (speed > 75) emitSparks(vx + veh.len * 0.25, layout.roadY - 2, 1);
        }
      }

      if (frontX > veh.len * 0.54) {
        beginFall(Math.max(95, speed), layout);
      } else if (speed <= 1.2) {
        speed = 0;
        if (frontX > 2) {
          // ENTER CLIFF-EDGE TEETERING CLIMAX (`悬崖跷跷板!!`)
          phase = 'teeter';
          phaseT = 0;
          teeterOverhangPct = Math.round((frontX / veh.len) * 100);
          teeterWillFall = frontX > veh.len * 0.455; // Over 45.5% overhang -> tips into abyss!
          heartbeatTimer = 0;
          audio.play('base:heartbeat', 0.85, 1.0);
          if (layout) emitRocks(layout.cliffX, layout.roadY, 10);
        } else {
          pitch = 0;
          finalizeResult(false);
        }
      }
    } else if (phase === 'teeter') {
      phaseT += step;
      heartbeatTimer += step;
      if (heartbeatTimer >= 0.34) {
        heartbeatTimer = 0;
        audio.play('base:heartbeat', 0.82, 1.12);
        if (layout) emitRocks(layout.cliffX, layout.roadY, 4);
      }

      const prog = Math.min(1, phaseT / 0.96);
      if (teeterWillFall) {
        // Rocks dangerously -> tips forward past point of no return!
        pitch = 0.24 + Math.sin(phaseT * 13) * 0.08 + prog * prog * 0.55;
        cargoLean = 0.55 + prog * 0.4;
        if (phaseT >= 0.92) {
          beginFall(65, layout);
        }
      } else {
        // Heart-stopping teeter wobble -> miraculously slams rear back down onto solid cliff!
        if (prog < 0.72) {
          const wob = Math.sin(phaseT * 14) * (1 - prog * 0.3);
          pitch = 0.22 + wob * 0.14;
          cargoLean = 0.42 + wob * 0.22;
        } else {
          const snap = (prog - 0.72) / 0.28;
          pitch = 0.22 * (1 - snap);
          cargoLean = 0.42 * (1 - snap);
        }
        if (phaseT >= 0.96) {
          pitch = 0;
          cargoLean = 0;
          juice.punch(7, 0, 1, 0);
          if (layout) juice.burst(layout.cliffX, layout.roadY - 24, 38, ['#FACC15', '#34D399', '#FFFFFF', '#38BDF8'], 240, 5.5);
          finalizeResult(false);
        }
      }
    } else if (phase === 'falling') {
      phaseT += step;
      if (!splashDone) {
        fallVy += (parachuteOpen ? 120 : 620) * step;
        fallX += fallVx * step;
        fallY += fallVy * step;
        fallRot += (parachuteOpen ? 0.4 : 4.2) * step;
        if (phaseT > 0.32 && !parachuteOpen) {
          parachuteOpen = true;
          audio.play('base:boing', 0.72, 1.18);
        }
        const seaY = layout ? layout.seaY : 610;
        if (fallY >= seaY) {
          splashDone = true;
          audio.play('splash_spill', 0.94, 0.92);
          juice.punch(10, 1, 0, 0);
          emitSplash(fallX, seaY);
        }
      }
      if (phaseT >= 1.55) {
        finalizeResult(true);
      }
    } else if (phase === 'result') {
      phaseT += step;
      cargoLean *= 0.92;
    }
  }

  function drawVehicle(ctx, x, y, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    if (veh.id === 'scooter') {
      // 🛵 Delivery E-Scooter + 8-tier swaying Malatang Food Box Tower!
      // Wheels
      ctx.fillStyle = '#0F172A';
      ctx.beginPath(); ctx.arc(-22, -10, 10, 0, Math.PI * 2); ctx.arc(22, -10, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath(); ctx.arc(-22, -10, 4.5, 0, Math.PI * 2); ctx.arc(22, -10, 4.5, 0, Math.PI * 2); ctx.fill();
      // Yellow Meituan/Delivery scooter frame
      ctx.fillStyle = '#FACC15';
      roundRectPath(ctx, -28, -26, 46, 13, 6); ctx.fill();
      ctx.strokeStyle = '#92400E'; ctx.lineWidth = 1.6; ctx.stroke();
      // Front shield + handlebar
      ctx.fillStyle = '#EAB308';
      ctx.beginPath(); ctx.moveTo(14, -14); ctx.lineTo(24, -44); ctx.lineTo(14, -44); ctx.lineTo(6, -16); ctx.closePath(); ctx.fill();
      // Headlight
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath(); ctx.arc(23, -38, 4.5, 0, Math.PI * 2); ctx.fill();
      // Helmeted rider leaning back in panic!
      ctx.fillStyle = '#2563EB';
      roundRectPath(ctx, -4, -44, 14, 20, 6); ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath(); ctx.arc(4, -52, 9.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1E293B';
      roundRectPath(ctx, 6, -56, 8, 6, 2); ctx.fill();
      // 8-TIER TOWER OF MALATANG BOXES whipping forward with cargoLean!
      ctx.save();
      ctx.translate(-22, -26);
      for (let b = 0; b < 8; b++) {
        ctx.rotate(cargoLean * 0.095);
        ctx.fillStyle = b % 2 === 0 ? '#F97316' : '#FEF08A';
        roundRectPath(ctx, -12, -9, 24, 9, 2.5);
        ctx.fill();
        ctx.strokeStyle = '#9A3412';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.translate(0, -8.5);
      }
      ctx.restore();
    } else if (veh.id === 'cart') {
      // 🛒 Runaway Shopping Cart + Cool Sunglasses Orange Cat!
      // Tiny spinning caster wheels
      ctx.fillStyle = '#0F172A';
      ctx.beginPath(); ctx.arc(-20, -6, 6, 0, Math.PI * 2); ctx.arc(22, -6, 6, 0, Math.PI * 2); ctx.fill();
      // Metal cart chassis & basket
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-26, -12); ctx.lineTo(26, -12);
      ctx.moveTo(-24, -12); ctx.lineTo(-30, -48); ctx.lineTo(-38, -48); // push handle
      ctx.stroke();
      // Wire mesh trapezoid basket
      ctx.fillStyle = 'rgba(226, 232, 240, 0.34)';
      ctx.beginPath();
      ctx.moveTo(-24, -18); ctx.lineTo(24, -18); ctx.lineTo(34, -44); ctx.lineTo(-26, -44);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0'; ctx.lineWidth = 2.2; ctx.stroke();
      // Fat Sunglasses Orange Cat riding inside!
      ctx.save();
      ctx.translate(2, -32);
      ctx.rotate(cargoLean * 0.35);
      ctx.fillStyle = '#FB923C';
      ctx.beginPath(); ctx.ellipse(0, 0, 17, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(4, -16, 13, 0, Math.PI * 2); ctx.fill();
      // Cat ears
      ctx.beginPath();
      ctx.moveTo(-6, -24); ctx.lineTo(-2, -35); ctx.lineTo(4, -26);
      ctx.moveTo(6, -26); ctx.lineTo(13, -35); ctx.lineTo(15, -22);
      ctx.fill();
      // Cool black sunglasses!
      ctx.fillStyle = '#0F172A';
      roundRectPath(ctx, 2, -21, 14, 6, 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(4, -19.5, 4, 1.6);
      ctx.restore();
    } else if (veh.id === 'trike') {
      // 🚜 Village Farm Trike overflowing with striped green Watermelons!
      ctx.fillStyle = '#0F172A';
      ctx.beginPath(); ctx.arc(-26, -11, 11, 0, Math.PI * 2); ctx.arc(30, -10, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath(); ctx.arc(-26, -11, 4.5, 0, Math.PI * 2); ctx.arc(30, -10, 4, 0, Math.PI * 2); ctx.fill();
      // Blue vintage cargo bed + cab
      ctx.fillStyle = '#0284C7';
      roundRectPath(ctx, -42, -32, 54, 18, 4); ctx.fill();
      ctx.fillStyle = '#DC2626';
      roundRectPath(ctx, 12, -46, 26, 32, 6); ctx.fill();
      ctx.fillStyle = '#BAE6FD';
      roundRectPath(ctx, 22, -42, 13, 13, 3); ctx.fill();
      // Pile of 6 bright striped watermelons shifting forward with inertia!
      const melons = [
        [-32, -36], [-18, -36], [-4, -36],
        [-25, -47], [-11, -47], [-18, -58],
      ];
      for (const [mx, my] of melons) {
        const shift = cargoLean * 14 * ((-my - 30) / 28);
        ctx.fillStyle = '#16A34A';
        ctx.beginPath(); ctx.arc(mx + shift, my, 8.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#14532D'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(mx + shift, my, 6, -0.7, 0.7); ctx.stroke();
      }
    } else {
      // 🏎️ Side-Profile Sculpted Crimson Exotic Supercar!
      ctx.fillStyle = '#0F172A';
      ctx.beginPath(); ctx.arc(-27, -10, 10.5, 0, Math.PI * 2); ctx.arc(28, -10, 10.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath(); ctx.arc(-27, -10, 4.5, 0, Math.PI * 2); ctx.arc(28, -10, 4.5, 0, Math.PI * 2); ctx.fill();
      // Aerodynamic wedge body
      const cg = ctx.createLinearGradient(-46, -34, 46, -8);
      cg.addColorStop(0, '#FF4D6D');
      cg.addColorStop(0.55, '#E11D48');
      cg.addColorStop(1, '#9F1239');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(-45, -14);
      ctx.lineTo(-42, -26);
      ctx.lineTo(-14, -36);
      ctx.lineTo(14, -34);
      ctx.lineTo(46, -20);
      ctx.lineTo(46, -12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // Tinted sleek cockpit window
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(-12, -33); ctx.lineTo(11, -31); ctx.lineTo(22, -23); ctx.lineTo(-16, -23);
      ctx.closePath();
      ctx.fill();
      // GT Rear wing
      ctx.fillStyle = '#111827';
      ctx.fillRect(-48, -32, 14, 4);
      ctx.fillRect(-42, -28, 3, 6);
      // Glowing brake taillight!
      if (phase === 'braking' || phase === 'teeter') {
        ctx.fillStyle = '#FF0033';
        ctx.beginPath(); ctx.arc(-44, -20, 6, 0, Math.PI * 2); ctx.fill();
      }
    }

    ctx.restore();
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const cliffX = Math.round(w * 0.62);
    const roadY = Math.round(safe.top + (safe.bottom - safe.top) * 0.45);
    const seaY = Math.round(safe.bottom - 94);
    const layout = { cx, cliffX, roadY, seaY };

    // 1. Vibrant Coastal Sky + Distant Sun + Drifting Clouds
    const skyG = ctx.createLinearGradient(0, 0, 0, seaY);
    skyG.addColorStop(0, '#0284C7');
    skyG.addColorStop(0.45, '#38BDF8');
    skyG.addColorStop(0.82, '#BAE6FD');
    skyG.addColorStop(1, '#FEF9C3');
    ctx.fillStyle = skyG;
    ctx.fillRect(0, 0, w, h);

    // Radiant Sun over the Abyss
    ctx.fillStyle = 'rgba(254, 240, 138, 0.55)';
    ctx.beginPath(); ctx.arc(w * 0.82, safe.top + 88, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath(); ctx.arc(w * 0.82, safe.top + 88, 25, 0, Math.PI * 2); ctx.fill();

    // Soft clouds drifting halfway down the 1,000m sheer cliff drop (conveys MASSIVE height!)
    for (let c = 0; c < 4; c++) {
      const clX = ((c * 115 + t * 14) % (w + 120)) - 60;
      const clY = c < 2 ? (safe.top + 96 + c * 42) : (roadY + 78 + (c - 2) * 58);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
      ctx.beginPath();
      ctx.ellipse(clX, clY, 44, 14, 0, 0, Math.PI * 2);
      ctx.ellipse(clX + 18, clY - 6, 26, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soaring seagulls in the abyss
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 2;
    for (let g = 0; g < 2; g++) {
      const gx = cliffX + 26 + ((t * 22 + g * 58) % (w - cliffX));
      const gy = roadY + 46 + g * 54 + Math.sin(t * 4 + g) * 5;
      const fl = Math.sin(t * 7 + g * 2) * 4;
      ctx.beginPath();
      ctx.moveTo(gx - 8, gy + fl); ctx.quadraticCurveTo(gx - 3, gy - 4, gx, gy);
      ctx.quadraticCurveTo(gx + 3, gy - 4, gx + 8, gy + fl);
      ctx.stroke();
    }

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 2. Deep Turquoise Pacific Ocean at Bottom of 1,000m Abyss!
    const seaG = ctx.createLinearGradient(0, seaY, 0, h);
    seaG.addColorStop(0, '#0284C7');
    seaG.addColorStop(0.35, '#0369A1');
    seaG.addColorStop(1, '#0C4A6E');
    ctx.fillStyle = seaG;
    ctx.fillRect(0, seaY, w, h - seaY);
    // Animated frothy wave crest
    ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
    ctx.beginPath();
    ctx.moveTo(0, seaY + 4);
    for (let x = 0; x <= w + 20; x += 18) {
      ctx.lineTo(x, seaY - 3 + Math.sin(x * 0.08 + t * 4.2) * 3.5);
    }
    ctx.lineTo(w, seaY + 10);
    ctx.lineTo(0, seaY + 10);
    ctx.closePath();
    ctx.fill();

    // 3. Towering Sheer Layered Cliff Massif on the Left (`0 .. cliffX`)!
    const rockG = ctx.createLinearGradient(0, roadY, cliffX, h);
    rockG.addColorStop(0, '#78716C');
    rockG.addColorStop(0.45, '#57534E');
    rockG.addColorStop(1, '#292524');
    ctx.fillStyle = rockG;
    ctx.beginPath();
    ctx.moveTo(0, roadY);
    ctx.lineTo(cliffX + 6, roadY); // Dramatic overhanging cliff lip!
    ctx.lineTo(cliffX - 10, roadY + 44);
    ctx.lineTo(cliffX + 2, roadY + 115);
    ctx.lineTo(cliffX - 18, roadY + 195);
    ctx.lineTo(cliffX - 8, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Stratified cliff rock shadow facets & height ruler (`-500m`, `-1000m`)!
    ctx.fillStyle = 'rgba(28, 25, 23, 0.35)';
    ctx.beginPath();
    ctx.moveTo(cliffX - 12, roadY + 16);
    ctx.lineTo(cliffX - 38, roadY + 95);
    ctx.lineTo(cliffX - 24, roadY + 210);
    ctx.lineTo(cliffX - 8, h);
    ctx.lineTo(cliffX - 18, roadY + 195);
    ctx.lineTo(cliffX + 2, roadY + 115);
    ctx.lineTo(cliffX - 10, roadY + 44);
    ctx.closePath();
    ctx.fill();

    // Height depth indicator right along the sheer drop!
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(cliffX + 22, roadY + 10);
    ctx.lineTo(cliffX + 22, seaY - 8);
    ctx.stroke();
    ctx.setLineDash([]);
    fillFittedText(ctx, '↓ 万丈深渊 1000m', cliffX + 74, (roadY + seaY) * 0.5, 110, 11.2, {
      weight: 900,
      color: '#FFFFFF',
      strokeColor: '#0369A1',
      strokeWidth: 3,
    });

    // Asphalt highway top cap + lush green roadside strip + red-white warning curb
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, roadY - 4, cliffX + 4, 14);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(0, roadY - 2, cliffX - 8, 3);
    // Warning cliff sign post near edge
    ctx.fillStyle = '#475569';
    ctx.fillRect(cliffX - 22, roadY - 42, 4, 38);
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.moveTo(cliffX - 20, roadY - 58);
    ctx.lineTo(cliffX - 34, roadY - 36);
    ctx.lineTo(cliffX - 6, roadY - 36);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 2; ctx.stroke();
    fillFittedText(ctx, '!', cliffX - 20, roadY - 43, 12, 13, { weight: 900, color: '#FEF08A' });

    // Distance countdown paint ticks along road (`30M` -> `15M` -> `崖边`)
    for (const [d, lbl] of [[155, '30M'], [82, '15M'], [26, '崖边!']]) {
      const mx = cliffX - d;
      if (mx > 14) {
        ctx.fillStyle = d <= 30 ? '#F87171' : '#FDE047';
        ctx.fillRect(mx - 1.5, roadY + 12, 3, 10);
        fillFittedText(ctx, lbl, mx, roadY + 32, 44, 10.8, { weight: 900, color: d <= 30 ? '#FEF08A' : '#E2E8F0' });
      }
    }

    // 4. Vehicle Rendering (Driving / Braking / Teetering on Cliff / Falling with Parachute!)
    if (phase === 'falling') {
      if (!splashDone) {
        // Hilarious tiny pink emergency parachute popping open too late!
        if (parachuteOpen) {
          ctx.save();
          ctx.translate(fallX, fallY);
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-22, -46); ctx.lineTo(-4, -12);
          ctx.moveTo(22, -46); ctx.lineTo(4, -12);
          ctx.moveTo(0, -48); ctx.lineTo(0, -12);
          ctx.stroke();
          ctx.fillStyle = '#F472B6';
          ctx.beginPath();
          ctx.arc(0, -46, 26, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 2; ctx.stroke();
          ctx.restore();
        }
        drawVehicle(ctx, fallX, fallY, fallRot);
      }
    } else if (!(phase === 'result' && outcome?.kind === 'fall')) {
      const vehCx = cliffX + frontX - veh.len * 0.5;
      // During teeter, pivot cleanly RIGHT AT THE CLIFF LIP `(cliffX, roadY - 4)`!
      if (phase === 'teeter') {
        ctx.save();
        ctx.translate(cliffX, roadY - 4);
        ctx.rotate(pitch);
        drawVehicle(ctx, vehCx - cliffX, 2, 0);
        ctx.restore();

        // Pulsing Heartbeat Suspense Badge directly above teetering vehicle!
        drawBadge(ctx, cliffX, roadY - 94, `😱 车身悬空 ${teeterOverhangPct}%！千万别翻下去!!`, {
          bg: 'rgba(185, 28, 28, 0.94)',
          color: '#FEF08A',
          border: '#FACC15',
          fontSize: 13.5,
          h: 30,
          padX: 12,
        });
      } else {
        drawVehicle(ctx, vehCx, roadY - 2, pitch);
      }
    }

    // 5. Particles: Tire Smoke, Brake Sparks, Crumbling Rocks, Flying Cargo & Ocean Splash!
    for (const s of smoke) {
      ctx.fillStyle = `rgba(241, 245, 249, ${Math.max(0, s.life / s.maxLife) * 0.78})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    for (const sp of sparks) {
      ctx.fillStyle = sp.col;
      ctx.fillRect(sp.x, sp.y, 4, 2.5);
    }
    for (const r of rocks) {
      ctx.fillStyle = r.col;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.fill();
    }
    for (const c of looseCargo) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      if (c.kind === 'melon') {
        ctx.fillStyle = '#16A34A'; ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI * 2); ctx.fill();
      } else if (c.kind === 'box') {
        ctx.fillStyle = '#F97316'; ctx.fillRect(-9, -4.5, 18, 9);
      } else {
        ctx.fillStyle = '#FACC15'; ctx.fillRect(-5, -3, 10, 6);
      }
      ctx.restore();
    }
    for (const d of splashes) {
      ctx.fillStyle = d.col;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
    }

    // Peripheral motion speed lines while hurtling toward the cliff!
    if (phase === 'driving' && speed > 180) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 6; i++) {
        const ly = safe.top + 88 + i * 52;
        const lx = w - ((t * 760 + i * 97) % (w + 80));
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 46, ly); ctx.stroke();
      }
    }

    juice.draw(ctx);
    ctx.restore();

    // 6. Vehicle Blind-Box Banner cleanly at top
    if (!isFeed && phase !== 'result') {
      drawBadge(ctx, cx, safe.top + 58, `${veh.name} · ${veh.tag}`, {
        bg: 'rgba(15, 23, 42, 0.88)',
        color: '#FEF08A',
        border: '#38BDF8',
        fontSize: 11.6,
        h: 27,
        padX: 11,
      });
    }

    // 7. Result Card neatly over lower ocean area (never blocks cliff or vehicle!)
    if (phase === 'result' && outcome) {
      const cardW = Math.min(w - 28, 342);
      const cardY = safe.bottom - 186;
      ctx.fillStyle = outcome.bg;
      roundRectPath(ctx, cx - cardW * 0.5, cardY, cardW, 114, 16);
      ctx.fill();
      ctx.strokeStyle = outcome.border;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      fillFittedText(ctx, outcome.headline, cx, cardY + 24, cardW - 20, 15.8, { weight: 900, color: '#FFFFFF' });
      fillFittedText(ctx, outcome.bigValue, cx, cardY + 60, cardW - 20, 32, {
        weight: 900,
        color: outcome.valCol,
        strokeColor: '#0F172A',
        strokeWidth: 4.5,
      });
      fillFittedText(ctx, outcome.sub, cx, cardY + 94, cardW - 20, 12, { weight: 800, color: '#F1F5F9' });
    }

    return layout;
  }

  startRound();

  return {
    audio,
    update,
    draw,
    triggerTap,
    reset() {
      roundNum = 0;
      streak = 0;
      startRound();
    },
    getState() {
      return { phase, phaseT, roundNum, bestOverhang, streak, veh, outcome };
    },
  };
}
