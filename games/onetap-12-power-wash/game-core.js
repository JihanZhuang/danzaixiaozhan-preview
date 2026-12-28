/**
 * 《一刀刮平 · 极度舒适强迫症》
 * Pure Douyin ASMR cleaning / paint-scraping satisfaction!
 * 4 lush tactile surfaces rotating every round:
 *   1) Thick Frosted Snow Window -> scrapes clean to reveal glowing Makoto Shinkai Twilight Sakura Skyline!
 *   2) Ancient Mud-Caked Gold Plaque -> turbo water-jet washes clean revealing radiant 24K Lucky Dragon-Cat!
 *   3) Swirling Pastel Impasto Paint -> gleaming spatula curls a thick 3D rainbow ribbon off a diamond prism!
 *   4) Billowing Cotton-Candy Shaving Foam -> golden squeegee sweeps glass crystal clear!
 * Tap ONCE -> Wide gleaming blade glides smoothly top-to-bottom curling a live growing 3D ribbon roll ->
 * Spotless 100.0% mirror sheen OR hilarious 98.9% "1 tiny wobbling speck left (强迫症犯了!)" tease!
 */
import { roundRectPath, fillFittedText, createJuice } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';
import { drawRefreshIcon } from '../../shared/onetap-icons.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const SURFACES = [
  { id: 'frost', name: '暴雪冰霜刮窗',   reveal: 'sakura', bladeCol: '#F59E0B', curlCols: ['#E0F2FE', '#FFFFFF', '#BAE6FD'] },
  { id: 'mud',   name: '冲净千年泥金板', reveal: 'gold',   bladeCol: '#0EA5E9', curlCols: ['#78350F', '#92400E', '#B45309'] },
  { id: 'paint', name: '彩虹厚涂一刮平', reveal: 'sakura', bladeCol: '#EC4899', curlCols: ['#F472B6', '#FACC15', '#38BDF8'] },
  { id: 'foam',  name: '绵密泡沫一扫净', reveal: 'gold',   bladeCol: '#8B5CF6', curlCols: ['#FDF2F8', '#FFFFFF', '#E0E7FF'] },
];

