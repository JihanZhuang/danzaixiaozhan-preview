/**
 * 《喵主子捣乱 · 冰可乐 99.9%》
 * Studio Ghibli / Makoto Shinkai sunlit anime café counter + gleaming anime cola bottle +
 * expressive smirking Orange Cat peeking in with 5 hilarious chaos events:
 *   1) Mentos drop (fizzy rocket surge)
 *   2) Sunglasses Rubber Duck plop (bobs happily on foam!)
 *   3) Sneaky Paw Table-Slap (huge sloshing cola wave!)
 *   4) Giant Ice Block drop (instant splash displacement!)
 *   5) Evil Cat Fakeout (raises paw menacingly, smirks, drops NOTHING to bait jumpy players!)
 */
import { roundRectPath, fillFittedText, createJuice } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';
import { drawRefreshIcon } from '../../shared/onetap-icons.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const ROUNDS = [
  { id: 'mentos',  pourRate: 0.34, foamLag: 0.195, triggerAt: 0.28 },
  { id: 'duck',    pourRate: 0.36, foamLag: 0.150, triggerAt: 0.32 },
  { id: 'slap',    pourRate: 0.37, foamLag: 0.165, triggerAt: 0.34 },
  { id: 'fakeout', pourRate: 0.38, foamLag: 0.155, triggerAt: 0.30 },
  { id: 'ice',     pourRate: 0.40, foamLag: 0.148, triggerAt: 0.34 },
];

