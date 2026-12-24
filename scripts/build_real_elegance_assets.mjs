#!/usr/bin/env node
/**
 * 1. Offline-renders 4 unpitched studio acoustic percussion hit-SFX (44.1kHz stereo MP3)
 *    tailored for playing over the real Bilibili track without any harmonic pitch clash:
 *      - tap_snap.mp3     : Crisp gentleman finger-snap + warm maple wood-rim click
 *      - tap_clap.mp3     : Tight multi-hand jazz clap + silver tambourine shimmer
 *      - tap_flourish.mp3 : Velvet hat-swish + crisp castanet accent for pose climax
 *      - tap_brush.mp3    : Soft muted vinyl brush for miss (never ruins the song)
 * 2. Analyzes /tmp/elegance_master_mono.wav (decoded directly from elegance_bgm.mp3 so
 *    MP3 encoder delay is 100% compensated) to output sample-accurate beatmap.js +
 *    20Hz real audio energy envelope!
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = '/home/antigravity/JihanZhuang/danzaixiaozhan';
const GAME_DIR = path.join(ROOT, 'games/track2-06-elegance-rhythm');
const ASSETS_DIR = path.join(GAME_DIR, 'assets');
fs.mkdirSync(ASSETS_DIR, { recursive: true });

const SR = 44100;

function writeStereoWavAndEncodeMp3(mp3Path, durSec, renderSample) {
  const n = Math.floor(durSec * SR);
  const dataBytes = n * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(2, 22); // Stereo
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const [L, R] = renderSample(t, i);
    const cL = Math.max(-0.98, Math.min(0.98, L));
    const cR = Math.max(-0.98, Math.min(0.98, R));
    buf.writeInt16LE(Math.round(cL * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(cR * 32767), 44 + i * 4 + 2);
  }
  const tmpWav = `/tmp/sfx_${path.basename(mp3Path, '.mp3')}.wav`;
  fs.writeFileSync(tmpWav, buf);
  execFileSync('ffmpeg', [
    '-y', '-i', tmpWav, '-ar', '44100', '-ac', '2', '-b:a', '128k', mp3Path,
  ], { stdio: 'ignore' });
  fs.unlinkSync(tmpWav);
}

// Deterministic pseudo-noise
function hashNoise(seed) {
  let x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

// 1. tap_snap.mp3: Crisp gentleman finger-snap + warm woodblock transient (unpitched percussive!)
{
  let bp1L = 0, bp2L = 0, bp1R = 0, bp2R = 0;
  writeStereoWavAndEncodeMp3(path.join(ASSETS_DIR, 'tap_snap.mp3'), 0.11, (t, i) => {
    const nL = hashNoise(i * 1.13 + 7);
    const nR = hashNoise(i * 1.71 + 31);
    // Short skin pre-grace (t=0..8ms) + main snap crack at t=7ms
    const dt = Math.max(0, t - 0.006);
    const snapEnv = t < 0.006 ? Math.exp(-t * 280) * 0.35 : Math.exp(-dt * 95);
    // Crisp woody body resonances (non-sustaining percussive)
    const body = (
      Math.sin(2 * Math.PI * 1420 * dt) * Math.exp(-dt * 140) * 0.42 +
      Math.sin(2 * Math.PI * 2680 * dt) * Math.exp(-dt * 190) * 0.34 +
      Math.sin(2 * Math.PI * 390 * t) * Math.exp(-t * 125) * 0.28
    );
    bp1L += 0.36 * (nL - bp1L); bp2L += 0.12 * (bp1L - bp2L);
    bp1R += 0.36 * (nR - bp1R); bp2R += 0.12 * (bp1R - bp2R);
    const airL = (bp1L - bp2L) * snapEnv * 0.85;
    const airR = (bp1R - bp2R) * snapEnv * 0.85;
    return [(body + airL) * 0.92, (body + airR) * 0.92];
  });
}

// 2. tap_clap.mp3: Tight multi-hand studio clap + bright tambourine shimmer (downbeat climax!)
{
  let lpL = 0, lpR = 0;
  const microDelays = [0.0, 0.007, 0.014, 0.022];
  writeStereoWavAndEncodeMp3(path.join(ASSETS_DIR, 'tap_clap.mp3'), 0.17, (t, i) => {
    const nL = hashNoise(i * 1.37 + 101);
    const nR = hashNoise(i * 1.93 + 211);
    lpL += 0.28 * (nL - lpL);
    lpR += 0.28 * (nR - lpR);
    const midNoiseL = nL - lpL * 0.65;
    const midNoiseR = nR - lpR * 0.65;

    let clapEnv = 0;
    for (let k = 0; k < microDelays.length; k++) {
      const d = t - microDelays[k];
      if (d >= 0) {
        const dec = k === microDelays.length - 1 ? 46 : 165;
        clapEnv += Math.exp(-d * dec) * (k === microDelays.length - 1 ? 0.55 : 0.32);
      }
    }
    // Subtle metallic tambourine jingle (high inharmonic shimmer, zero musical key clash!)
    const tambEnv = Math.exp(-t * 36) * 0.24;
    const tamb = (
      Math.sin(2 * Math.PI * 5840 * t) +
      0.7 * Math.sin(2 * Math.PI * 7630 * t) +
      0.5 * Math.sin(2 * Math.PI * 9410 * t)
    ) * tambEnv;
    const punch = Math.sin(2 * Math.PI * 240 * t) * Math.exp(-t * 90) * 0.32;
    return [
      (midNoiseL * clapEnv * 0.72 + tamb * 0.9 + punch) * 0.88,
      (midNoiseR * clapEnv * 0.72 + tamb * 1.05 + punch) * 0.88,
    ];
  });
}

// 3. tap_flourish.mp3: Silky velvet hat-swish + double castanet click for spin/hold release!
{
  let swL = 0, swR = 0;
  writeStereoWavAndEncodeMp3(path.join(ASSETS_DIR, 'tap_flourish.mp3'), 0.20, (t, i) => {
    const nL = hashNoise(i * 0.91 + 55);
    const nR = hashNoise(i * 1.49 + 89);
    const cutoff = 0.08 + 0.32 * Math.sin(Math.min(1, t / 0.14) * Math.PI);
    swL += cutoff * (nL - swL);
    swR += cutoff * (nR - swR);
    const swishEnv = Math.sin(Math.min(1, t / 0.16) * Math.PI) * Math.exp(-t * 10) * 0.55;
    // Double crisp castanet click at t=0.003 and t=0.055
    let click = 0;
    for (const ct of [0.002, 0.052]) {
      const d = t - ct;
      if (d >= 0) {
        click += (
          Math.sin(2 * Math.PI * 1950 * d) * Math.exp(-d * 170) * 0.45 +
          Math.sin(2 * Math.PI * 3320 * d) * Math.exp(-d * 210) * 0.32
        );
      }
    }
    const tamb = Math.sin(2 * Math.PI * 6920 * t) * Math.exp(-t * 26) * 0.18;
    return [
      ((nL - swL) * swishEnv * 0.7 + click + tamb) * 0.88,
      ((nR - swR) * swishEnv * 0.85 + click + tamb) * 0.88,
    ];
  });
}

// 4. tap_brush.mp3: Soft muted vinyl brush step for miss (gentle, zero dissonance!)
{
  let lp = 0;
  writeStereoWavAndEncodeMp3(path.join(ASSETS_DIR, 'tap_brush.mp3'), 0.09, (t, i) => {
    const n = hashNoise(i * 1.23 + 19);
    lp += 0.14 * (n - lp);
    const env = Math.exp(-t * 65) * 0.48;
    const thud = Math.sin(2 * Math.PI * 135 * t) * Math.exp(-t * 85) * 0.25;
    const s = (lp * env + thud) * 0.7;
    return [s, s];
  });
}

// --- Analyze /tmp/elegance_master_mono.wav for exact onset-locked beatmap & energy envelope ---
const wavBuf = fs.readFileSync('/tmp/elegance_master_mono.wav');
let pos = 12, wavSr = 44100, ch = 1, dataOff = 44, dataLen = wavBuf.length - 44;
while (pos < wavBuf.length - 8) {
  const id = wavBuf.toString('ascii', pos, pos + 4);
  const sz = wavBuf.readUInt32LE(pos + 4);
  if (id === 'fmt ') { ch = wavBuf.readUInt16LE(pos + 10); wavSr = wavBuf.readUInt32LE(pos + 12); }
  else if (id === 'data') { dataOff = pos + 8; dataLen = sz; break; }
  pos += 8 + sz;
}
const nSamples = Math.floor(dataLen / (2 * ch));
const mono = new Float32Array(nSamples);
for (let i = 0; i < nSamples; i++) {
  mono[i] = wavBuf.readInt16LE(dataOff + i * 2 * ch) / 32768;
}
const totalDur = Number((nSamples / wavSr).toFixed(3));

// Compute 20Hz energy envelope (quantized 0..100) for real-time stage reactivity
const envStep = Math.round(wavSr / 20);
const energyArr = [];
let maxRms = 0.001;
const rawRms = [];
for (let i = 0; i < nSamples; i += envStep) {
  const end = Math.min(nSamples, i + envStep);
  let s = 0;
  for (let k = i; k < end; k++) s += mono[k] * mono[k];
  const r = Math.sqrt(s / Math.max(1, end - i));
  rawRms.push(r);
  if (r > maxRms) maxRms = r;
}
for (const r of rawRms) {
  energyArr.push(Math.min(100, Math.round((r / maxRms) * 100)));
}

// Compute 5ms high-precision multi-band onset strength curve to snap every note to the exact waveform transient!
let lpLow = 0, lpMid = 0;
const aLow = 1 - Math.exp(-2 * Math.PI * 175 / wavSr);
const aMid = 1 - Math.exp(-2 * Math.PI * 2000 / wavSr);
const hop = Math.round(wavSr * 0.005); // 5ms = 200Hz precision!
const nH = Math.floor(nSamples / hop);
const onset = new Float32Array(nH);
const bassOnset = new Float32Array(nH);
let pL = 0, pM = 0, pH = 0;
for (let h = 0; h < nH; h++) {
  let eL = 0, eM = 0, eH = 0;
  for (let k = 0; k < hop; k++) {
    const v = mono[h * hop + k];
    lpLow += aLow * (v - lpLow);
    lpMid += aMid * (v - lpMid);
    const l = lpLow, m = lpMid - lpLow, hi = v - lpMid;
    eL += l * l; eM += m * m; eH += hi * hi;
  }
  eL = Math.sqrt(eL / hop); eM = Math.sqrt(eM / hop); eH = Math.sqrt(eH / hop);
  const dL = Math.max(0, eL - pL);
  const dM = Math.max(0, eM - pM);
  const dH = Math.max(0, eH - pH);
  bassOnset[h] = dL;
  onset[h] = dL * 1.65 + dM * 1.30 + dH * 0.70;
  pL = eL; pM = eM; pH = eH;
}

// Extract strong musical transient peaks from 0.95s to 34.35s
const rawPeaks = [];
for (let h = 20; h < nH - 20; h++) {
  const t = h * 0.005;
  if (t < 0.98 || t > 34.35) continue;
  const v = onset[h];
  let isLocalMax = true;
  let neighborhood = 0;
  for (let d = -22; d <= 22; d++) { // +-110ms window
    neighborhood += onset[h + d];
    if (d !== 0 && onset[h + d] > v) isLocalMax = false;
  }
  const mean = neighborhood / 45;
  if (isLocalMax && v > mean * 1.65 && v > 0.019) {
    rawPeaks.push({
      t: Number(t.toFixed(3)),
      strength: v,
      isHeavy: v > 0.145 || bassOnset[h] > 0.052,
    });
  }
}

// Curate playable, ultra-grooving choreography notes from the real detected peaks:
// - Act 1 (0..11.5s): Min gap 0.35s (only allow <0.50s for iconic "哒-哒-咚!" triplets, else ~0.64s+)
// - Act 2 (11.5..24.5s): Bouncy syncopated gentleman duel (min gap 0.34s)
// - Act 3 (24.5..34.4s): Fever climax troupe strut (min gap 0.32s)
const selected = [];
for (let i = 0; i < rawPeaks.length; i++) {
  const pk = rawPeaks[i];
  const act = pk.t < 11.6 ? 1 : (pk.t < 24.6 ? 2 : 3);
  const minGap = act === 1 ? 0.35 : (act === 2 ? 0.33 : 0.31);
  const prev = selected[selected.length - 1];
  if (prev) {
    const gap = pk.t - prev.t;
    if (gap < minGap) {
      if (pk.strength > prev.strength * 1.25) {
        selected[selected.length - 1] = pk;
      }
      continue;
    }
    // In Act 1, avoid more than 2 rapid 8th-note steps in a row so beginners lock into the groove immediately!
    if (act === 1 && selected.length >= 2) {
      const prev2 = selected[selected.length - 2];
      if (prev.t - prev2.t < 0.46 && gap < 0.46 && !pk.isHeavy) {
        continue;
      }
    }
  }
  selected.push(pk);
}

// Choreograph lanes & iconic "优雅永不过时" dance moves!
// Lane 0 = 💼 左垫步 (Briefcase Swagger)
// Lane 1 = 🌹 优雅转身 (Center Spotlight Gentleman Pose / Heavy Snare Climax!)
// Lane 2 = 💐 右垫步 (Rose Bouquet Strut)
const notes = [];
let altSide = 0; // alternates 0 <-> 2 for natural left-right gentleman walking strut!

const PHRASE_CUES = [
  { at: 1.0, text: '雨夜登场 · 绅士垫步!' },
  { at: 6.7, text: '墨镜一戴 · 优雅摇摆!' },
  { at: 11.7, text: '双人斗舞 · 玫瑰暴击!' },
  { at: 17.4, text: '公文包甩起 · 灵魂卡点!' },
  { at: 24.8, text: '🔥 终章高潮 · 优雅永不过时!' },
  { at: 33.8, text: '🎩 完美谢幕亮相!' },
];
let cueIdx = 0;

for (let i = 0; i < selected.length; i++) {
  const pk = selected[i];
  const nextPk = selected[i + 1];
  const gapToNext = nextPk ? (nextPk.t - pk.t) : 1.0;
  const act = pk.t < 11.6 ? 1 : (pk.t < 24.6 ? 2 : 3);
  const isFinalNote = i === selected.length - 1;

  let lane;
  let type; // 'left' | 'right' | 'pose' | 'hold'
  let dur = 0;

  // Check if this is a climax heavy accent / phrase resolution -> Center Lane 1 ('pose' or 'hold')
  const prevNote = notes[notes.length - 1];
  const sinceCenter = prevNote ? (pk.t - (notes.findLast(n => n.lane === 1)?.time ?? -9)) : 9;

  if (isFinalNote || (pk.isHeavy && sinceCenter >= 1.35)) {
    lane = 1;
    // If there's a spacious musical breath (>= 0.88s) in Act 2/3, make it a short stylish Rose Hold-Pose!
    if (!isFinalNote && act >= 2 && gapToNext >= 0.88 && notes.filter(n => n.type === 'hold').length < 6) {
      type = 'hold';
      dur = Number(Math.min(0.62, gapToNext - 0.28).toFixed(3));
    } else {
      type = 'pose';
    }
  } else {
    lane = altSide === 0 ? 0 : 2;
    type = lane === 0 ? 'left' : 'right';
    altSide = 1 - altSide;
  }

  let cue = '';
  if (cueIdx < PHRASE_CUES.length && pk.t >= PHRASE_CUES[cueIdx].at) {
    cue = PHRASE_CUES[cueIdx].text;
    cueIdx++;
  }

  notes.push({
    id: i,
    time: pk.t,
    lane,
    type,
    dur,
    act,
    cue,
  });
}

const outJs = `// Auto-generated waveform-locked beatmap from real Bilibili 【优雅永不过时】 audio (0.00s - 34.80s)
export const ELEGANCE_BPM = 83.8;
export const ELEGANCE_BEAT_SEC = 0.716;
export const ELEGANCE_DURATION = ${totalDur};

// 20Hz real audio RMS envelope (0..100) for stage spotlight & wet-floor bass reactivity
export const ELEGANCE_ENERGY = [${energyArr.join(',')}];

// ${notes.length} transient-locked notes:
// lane 0 ('left')  = 💼 左垫步甩包
// lane 1 ('pose' | 'hold') = 🌹 优雅转身亮相 (重拍暴击 / 长按定格)
// lane 2 ('right') = 💐 右垫步捧花
export const ELEGANCE_BEATMAP = ${JSON.stringify(notes, null, 2)};
`;

fs.writeFileSync(path.join(GAME_DIR, 'beatmap.js'), outJs, 'utf8');
console.log(`Generated 4 percussion SFX + beatmap.js with ${notes.length} real onset-locked notes across ${totalDur}s!`);
console.log('First 12 notes:', notes.slice(0, 12).map(n => `${n.time.toFixed(2)}s[L${n.lane}:${n.type}]`).join(', '));
console.log('Last 6 notes:', notes.slice(-6).map(n => `${n.time.toFixed(2)}s[L${n.lane}:${n.type}]`).join(', '));