export function createPowerWashCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'scrape_glide', 'jade_jackpot', 'ouch_bonk', 'base:pop', 'base:firework', 'base:click',
  ]);
  const juice = createJuice();

  const sakuraImg = typeof Image !== 'undefined' ? new Image() : null;
  const goldImg = typeof Image !== 'undefined' ? new Image() : null;
  if (sakuraImg) sakuraImg.src = './assets/reveal_sakura.jpg';
  if (goldImg) goldImg.src = './assets/reveal_gold.jpg';

  let t = 0;
  let roundNum = 0;
  let surf = SURFACES[0];
  let phase = 'ready'; // 'ready' | 'scraping' | 'result'
  let phaseT = 0;

  let gaugePhase = 0;
  let steadyNorm = 0.5;
  let isSpotless = true;
  let bladeProg = 0; // 0 (top) -> 1.12 (slid cleanly off bottom!)
  let sheenProg = 0;
  let outcome = null;

  const messBlobs = [];
  const sparkles = [];
  const stubbornSpecks = [];

  function buildSurfaceMess() {
    messBlobs.length = 0;
    stubbornSpecks.length = 0;
    for (let i = 0; i < 64; i++) {
      messBlobs.push({
        x: Math.random(),
        y: Math.random(),
        rx: 0.08 + Math.random() * 0.16,
        ry: 0.04 + Math.random() * 0.09,
        rot: (Math.random() - 0.5) * 0.8,
        cIdx: i % 3,
      });
    }
    // 2 tiny cheeky specks prepared only if player misses the generous spotless window!
    stubbornSpecks.push(
      { x: 0.42 + Math.random() * 0.16, y: 0.44 + Math.random() * 0.12, r: 9 },
      { x: 0.54 + Math.random() * 0.14, y: 0.56 + Math.random() * 0.10, r: 6.5 },
    );
  }

  function startRound() {
    roundNum++;
    surf = SURFACES[(roundNum - 1) % SURFACES.length];
    phase = 'ready';
    phaseT = 0;
    gaugePhase = Math.random() * Math.PI;
    steadyNorm = 0.5;
    isSpotless = true;
    bladeProg = 0;
    sheenProg = 0;
    outcome = null;
    sparkles.length = 0;
    buildSurfaceMess();
  }

  function triggerTap() {
    audio.unlock();
    if (phase === 'ready') {
      phase = 'scraping';
      phaseT = 0;
      bladeProg = 0;
      // Generous 52% spotless window so it feels wildly rewarding, with cheeky 98.9% OCD tease outside!
      isSpotless = steadyNorm >= 0.48;
      audio.play('scrape_glide', 0.92, 1.0);
      setTimeout(() => { if (phase === 'scraping') audio.play('scrape_glide', 0.72, 1.15); }, 680);
      return true;
    }
    if (phase === 'result' && phaseT >= 0.42) {
      audio.play('base:click', 0.58, 1.15);
      startRound();
      return true;
    }
    return false;
  }

  function update(dt, layout) {
    const step = Math.min(dt, 0.05);
    t += step;
    juice.update(step);

    for (let i = sparkles.length - 1; i >= 0; i--) {
      const s = sparkles[i];
      s.life -= step;
      if (s.life <= 0) { sparkles.splice(i, 1); continue; }
      s.y -= 18 * step;
    }

    if (phase === 'ready') {
      phaseT += step;
      gaugePhase += (isFeed ? 2.1 : 2.8) * step;
      steadyNorm = 1 - Math.abs(((gaugePhase / Math.PI) % 2) - 1);
      if (isFeed && phaseT > 1.5) triggerTap();
    } else if (phase === 'scraping') {
      phaseT += step;
      const dur = 1.65;
      const frac = clamp(phaseT / dur, 0, 1);
      // Silky smooth velvet scrape ease!
      bladeProg = frac * 1.12;

      const w = layout ? layout.w : 390;
      const h = layout ? layout.h : 720;
      const by = bladeProg * h;
      if (Math.random() < 0.72 && by > 20 && by < h - 10) {
        sparkles.push({
          x: 24 + Math.random() * (w - 48),
          y: Math.max(16, by - 16 - Math.random() * 54),
          r: 4 + Math.random() * 7,
          life: 0.7 + Math.random() * 0.4,
        });
      }

      if (phaseT >= dur) {
        if (isFeed) {
          startRound();
          return;
        }
        phase = 'result';
        phaseT = 0;
        sheenProg = 0;
        if (isSpotless) {
          audio.play('jade_jackpot', 0.94, 1.08);
          setTimeout(() => audio.play('base:firework', 0.78, 1.06), 160);
          juice.burst(w * 0.5, h * 0.45, 44, ['#FEF08A', '#FFFFFF', '#67E8F9', '#F472B6'], 250, 4.6);
          outcome = { val: '100.0%', tag: '一刮到底 · 极度舒适', col: '#FACC15' };
        } else {
          audio.play('ouch_bonk', 0.80, 1.14);
          outcome = { val: '98.9%', tag: '强迫症犯了! 剩2点污渍', col: '#F87171' };
        }
      }
    } else if (phase === 'result') {
      phaseT += step;
      sheenProg = Math.min(1.4, sheenProg + step * 1.15);
    }
  }

  function drawCover(ctx, img, w, h) {
    if (!img || !img.complete || img.naturalWidth === 0) {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#312E81'); g.addColorStop(1, '#EC4899');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      return;
    }
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * s;
    const dh = img.naturalHeight * s;
    ctx.drawImage(img, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
  }

  function drawStar4(ctx, x, y, r, col, alpha) {
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.translate(x, y);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r * 0.26, -r * 0.26);
    ctx.lineTo(r, 0); ctx.lineTo(r * 0.26, r * 0.26);
    ctx.lineTo(0, r); ctx.lineTo(-r * 0.26, r * 0.26);
    ctx.lineTo(-r, 0); ctx.lineTo(-r * 0.26, -r * 0.26);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawMessOverlay(ctx, w, h, bladeY) {
    if (bladeY >= h) return;
    ctx.save();
    // Clip messy layer strictly BELOW the gliding razor-clean blade!
    ctx.beginPath();
    ctx.rect(0, Math.max(0, bladeY), w, h - Math.max(0, bladeY));
    ctx.clip();

    if (surf.id === 'frost') {
      const fg = ctx.createLinearGradient(0, 0, w, h);
      fg.addColorStop(0, 'rgba(224, 242, 254, 0.94)');
      fg.addColorStop(0.5, 'rgba(240, 249, 255, 0.96)');
      fg.addColorStop(1, 'rgba(186, 230, 253, 0.94)');
      ctx.fillStyle = fg; ctx.fillRect(0, 0, w, h);
      for (const b of messBlobs) {
        ctx.fillStyle = b.cIdx === 0 ? 'rgba(255,255,255,0.85)' : 'rgba(147,197,253,0.45)';
        ctx.beginPath();
        ctx.ellipse(b.x * w, b.y * h, b.rx * w, b.ry * h, b.rot, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (surf.id === 'mud') {
      const mg = ctx.createLinearGradient(0, 0, w, h);
      mg.addColorStop(0, '#57361E'); mg.addColorStop(0.5, '#432818'); mg.addColorStop(1, '#2D1A0E');
      ctx.fillStyle = mg; ctx.fillRect(0, 0, w, h);
      for (const b of messBlobs) {
        ctx.fillStyle = b.cIdx === 0 ? 'rgba(120, 74, 40, 0.65)' : b.cIdx === 1 ? 'rgba(42, 23, 12, 0.58)' : 'rgba(146, 94, 52, 0.45)';
        ctx.beginPath();
        ctx.ellipse(b.x * w, b.y * h, b.rx * w, b.ry * h, b.rot, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (surf.id === 'paint') {
      // Vibrant swirling pastel rainbow impasto paint stripes ready to be scraped flat!
      const cols = ['#FB7185', '#FBBF24', '#34D399', '#38BDF8', '#A78BFA', '#F472B6'];
      const bandH = h / 12;
      for (let i = 0; i < 13; i++) {
        ctx.fillStyle = cols[i % cols.length];
        ctx.beginPath();
        const y0 = i * bandH - 12;
        ctx.moveTo(0, y0);
        for (let x = 0; x <= w; x += 28) {
          ctx.lineTo(x, y0 + Math.sin(x * 0.025 + i * 1.1) * 16);
        }
        ctx.lineTo(w, y0 + bandH + 24);
        ctx.lineTo(0, y0 + bandH + 24);
        ctx.closePath(); ctx.fill();
      }
      // Glossy 3D wet paint ridges
      ctx.strokeStyle = 'rgba(255,255,255,0.42)'; ctx.lineWidth = 4;
      for (let i = 0; i < 12; i++) {
        const y0 = i * bandH + 8;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 28) {
          const y = y0 + Math.sin(x * 0.025 + i * 1.1) * 16;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else {
      // Pillowy pink-white shaving foam cloud blanket!
      ctx.fillStyle = '#FDF2F8'; ctx.fillRect(0, 0, w, h);
      for (const b of messBlobs) {
        ctx.fillStyle = b.cIdx === 0 ? '#FFFFFF' : b.cIdx === 1 ? '#FCE7F3' : '#E0F2FE';
        ctx.beginPath();
        ctx.arc(b.x * w, b.y * h, b.rx * w * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawBladeAndCurl(ctx, w, h, bladeY) {
    if (bladeY < -10 || bladeY > h + 70) return;

    // 1. LIVE GROWING 3D CURLED RIBBON ROLL OF SCRAPED PAINT / SNOW / FOAM RIGHT IN FRONT OF BLADE!!
    const rollR = 10 + clamp(bladeY / h, 0, 1) * 26;
    if (phase === 'scraping' && bladeY > 8) {
      const cCols = surf.curlCols;
      const rg = ctx.createLinearGradient(0, bladeY, 0, bladeY + rollR * 1.9);
      rg.addColorStop(0, cCols[0]);
      rg.addColorStop(0.5, cCols[1]);
      rg.addColorStop(1, cCols[2]);
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.28)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = rg;
      roundRectPath(ctx, 10, bladeY + 2, w - 20, rollR * 1.55, rollR * 0.78);
      ctx.fill();
      // Rolling glossy spiral highlight band across the scraped ribbon!
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      roundRectPath(ctx, 18, bladeY + 4 + ((t * 48) % Math.max(4, rollR * 0.7)), w - 36, Math.max(4, rollR * 0.28), 4);
      ctx.fill();
      ctx.restore();
    }

    // 2. SLEEK WIDE MIRROR-GOLD / TURBO WATER-JET SCRAPER BAR!
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.42)';
    ctx.shadowBlur = 16;
    const bg = ctx.createLinearGradient(0, bladeY - 24, 0, bladeY + 4);
    bg.addColorStop(0, '#F8FAFC');
    bg.addColorStop(0.45, '#CBD5E1');
    bg.addColorStop(1, '#475569');
    ctx.fillStyle = bg;
    roundRectPath(ctx, 6, bladeY - 22, w - 12, 24, 6);
    ctx.fill();
    // Colored turbo accent strip on scraper handle
    ctx.fillStyle = surf.bladeCol;
    roundRectPath(ctx, 14, bladeY - 17, w - 28, 9, 4.5);
    ctx.fill();
    // Razor bright contact edge
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(6, bladeY - 2, w - 12, 3);
    ctx.restore();
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const layout = { w, h };

    // 1. BREATHTAKING SPOTLESS ANIME MASTERPIECE UNDERNEATH!
    const revealImg = surf.reveal === 'gold' ? goldImg : sakuraImg;
    drawCover(ctx, revealImg, w, h);

    // Mirror sheen diagonal wipe on 100% spotless finish!
    if (phase === 'result' && isSpotless && sheenProg < 1.35) {
      const sx = -w * 0.3 + sheenProg * w * 1.5;
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.beginPath();
      ctx.moveTo(sx, 0); ctx.lineTo(sx + 85, 0);
      ctx.lineTo(sx - 95, h); ctx.lineTo(sx - 180, h);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // 2. MESSY TEXTURED LAYER CLIPPED BELOW THE GLIDING BLADE!
    const bladeY = phase === 'ready' ? (safe.top + 116) : (phase === 'scraping' ? bladeProg * h : h + 80);
    drawMessOverlay(ctx, w, h, bladeY);

    // Cheeky 2 tiny wobbling specks left behind if player got 98.9% OCD tease!
    if (!isSpotless && (phase === 'result' || phase === 'scraping')) {
      for (const sp of stubbornSpecks) {
        const sy = sp.y * h;
        if (bladeY > sy + 6) {
          const sx = sp.x * w;
          const wob = Math.sin(t * 9) * 1.4;
          ctx.fillStyle = surf.curlCols[0];
          ctx.strokeStyle = 'rgba(15,23,42,0.55)'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(sx + wob, sy, sp.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      }
    }

    // 3. GLIDING BLADE + GROWING 3D CURLED RIBBON ROLL!
    if (phase === 'ready' || phase === 'scraping') {
      drawBladeAndCurl(ctx, w, h, bladeY);
    }

    // Diamond sparkles twinkling in the freshly cleaned wake!
    for (const s of sparkles) {
      drawStar4(ctx, s.x, s.y, s.r, '#FFFFFF', s.life * 1.2);
    }

    // Sleek embedded Steady-Pressure sweet-spot bar during 'ready'
    if (phase === 'ready') {
      const bw = Math.min(220, w * 0.62);
      const bx = cx - bw * 0.5;
      const by = bladeY - 46;
      roundRectPath(ctx, bx, by, bw, 12, 6);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)'; ctx.fill();
      const hot = steadyNorm >= 0.48;
      roundRectPath(ctx, bx + 2, by + 2, Math.max(8, (bw - 4) * steadyNorm), 8, 4);
      ctx.fillStyle = hot ? '#4ADE80' : '#F87171'; ctx.fill();
    }

    juice.draw(ctx);

    // 4. ULTRA-MINIMAL FLOATING HEADER / RESULT!
    if (phase === 'scraping') {
      const pct = Math.min(100, Math.round(clamp(bladeProg, 0, 1) * 100));
      fillFittedText(ctx, `${pct}%`, cx, safe.top + 74, 180, 44, {
        weight: 900,
        color: '#FFFFFF',
        strokeColor: 'rgba(15, 23, 42, 0.72)',
        strokeWidth: 5,
      });
    } else if (phase === 'result' && outcome) {
      const topY = safe.top + 80;
      fillFittedText(ctx, outcome.val, cx, topY, w - 36, 48, {
        weight: 900,
        color: outcome.col,
        strokeColor: 'rgba(15, 23, 42, 0.78)',
        strokeWidth: 6,
      });
      fillFittedText(ctx, outcome.tag, cx, topY + 38, w - 36, 17, {
        weight: 900,
        color: '#FFFFFF',
        strokeColor: 'rgba(15, 23, 42, 0.74)',
        strokeWidth: 3.5,
      });
    } else {
      fillFittedText(ctx, surf.name, cx, safe.top + 54, w - 40, 22, {
        weight: 900,
        color: '#FFFFFF',
        strokeColor: 'rgba(15, 23, 42, 0.68)',
        strokeWidth: 4,
      });
    }

    const btnCy = opts.btnCy ?? (safe.bottom - 52);
    if (!isFeed) {
      if (phase === 'ready') {
        const hot = steadyNorm >= 0.48;
        ctx.save();
        ctx.shadowColor = hot ? 'rgba(74, 222, 128, 0.72)' : 'rgba(236, 72, 153, 0.55)';
        ctx.shadowBlur = hot ? 26 : 18;
        ctx.fillStyle = hot ? '#10B981' : '#EC4899';
        ctx.beginPath(); ctx.arc(cx, btnCy, hot ? 37 : 34, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.6; ctx.stroke();
        ctx.restore();
        fillFittedText(ctx, '刮净', cx, btnCy + 1, 56, 22, { weight: 900, color: '#FFFFFF' });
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
    getState() { return { phase, phaseT, roundNum, surf: surf.id, isSpotless, outcome }; },
  };
}