export function createPourFullCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'pour_fizz', 'splash_spill', 'jade_jackpot', 'slowmo_whoosh',
    'ouch_bonk', 'scale_beep', 'base:pop', 'base:rocket', 'base:boing', 'base:giggle', 'base:click',
  ]);
  const juice = createJuice();

  const bgImg = typeof Image !== 'undefined' ? new Image() : null;
  const bottleImg = typeof Image !== 'undefined' ? new Image() : null;
  const catImg = typeof Image !== 'undefined' ? new Image() : null;
  if (bgImg) bgImg.src = './assets/cafe_bg.jpg';
  if (bottleImg) bottleImg.src = './assets/cola_bottle.png';
  if (catImg) catImg.src = './assets/cat_peeking.png';

  let t = 0;
  let roundNum = 0;
  let mode = ROUNDS[0];
  let phase = 'pouring'; // 'pouring' | 'settling' | 'result'
  let phaseT = 0;

  let liquidLevel = 0.08;
  let foamThickness = 0.035;
  let residualSurge = 0;
  let streamTop = 0;
  let bottleLift = 0;
  let fizzTimer = 0;
  let lastBeepMark = 0;

  // Dynamic slosh wave physics inside glass!
  let slosh = 0;
  let sloshVel = 0;
  let glassShake = 0;

  // Mischievous Anime Orange Cat actor
  let catActive = false;
  let catT = 0;
  let propDropped = false;
  let propLanded = false;
  let propY = 0;
  let propVy = 0;
  let mentosFizz = false;
  let duckFloating = false;
  let fakeoutSmirk = false;
  let slapDone = false;

  // Volcano eruption & lens droplets
  let erupting = false;
  let eruptH = 0;

  let bestPct = 0;
  let outcome = null;

  const bubbles = [];
  const lensDrops = [];
  const droplets = [];
  const motes = [];
  const iceCubes = [
    { u: -0.34, rot: -0.25, sz: 22, phase: 0.2 },
    { u: 0.04, rot: 0.18, sz: 24, phase: 1.4 },
    { u: 0.34, rot: -0.14, sz: 20, phase: 2.7 },
  ];

  for (let i = 0; i < 16; i++) {
    droplets.push({ u: -0.76 + Math.random() * 1.52, v: 0.12 + Math.random() * 0.78, r: 1.5 + Math.random() * 2.2, vy: 0.008 + Math.random() * 0.014 });
  }
  for (let i = 0; i < 18; i++) {
    motes.push({ x: Math.random(), y: Math.random() * 0.75, r: 1.5 + Math.random() * 3.5, vx: 0.015 + Math.random() * 0.02, vy: -0.01 - Math.random() * 0.02, p: Math.random() * 6 });
  }

  function startRound() {
    roundNum++;
    mode = ROUNDS[(roundNum - 1) % ROUNDS.length];
    phase = 'pouring';
    phaseT = 0;
    liquidLevel = 0.07;
    foamThickness = 0.035;
    residualSurge = 0;
    streamTop = 0;
    bottleLift = 0;
    fizzTimer = 0;
    lastBeepMark = 0;
    slosh = 0;
    sloshVel = 0;
    glassShake = 0;
    catActive = false;
    catT = 0;
    propDropped = false;
    propLanded = false;
    propY = 0;
    propVy = 0;
    mentosFizz = false;
    duckFloating = false;
    fakeoutSmirk = false;
    slapDone = false;
    erupting = false;
    eruptH = 0;
    outcome = null;
    bubbles.length = 0;
    lensDrops.length = 0;
  }

  function splatterLens(w, h) {
    lensDrops.length = 0;
    for (let i = 0; i < 24; i++) {
      lensDrops.push({
        x: 24 + Math.random() * (w - 48),
        y: 60 + Math.random() * (h - 140),
        r: 6 + Math.random() * 13,
        vy: 14 + Math.random() * 28,
        col: i % 3 === 0 ? 'rgba(254, 243, 199, 0.76)' : 'rgba(92, 30, 10, 0.58)',
        streak: 0,
      });
    }
  }

  function finalizeResult(spilled, layout) {
    phase = 'result';
    phaseT = 0;
    const totalPct = Number(((liquidLevel + foamThickness) * 100).toFixed(1));

    if (spilled) {
      erupting = true;
      audio.play('base:rocket', 0.88, 1.04);
      audio.play('splash_spill', 0.92, 0.96);
      juice.punch(12, 1, 0, 0.02);
      if (layout) splatterLens(layout.w, layout.h);
      const spillTag = mode.id === 'duck' ? '鸭鸭溢出啦' : mode.id === 'slap' ? '被喵一掌拍翻' : '大橘立大功';
      outcome = { kind: 'spill', val: '喷屏!', tag: spillTag, col: '#F87171' };
      return;
    }

    if (!isFeed && totalPct > bestPct) bestPct = totalPct;

    if (totalPct >= 97.2) {
      audio.play('jade_jackpot', 0.94, 1.08);
      outcome = { kind: 'god', val: `${Math.min(99.9, totalPct).toFixed(1)}%`, tag: '神级张力', col: '#FACC15' };
    } else if (totalPct >= 89.0) {
      audio.play('jade_jackpot', 0.78, 1.02);
      outcome = { kind: 'great', val: `${totalPct.toFixed(1)}%`, tag: '大橘气鼓鼓', col: '#34D399' };
    } else {
      audio.play('ouch_bonk', 0.74, 1.04);
      const tag = mode.id === 'fakeout' ? '被喵假动作骗了' : '停太早啦';
      outcome = { kind: 'ok', val: `${totalPct.toFixed(1)}%`, tag, col: '#93C5FD' };
    }
  }

  function triggerTap() {
    audio.unlock();
    if (phase === 'pouring') {
      phase = 'settling';
      phaseT = 0;
      streamTop = 0.01;
      const boost = mentosFizz ? 1.24 : 1.0;
      residualSurge = mode.foamLag * boost * (0.88 + Math.random() * 0.20);
      audio.play('base:click', 0.78, 1.24);
      audio.play('slowmo_whoosh', 0.60, 1.12);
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

    // Damped spring slosh physics!
    const sAcc = -46 * slosh - 4.2 * sloshVel;
    sloshVel += sAcc * step;
    slosh += sloshVel * step;
    if (glassShake > 0) glassShake = Math.max(0, glassShake - step * 3.5);

    for (const m of motes) {
      m.x += m.vx * step; m.y += m.vy * step;
      if (m.x > 1.05) m.x = -0.05;
      if (m.y < -0.05) m.y = 0.78;
    }
    for (const d of droplets) {
      d.v += d.vy * step;
      if (d.v > 0.92) { d.v = 0.1 + Math.random() * 0.2; d.u = -0.76 + Math.random() * 1.52; }
    }
    for (const ld of lensDrops) {
      ld.y += ld.vy * step;
      ld.streak = Math.min(36, ld.streak + ld.vy * step * 0.65);
    }

    const bChance = mentosFizz ? 0.98 : (phase === 'pouring' ? 0.88 : 0.44);
    if (bubbles.length < 95 && Math.random() < bChance) {
      bubbles.push({
        u: mentosFizz ? (0.18 + (Math.random() - 0.5) * 0.35) : ((Math.random() - 0.5) * 0.82),
        v: mentosFizz ? (0.04 + Math.random() * 0.08) : (Math.random() * Math.max(0.05, liquidLevel - 0.02)),
        r: (mentosFizz ? 2.4 : 1.5) + Math.random() * 3.2,
        vy: (mentosFizz ? 0.54 : 0.26) + Math.random() * 0.38,
      });
    }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      bubbles[i].v += bubbles[i].vy * step;
      if (bubbles[i].v >= liquidLevel) bubbles.splice(i, 1);
    }

    // MISCHIEVOUS ANIME ORANGE CAT TIMELINE (`0..0.42s` peek & lock on -> `0.42s` execute prank -> stay smirking!)
    if (catActive) {
      catT += step;
      if (catT >= 0.44 && !propDropped && layout) {
        propDropped = true;
        if (mode.id === 'slap') {
          slapDone = true;
          sloshVel = 24;
          glassShake = 1.0;
          foamThickness += 0.075;
          audio.play('ouch_bonk', 0.82, 1.24);
          juice.punch(7, 1, 0, 0);
        } else if (mode.id === 'fakeout') {
          fakeoutSmirk = true;
          audio.play('base:giggle', 0.72, 1.18);
        } else {
          propY = layout.rimY - 56;
          propVy = 65;
          audio.play('base:boing', 0.52, 1.32);
        }
      }
    }
    if (propDropped && !propLanded && mode.id !== 'slap' && mode.id !== 'fakeout' && layout) {
      const liqY = layout.glassBotY - Math.min(1, liquidLevel) * layout.glassH;
      propVy += 560 * step;
      propY += propVy * step;
      if (propY >= liqY) {
        propLanded = true;
        sloshVel = 18;
        audio.play('base:pop', 0.88, mode.id === 'duck' ? 1.45 : mode.id === 'ice' ? 0.82 : 1.25);
        juice.punch(5.5, 0, 1, 0);
        if (mode.id === 'ice') {
          liquidLevel += 0.14;
        } else if (mode.id === 'duck') {
          duckFloating = true;
          liquidLevel += 0.11;
          foamThickness += 0.03;
          audio.play('base:boing', 0.65, 1.5);
        } else {
          mentosFizz = true;
          foamThickness += 0.068;
        }
      }
    }

    if (erupting) eruptH = Math.min(480, eruptH + step * 1180);

    if (phase === 'pouring') {
      phaseT += step;
      fizzTimer += step;
      if (!isFeed && fizzTimer >= 0.48) {
        fizzTimer = 0;
        audio.play('pour_fizz', 0.54, 0.96 + liquidLevel * 0.35);
      }
      if (!catActive && liquidLevel >= mode.triggerAt) {
        catActive = true;
        catT = 0;
      }

      const mul = mentosFizz ? 1.34 : 1.0;
      liquidLevel += mode.pourRate * step;
      foamThickness = Math.min(0.32, foamThickness + mode.pourRate * 0.24 * mul * step);

      const total = liquidLevel + foamThickness;
      if (!isFeed) {
        const mk = total >= 0.85 ? 3 : total >= 0.70 ? 2 : total >= 0.56 ? 1 : 0;
        if (mk > lastBeepMark) { lastBeepMark = mk; audio.play('scale_beep', 0.32, 0.96 + mk * 0.15); }
      }
      if (total >= 1.005) {
        if (isFeed) startRound();
        else finalizeResult(true, layout);
      }
    } else if (phase === 'settling') {
      phaseT += step;
      bottleLift = Math.min(1, bottleLift + step * 4.2);
      if (streamTop < 1.0) streamTop = Math.min(1.0, streamTop + step * 3.8);

      const surge = residualSurge * Math.min(1, step * 3.0);
      residualSurge -= surge;
      liquidLevel += surge * 0.38;
      foamThickness += surge * 0.62;

      const total = liquidLevel + foamThickness;
      if (total > 1.002) {
        finalizeResult(true, layout);
      } else if (phaseT >= 0.88 && residualSurge < 0.004) {
        if (layout && total >= 0.972) {
          juice.burst(layout.cx, layout.rimY, 36, ['#FACC15', '#FEF08A', '#FFFFFF'], 220, 4.8);
        }
        finalizeResult(false, layout);
      }
    } else if (phase === 'result') {
      phaseT += step;
      bottleLift = Math.min(1, bottleLift + step * 3.5);
    }
  }

  function drawIceCube(ctx, x, y, sz, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const ig = ctx.createLinearGradient(-sz * 0.5, -sz * 0.5, sz * 0.5, sz * 0.5);
    ig.addColorStop(0, 'rgba(255,255,255,0.72)');
    ig.addColorStop(0.5, 'rgba(224,242,254,0.34)');
    ig.addColorStop(1, 'rgba(254,215,170,0.22)');
    ctx.fillStyle = ig;
    roundRectPath(ctx, -sz * 0.5, -sz * 0.5, sz, sz, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.86)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
  }

  function drawSunglassesDuck(ctx, x, y, sc = 1.0, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(sc, sc);
    // Plump sunny yellow rubber duck body
    ctx.fillStyle = '#FACC15';
    ctx.beginPath(); ctx.ellipse(0, 6, 18, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#CA8A04'; ctx.lineWidth = 1.6; ctx.stroke();
    // Duck head
    ctx.fillStyle = '#FDE047';
    ctx.beginPath(); ctx.arc(-6, -8, 11, 0, Math.PI * 2); ctx.fill();
    ctx.stroke();
    // Orange beak
    ctx.fillStyle = '#F97316';
    ctx.beginPath(); ctx.ellipse(-17, -6, 6, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    // Cool black sunglasses!
    ctx.fillStyle = '#0F172A';
    roundRectPath(ctx, -14, -13, 13, 6.5, 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(-12, -12, 4, 2);
    ctx.restore();
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const glassBotY = opts.glassBotY ?? (safe.bottom - 110);
    const glassH = Math.min(256, Math.max(194, h * 0.34));
    const rimY = glassBotY - glassH;
    const topHalfW = Math.min(78, w * 0.21);
    const botHalfW = topHalfW * 0.72;
    const layout = { cx, rimY, glassBotY, glassH, topHalfW, botHalfW, w, h };

    // 1. MAKOTO SHINKAI / STUDIO GHIBLI SUNLIT ANIME CAFÉ COUNTER!
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const s = Math.max(w / bgImg.naturalWidth, h / bgImg.naturalHeight);
      const dw = bgImg.naturalWidth * s;
      const dh = bgImg.naturalHeight * s;
      ctx.drawImage(bgImg, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
    } else {
      ctx.fillStyle = '#3B2314';
      ctx.fillRect(0, 0, w, h);
    }

    // Dreamy floating golden sunbeam bokeh dust motes!
    for (const m of motes) {
      const a = 0.28 + Math.sin(t * 2.2 + m.p) * 0.22;
      ctx.fillStyle = `rgba(254, 249, 195, ${a.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2); ctx.fill();
    }

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 2. MISCHIEVOUS ANIME ORANGE CAT PEEKING UP FROM BEHIND THE WOODEN CAFÉ COUNTER!!
    if (catActive && catImg && catImg.complete && catImg.naturalWidth > 0) {
      const inFrac = clamp(catT / 0.36, 0, 1);
      const easeIn = 1 - Math.pow(1 - inFrac, 3);
      const cw = Math.min(208, w * 0.55);
      const ch = cw * (catImg.naturalHeight / catImg.naturalWidth);
      const slapLunge = (mode.id === 'slap' && catT > 0.36 && catT < 0.65) ? Math.sin(((catT - 0.36) / 0.29) * Math.PI) * 32 : 0;
      const recoilX = erupting ? Math.min(35, phaseT * 120) : 0;
      const catX = w - easeIn * (cw * 0.78) - slapLunge + recoilX;
      // Tuck lower chest cleanly behind diagonal counter edge `(0, 0.65*h) -> (w, 0.72*h)`!
      const catY = h * 0.725 - ch * 0.96 + Math.sin(t * 4.2) * 4;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, h * 0.725);
      ctx.lineTo(0, h * 0.645);
      ctx.closePath();
      ctx.clip();
      ctx.translate(catX + cw * 0.5, catY + ch * 0.5);
      ctx.rotate((erupting ? 0.14 : Math.sin(t * 3.4) * 0.04) - (slapLunge > 0 ? 0.08 : 0));
      ctx.drawImage(catImg, -cw * 0.5, -ch * 0.5, cw, ch);
      ctx.restore();

      // Tiny playful comic speech bubble when cat does a fakeout smirk!
      if (fakeoutSmirk && catT < 1.8) {
        ctx.save();
        roundRectPath(ctx, catX - 4, catY + 12, 70, 26, 13);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#EA580C'; ctx.lineWidth = 2; ctx.stroke();
        fillFittedText(ctx, '骗你的~', catX + 31, catY + 25, 58, 12.5, { weight: 900, color: '#EA580C' });
        ctx.restore();
      }
    }

    // Grounded warm glass shadow on oak counter
    const gOffX = Math.sin(t * 58) * glassShake * 7;
    ctx.fillStyle = 'rgba(28, 15, 7, 0.38)';
    ctx.beginPath(); ctx.ellipse(cx + 6 + gOffX, glassBotY + 6, botHalfW + 18, 12, 0, 0, Math.PI * 2); ctx.fill();

    // 3. SPARKLING ANIME GLASS COLA BOTTLE TILTING IN FROM UPPER-RIGHT!
    if (bottleImg && bottleImg.complete && bottleImg.naturalWidth > 0) {
      const bw = Math.min(188, w * 0.48);
      const bh = bw * (bottleImg.naturalHeight / bottleImg.naturalWidth);
      ctx.save();
      const mouthX = cx + 6 + bottleLift * 58;
      const mouthY = rimY - 68 - bottleLift * 44;
      ctx.translate(mouthX, mouthY);
      ctx.rotate(bottleLift * 0.55 + Math.sin(t * 5) * (phase === 'pouring' ? 0.015 : 0));
      // Open neck of anime_cola_bottle.png sits near bottom-left `(0.14*bw, 0.87*bh)`
      ctx.drawImage(bottleImg, -bw * 0.14, -bh * 0.87, bw, bh);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(gOffX, 0);

    const clipGlassPath = () => {
      ctx.beginPath();
      ctx.moveTo(cx - topHalfW, rimY);
      ctx.lineTo(cx + topHalfW, rimY);
      ctx.lineTo(cx + botHalfW, glassBotY);
      ctx.lineTo(cx - botHalfW, glassBotY);
      ctx.closePath();
    };

    clipGlassPath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fill();

    // 4. Glossy Caramel Cola Pour Stream from Bottle Mouth!
    const totalLvl = Math.min(1.06, liquidLevel + foamThickness);
    const topSurfY = glassBotY - Math.min(1.0, totalLvl) * glassH;
    if ((phase === 'pouring' || (phase === 'settling' && streamTop < 0.99)) && !erupting) {
      const s0 = rimY - 66 + streamTop * Math.max(0, topSurfY - (rimY - 66));
      const wobble = Math.sin(t * 36) * 1.4;
      ctx.fillStyle = '#3B1106';
      ctx.beginPath();
      ctx.moveTo(cx - 5.5, s0); ctx.lineTo(cx + 5.5, s0);
      ctx.lineTo(cx + 4.5 + wobble, topSurfY + 8); ctx.lineTo(cx - 4.5 + wobble, topSurfY + 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(254, 215, 170, 0.62)';
      ctx.fillRect(cx - 2.5, s0, 2, Math.max(0, topSurfY - s0));
    }

    // 5. Falling Cat Prank Prop (Mentos / Sunglasses Rubber Duck / Giant Ice)!
    if (propDropped && !propLanded && mode.id !== 'slap' && mode.id !== 'fakeout') {
      if (mode.id === 'ice') {
        drawIceCube(ctx, cx + 18, propY, 34, t * 4);
      } else if (mode.id === 'duck') {
        drawSunglassesDuck(ctx, cx + 16, propY, 1.0, Math.sin(t * 14) * 0.25);
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.ellipse(cx + 18, propY, 12, 7.5, 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 2; ctx.stroke();
      }
    }

    // 6. Clipped Backlit Ruby-Caramel Cola + Dynamic Slosh Waves + Ice + Mentos + Duck!
    ctx.save();
    clipGlassPath();
    ctx.clip();

    const liqY = glassBotY - Math.min(1.0, liquidLevel) * glassH;
    const foamY = glassBotY - Math.min(1.0, totalLvl) * glassH;

    const lg = ctx.createLinearGradient(cx - topHalfW, liqY, cx + topHalfW, glassBotY);
    lg.addColorStop(0, '#9A3412'); lg.addColorStop(0.22, '#431407'); lg.addColorStop(0.55, '#1F0802'); lg.addColorStop(0.84, '#431407'); lg.addColorStop(1, '#B45309');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(cx - topHalfW - 6, glassBotY + 6);
    ctx.lineTo(cx - topHalfW - 6, liqY - slosh * 12);
    ctx.lineTo(cx + topHalfW + 6, liqY + slosh * 12);
    ctx.lineTo(cx + topHalfW + 6, glassBotY + 6);
    ctx.closePath();
    ctx.fill();

    if (mentosFizz) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.ellipse(cx + 16, glassBotY - 18, 12, 7, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 2; ctx.stroke();
    }

    if (liquidLevel > 0.14) {
      const liqHalfW = botHalfW + (topHalfW - botHalfW) * Math.min(1, liquidLevel);
      for (const ic of iceCubes) {
        const bob = Math.sin(t * (phase === 'pouring' ? 7 : 2.6) + ic.phase) * (phase === 'pouring' ? 4 : 1.8);
        drawIceCube(ctx, cx + ic.u * (liqHalfW - 14), Math.min(glassBotY - 18, liqY + 15 + bob + ic.u * slosh * 8), ic.sz, ic.rot);
      }
      if (propLanded && mode.id === 'ice') {
        drawIceCube(ctx, cx + 14, Math.min(glassBotY - 26, liqY + 24), 34, 0.22);
      }
    }

    // Creamy fizzy cola foam head with dynamic slosh tilt!
    const fg = ctx.createLinearGradient(0, foamY - 10, 0, liqY + 8);
    fg.addColorStop(0, '#FFFBEB'); fg.addColorStop(0.65, '#FEF3C7'); fg.addColorStop(1, '#D97706');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(cx - topHalfW - 6, liqY + 4 - slosh * 12);
    ctx.lineTo(cx - topHalfW - 6, foamY - slosh * 14);
    for (let x = cx - topHalfW; x <= cx + topHalfW + 12; x += 12) {
      const u = (x - cx) / topHalfW;
      ctx.lineTo(x, foamY + u * slosh * 14 + Math.sin(x * 0.12 + t * 11) * (mentosFizz ? 4.0 : 1.8));
    }
    ctx.lineTo(cx + topHalfW + 6, liqY + 4 + slosh * 12);
    ctx.closePath(); ctx.fill();

    for (const b of bubbles) {
      const by = glassBotY - b.v * glassH;
      const halfAtV = botHalfW + (topHalfW - botHalfW) * b.v;
      ctx.fillStyle = 'rgba(254, 243, 199, 0.80)';
      ctx.beginPath(); ctx.arc(cx + b.u * (halfAtV - 7), by, b.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Cute Sunglasses Duck happily bobbing right on top of the cola foam!!
    if (duckFloating && !erupting) {
      const dy = Math.max(rimY - 10, foamY - 2) + Math.sin(t * 5.2) * 3.5;
      drawSunglassesDuck(ctx, cx + 12 + slosh * 8, dy, 0.96, slosh * 0.18 + Math.sin(t * 4) * 0.08);
    }

    // 7. 3-Meter Turbulent Foaming Cola Volcano Geyser on Spill!
    if (erupting) {
      const gTop = Math.max(12, rimY - eruptH);
      const segs = 14;
      const gg = ctx.createLinearGradient(cx - 32, rimY, cx + 32, rimY);
      gg.addColorStop(0, 'rgba(255, 251, 235, 0.94)');
      gg.addColorStop(0.26, '#D97706');
      gg.addColorStop(0.5, '#7C2D12');
      gg.addColorStop(0.74, '#D97706');
      gg.addColorStop(1, 'rgba(255, 251, 235, 0.94)');
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.moveTo(cx - 26, rimY + 6);
      for (let i = 1; i <= segs; i++) {
        const f = i / segs;
        const y = rimY + 6 - f * (rimY + 6 - gTop);
        const wHalf = (26 - f * 12) + Math.sin(t * 28 + i * 1.4) * 4.5;
        ctx.lineTo(cx - wHalf, y);
      }
      for (let i = segs; i >= 0; i--) {
        const f = i / segs;
        const y = rimY + 6 - f * (rimY + 6 - gTop);
        const wHalf = (26 - f * 12) + Math.cos(t * 26 + i * 1.3) * 4.5;
        ctx.lineTo(cx + wHalf, y);
      }
      ctx.closePath(); ctx.fill();

      ctx.fillStyle = 'rgba(255, 251, 235, 0.95)';
      for (let p = -3; p <= 3; p++) {
        const jx = Math.sin(t * 18 + p * 2.1) * 6;
        const jy = Math.cos(t * 16 + p * 1.7) * 5;
        const pr = (22 - Math.abs(p) * 2.8) + Math.sin(t * 22 + p) * 2;
        ctx.beginPath();
        ctx.arc(cx + p * 16 + jx, gTop + 14 + Math.abs(p) * 7 + jy, Math.max(5, pr), 0, Math.PI * 2);
        ctx.fill();
      }
      for (let k = 0; k < 12; k++) {
        const side = k % 2 === 0 ? -1 : 1;
        const progD = ((t * 2.2 + k * 0.23) % 1);
        const sx = cx + side * (16 + progD * 78 + (k % 3) * 10);
        const sy = gTop + 18 + progD * progD * 140 - progD * 30;
        ctx.fillStyle = k % 3 === 0 ? 'rgba(254, 243, 199, 0.9)' : 'rgba(146, 64, 14, 0.72)';
        ctx.beginPath(); ctx.arc(sx, sy, 3.2 + (1 - progD) * 4.5, 0, Math.PI * 2); ctx.fill();
      }

      const spillH = Math.min(glassH * 0.78, phaseT * 260);
      ctx.fillStyle = 'rgba(254, 243, 199, 0.92)';
      roundRectPath(ctx, cx - topHalfW - 9, rimY, 12, spillH, 6); ctx.fill();
      roundRectPath(ctx, cx + topHalfW - 3, rimY, 12, spillH * 0.86, 6); ctx.fill();
    }

    // 8. Glossy Surface-Tension Convex Meniscus Dome (`94.5% -> 99.9%`!)
    if (!erupting && totalLvl >= 0.945 && totalLvl <= 1.002) {
      const domeH = Math.min(15, (totalLvl - 0.94) * 220);
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.moveTo(cx - topHalfW + 2, rimY);
      ctx.quadraticCurveTo(cx, rimY - domeH * 1.9, cx + topHalfW - 2, rimY);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.96)'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(cx - 24, rimY - domeH * 0.72); ctx.quadraticCurveTo(cx, rimY - domeH * 1.15, cx + 18, rimY - domeH * 0.78); ctx.stroke();
    }

    // 9. 3D Anime Crystal Glass Specular Glints, Elliptical Rim & Refractive Base!
    const baseG = ctx.createLinearGradient(cx - botHalfW, glassBotY - 12, cx + botHalfW, glassBotY);
    baseG.addColorStop(0, 'rgba(255, 255, 255, 0.44)');
    baseG.addColorStop(0.5, 'rgba(255, 255, 255, 0.16)');
    baseG.addColorStop(1, 'rgba(255, 255, 255, 0.40)');
    ctx.fillStyle = baseG;
    ctx.fillRect(cx - botHalfW + 2, glassBotY - 12, botHalfW * 2 - 4, 11);

    clipGlassPath();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.80)'; ctx.lineWidth = 2.6; ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.90)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(cx, rimY, topHalfW, 7.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.54)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, glassBotY, botHalfW, 5.5, 0, 0, Math.PI); ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)'; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - topHalfW + 12, rimY + 14); ctx.lineTo(cx - botHalfW + 10, glassBotY - 16); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(cx + topHalfW - 10, rimY + 18); ctx.lineTo(cx + botHalfW - 8, glassBotY - 18); ctx.stroke();

    for (const d of droplets) {
      const dy = rimY + d.v * glassH;
      const halfAtD = topHalfW + (botHalfW - topHalfW) * d.v;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.beginPath(); ctx.arc(cx + d.u * (halfAtD - 4), dy, d.r, 0, Math.PI * 2); ctx.fill();
    }

    ctx.strokeStyle = totalLvl > 0.80 ? 'rgba(248, 113, 113, 0.92)' : 'rgba(255, 255, 255, 0.58)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(cx - topHalfW - 10, rimY); ctx.lineTo(cx + topHalfW + 10, rimY); ctx.stroke();
    ctx.setLineDash([]);

    ctx.restore(); // end glassShake translate

    juice.draw(ctx);
    ctx.restore();

    // 10. Dripping Translucent Cola Droplets Splattered Across Phone Lens!
    if (lensDrops.length > 0) {
      for (const ld of lensDrops) {
        ctx.fillStyle = ld.col;
        if (ld.streak > 2) {
          roundRectPath(ctx, ld.x - ld.r * 0.40, ld.y - ld.streak, ld.r * 0.80, ld.streak, ld.r * 0.4);
          ctx.fill();
        }
        ctx.beginPath(); ctx.arc(ld.x, ld.y, ld.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.48)';
        ctx.beginPath(); ctx.arc(ld.x - ld.r * 0.26, ld.y - ld.r * 0.26, ld.r * 0.26, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 11. ULTRA-MINIMAL FLOATING PERCENTAGE / RESULT!
    if (phase === 'result' && outcome) {
      const topY = safe.top + 76;
      fillFittedText(ctx, outcome.val, cx, topY, w - 40, 50, {
        weight: 900,
        color: outcome.col,
        strokeColor: 'rgba(15, 23, 42, 0.72)',
        strokeWidth: 6,
      });
      fillFittedText(ctx, outcome.tag, cx, topY + 38, w - 40, 17, {
        weight: 900,
        color: '#FFFFFF',
        strokeColor: 'rgba(15, 23, 42, 0.68)',
        strokeWidth: 3.5,
      });
    } else {
      const livePct = Math.min(109.9, totalLvl * 100).toFixed(1);
      fillFittedText(ctx, `${livePct}%`, cx, safe.top + 78, 180, 44, {
        weight: 900,
        color: totalLvl >= 0.94 ? '#FACC15' : '#FFFFFF',
        strokeColor: 'rgba(28, 15, 7, 0.65)',
        strokeWidth: 5,
      });
    }

    const btnCy = opts.btnCy ?? (safe.bottom - 52);
    if (!isFeed) {
      if (phase === 'pouring') {
        ctx.save();
        ctx.shadowColor = 'rgba(220, 38, 38, 0.55)';
        ctx.shadowBlur = 20;
        ctx.fillStyle = '#DC2626';
        ctx.beginPath(); ctx.arc(cx, btnCy, 34, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.restore();
        fillFittedText(ctx, '停', cx, btnCy + 1, 40, 26, { weight: 900, color: '#FFFFFF' });
      } else if (phase === 'result' && phaseT >= 0.42) {
        ctx.save();
        ctx.shadowColor = 'rgba(16, 185, 129, 0.55)';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#10B981';
        ctx.beginPath(); ctx.arc(cx, btnCy, 32, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        drawRefreshIcon(ctx, cx, btnCy, 13, '#FFFFFF', 3.4);
      }
    }

    return layout;
  }

  startRound();

  return {
    audio,
    update,
    draw,
    triggerTap,
    reset() { roundNum = 0; startRound(); },
    getState() { return { phase, phaseT, roundNum, bestPct, outcome, mode: mode.id }; },
  };
}
