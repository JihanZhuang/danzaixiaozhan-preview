#!/usr/bin/env node
/**
 * 1. Preserves the 4 studio-mastered unpitched acoustic percussion SFX in ./assets/
 *    (tap_snap.mp3, tap_clap.mp3, tap_flourish.mp3, tap_brush.mp3), only synthesizing
 *    if missing or if `--regen-sfx` is explicitly passed.
 * 2. Computes the 20Hz real audio RMS energy envelope from /tmp/eleg_grid.wav (or
 *    decodes ./assets/elegance_bgm.mp3 to a temp mono WAV if needed).
 * 3. Outputs the true 83.84 BPM musical-meter beat-grid beatmap (`beatmap.js`) across
 *    all 12 bars (48 beats, ELEGANCE_PHASE_T0 = 0.4562s -> 34.0917s) for the 1-Button
 *    Horizontal Taiko Groove choreography!
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = '/home/antigravity/JihanZhuang/danzaixiaozhan';
const GAME_DIR = path.join(ROOT, 'games/track2-06-elegance-rhythm');
const ASSETS_DIR = path.join(GAME_DIR, 'assets');
fs.mkdirSync(ASSETS_DIR, { recursive: true });

const SR = 44100;
const regenSfx = process.argv.includes('--regen-sfx');

function writeStereoWavAndEncodeMp3(mp3Path, durSec, renderSample) {
  if (!regenSfx && fs.existsSync(mp3Path)) {
    return;
  }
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

function hashNoise(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

// 1. tap_snap.mp3: Crisp gentleman finger-snap + warm maple wood-rim click
{
  let bp1L = 0, bp2L = 0, bp1R = 0, bp2R = 0;
  writeStereoWavAndEncodeMp3(path.join(ASSETS_DIR, 'tap_snap.mp3'), 0.11, (t, i) => {
    const nL = hashNoise(i * 1.13 + 7);
    const nR = hashNoise(i * 1.71 + 31);
    const dt = Math.max(0, t - 0.006);
    const snapEnv = t < 0.006 ? Math.exp(-t * 280) * 0.35 : Math.exp(-dt * 95);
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

// 2. tap_clap.mp3: Tight multi-hand studio clap + bright tambourine shimmer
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

// 3. tap_flourish.mp3: Silky velvet hat-swish + double castanet click
{
  let swL = 0, swR = 0;
  writeStereoWavAndEncodeMp3(path.join(ASSETS_DIR, 'tap_flourish.mp3'), 0.20, (t, i) => {
    const nL = hashNoise(i * 0.91 + 55);
    const nR = hashNoise(i * 1.49 + 89);
    const cutoff = 0.08 + 0.32 * Math.sin(Math.min(1, t / 0.14) * Math.PI);
    swL += cutoff * (nL - swL);
    swR += cutoff * (nR - swR);
    const swishEnv = Math.sin(Math.min(1, t / 0.16) * Math.PI) * Math.exp(-t * 10) * 0.55;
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

// 4. tap_brush.mp3: Soft muted vinyl brush step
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

// --- Load mono WAV for 20Hz RMS envelope (prefers /tmp/eleg_grid.wav, auto-decodes BGM if missing) ---
function loadBgmMonoWav() {
  const candidates = ['/tmp/eleg_grid.wav', '/tmp/elegance_master_mono.wav'];
  let wavPath = candidates.find((p) => fs.existsSync(p));
  let tempCreated = false;
  if (!wavPath) {
    wavPath = '/tmp/eleg_grid_auto.wav';
    execFileSync('ffmpeg', [
      '-y', '-i', path.join(ASSETS_DIR, 'elegance_bgm.mp3'),
      '-ac', '1', '-ar', '44100', wavPath,
    ], { stdio: 'ignore' });
    tempCreated = true;
  }
  const wavBuf = fs.readFileSync(wavPath);
  if (tempCreated) {
    try { fs.unlinkSync(wavPath); } catch (_) {}
  }

  let pos = 12, wavSr = 44100, ch = 1, dataOff = 44, dataLen = wavBuf.length - 44;
  while (pos < wavBuf.length - 8) {
    const id = wavBuf.toString('ascii', pos, pos + 4);
    const sz = wavBuf.readUInt32LE(pos + 4);
    if (id === 'fmt ') {
      ch = wavBuf.readUInt16LE(pos + 10);
      wavSr = wavBuf.readUInt32LE(pos + 12);
    } else if (id === 'data') {
      dataOff = pos + 8;
      dataLen = sz;
      break;
    }
    pos += 8 + sz;
  }
  const nSamples = Math.floor(dataLen / (2 * ch));
  const mono = new Float32Array(nSamples);
  for (let i = 0; i < nSamples; i++) {
    mono[i] = wavBuf.readInt16LE(dataOff + i * 2 * ch) / 32768;
  }
  return { mono, wavSr, nSamples };
}

const { mono, wavSr, nSamples } = loadBgmMonoWav();
const totalDur = Number((nSamples / wavSr).toFixed(3));

// Compute 20Hz energy envelope (quantized 0..100) for real-time stage spotlight & stepping-stone reactivity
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

// --- True 83.84 BPM Musical-Meter Beat Grid Choreography (Bars 1-12, 48 Beats) ---
const ELEGANCE_BPM = 83.84;
const T_BEAT = 60 / ELEGANCE_BPM;         // 0.71564885s
const T_HALF = T_BEAT * 0.5;              // 0.35782443s (167.68 BPM 8th-note pulse)
const ELEGANCE_PHASE_T0 = 0.4562;         // Beat 1 Kick drum of Bar 1 (Spotlight Count-In!)

// [halfStep, type, move, dur, chainGroup, act, cue]
// Beat 1 (hs=0, 0.4562s) is an automatic visual Spotlight Count-In flash (not a missable note).
const CHOREO_GRID = [
  // === Act 1: Bars 1–4 (1.172s .. 11.191s, 雨夜初遇 · 稳踩鼓点) ===
  // Bar 1: clean steady quarter notes (1 — 2 — 重拍!)
  [2,  'step',   'left',  0,     0,  1, ''],
  [4,  'step',   'right', 0,     0,  1, ''],
  [6,  'accent', 'spin',  0,     0,  1, '🎩 踩准重拍!'],

  // Bar 2: steady quarter notes + first real kick-snare 8th-note fill (哒·哒·咚!)
  [8,  'step',   'left',  0,     0,  1, ''],
  [10, 'step',   'right', 0,     0,  1, ''],
  [12, 'chain',  'left',  0,     1,  1, ''],
  [13, 'chain',  'right', 0,     1,  1, ''],
  [14, 'accent', 'spin',  0,     1,  1, '⚡ 哒·哒·咚!'],

  // Bar 3: twin signature 8th-note groove fills
  [16, 'chain',  'left',  0,     2,  1, ''],
  [17, 'chain',  'right', 0,     2,  1, ''],
  [18, 'accent', 'spin',  0,     2,  1, ''],
  [20, 'chain',  'left',  0,     3,  1, ''],
  [21, 'chain',  'right', 0,     3,  1, ''],
  [22, 'accent', 'spin',  0,     3,  1, '🕶️ 灵魂卡点!'],

  // Bar 4: steady walk into elegant 1-beat spotlight glide hold (resolves on hs=30 11.191s)
  [24, 'step',   'left',  0,     0,  1, ''],
  [26, 'step',   'right', 0,     0,  1, ''],
  [28, 'hold',   'glide', 0.716, 0,  1, '🌹 长按优雅滑步!'],

  // === Act 2: Bars 5–8 (11.907s .. 24.788s, 双人斗舞 · 摇摆高潮) ===
  [32, 'chain',  'left',  0,     4,  2, '🌹 双人斗舞 · 摇摆高潮!'],
  [33, 'chain',  'right', 0,     4,  2, ''],
  [34, 'accent', 'spin',  0,     4,  2, ''],

  [36, 'chain',  'left',  0,     5,  2, ''],
  [37, 'chain',  'right', 0,     5,  2, ''],
  [38, 'accent', 'spin',  0,     5,  2, '💼 公文包甩起!'],

  [40, 'chain',  'left',  0,     6,  2, ''],
  [41, 'chain',  'right', 0,     6,  2, ''],
  [42, 'accent', 'spin',  0,     6,  2, ''],

  [44, 'step',   'left',  0,     0,  2, ''],
  [46, 'hold',   'glide', 0.716, 0,  2, '🎩✨ 按住聚光滑步!'],

  [50, 'chain',  'left',  0,     7,  2, ''],
  [51, 'chain',  'right', 0,     7,  2, ''],
  [52, 'step',   'left',  0,     7,  2, ''],
  [54, 'accent', 'spin',  0,     0,  2, '🕶️ 墨镜高光重拍!'],

  [56, 'step',   'right', 0,     0,  2, ''],

  [58, 'chain',  'left',  0,     8,  2, ''],
  [59, 'chain',  'right', 0,     8,  2, ''],
  [60, 'step',   'left',  0,     8,  2, ''],
  [62, 'accent', 'spin',  0,     0,  2, '⚡ 灵魂摇摆重拍!'],

  [64, 'step',   'right', 0,     0,  2, ''],
  [66, 'hold',   'glide', 0.716, 0,  2, '🌹 长按蓄力进终章!'],

  // === Act 3: Bars 9–12 (25.504s .. 34.092s, 全员沸腾 · 优雅永不过时) ===
  [70, 'step',   'left',  0,     0,  3, '🔥 全员沸腾 · 优雅永不过时!'],

  [72, 'chain',  'left',  0,     9,  3, ''],
  [73, 'chain',  'right', 0,     9,  3, ''],
  [74, 'accent', 'spin',  0,     9,  3, ''],

  [76, 'chain',  'left',  0,     10, 3, ''],
  [77, 'chain',  'right', 0,     10, 3, ''],
  [78, 'accent', 'spin',  0,     10, 3, '💐 满场玫瑰绽放!'],

  [80, 'chain',  'left',  0,     11, 3, ''],
  [81, 'chain',  'right', 0,     11, 3, ''],
  [82, 'accent', 'spin',  0,     11, 3, ''],

  [84, 'step',   'right', 0,     0,  3, ''],

  [86, 'chain',  'left',  0,     12, 3, '👑 终极五连卡点!'],
  [87, 'chain',  'right', 0,     12, 3, ''],
  [88, 'chain',  'left',  0,     12, 3, ''],
  [89, 'chain',  'right', 0,     12, 3, ''],
  [90, 'accent', 'spin',  0,     12, 3, ''],

  [92, 'step',   'left',  0,     0,  3, ''],
  [94, 'accent', 'spin',  0,     0,  3, '🎩 完美谢幕 · 优雅永不过时!'],
];

const notes = CHOREO_GRID.map(([hs, type, move, dur, chainGroup, act, cue], idx) => ({
  id: idx,
  halfStep: hs,
  time: Number((ELEGANCE_PHASE_T0 + hs * T_HALF).toFixed(4)),
  type,
  move,
  dur,
  chainGroup,
  act,
  cue,
}));

const outJs = `// Auto-generated 83.84 BPM musical-meter beatmap for 【优雅永不过时】 (0.00s - 34.80s)
export const ELEGANCE_BPM = ${ELEGANCE_BPM};
export const ELEGANCE_BEAT_SEC = ${Number(T_BEAT.toFixed(6))};
export const ELEGANCE_HALF_BEAT_SEC = ${Number(T_HALF.toFixed(6))};
export const ELEGANCE_PHASE_T0 = ${ELEGANCE_PHASE_T0};
export const ELEGANCE_DURATION = ${totalDur};

// 20Hz real audio RMS envelope (0..100) for stage spotlight & stepping-stone bass reactivity
export const ELEGANCE_ENERGY = [${energyArr.join(',')}];

// ${notes.length} 1-Button Horizontal Taiko Groove notes locked to the true 83.84 BPM grid:
// type: 'step' (💼/💐 Beat Disc) | 'chain' (●━━●━━★ Linked 8th-Note Groove) | 'accent' (🌹 Royal-Gold Heavy Drum) | 'hold' (🎩✨ Spotlight Glide Ribbon)
export const ELEGANCE_BEATMAP = ${JSON.stringify(notes, null, 2)};
`;

fs.writeFileSync(path.join(GAME_DIR, 'beatmap.js'), outJs, 'utf8');
console.log(`Updated beatmap.js with ${notes.length} true 83.84 BPM grid-locked notes (T0=${ELEGANCE_PHASE_T0}s, dur=${totalDur}s)!`);
console.log('Act 1 notes:', notes.filter((n) => n.act === 1).map((n) => `${n.time.toFixed(3)}s[${n.type}:${n.move}]`).join(', '));
console.log('Finale notes:', notes.slice(-7).map((n) => `${n.time.toFixed(3)}s[${n.type}:${n.move}]`).join(', '));
