// Waveform-onset-locked One-Handed 2-Key 《节奏大师》(Rhythm Master) charts for 【优雅永不过时】 (0.00s - 34.80s)
// Every note timestamp is aligned to the exact 10ms PCM attack transient of elegance_bgm.mp3
// (including the source clip transition at 24.70s -> 24.953s downbeat).
// CRITICAL SINGLE-THUMB GUARANTEE: Zero simultaneous 2-finger chords, zero overlapping holds,
// and every golden 'slide' brick sweeps naturally across screen center (Lane 0 -> Lane 1 ▶▶ or Lane 1 -> Lane 0 ◀◀).
export const ELEGANCE_BPM = 83.84;
export const ELEGANCE_BEAT_SEC = 0.715649;
export const ELEGANCE_HALF_BEAT_SEC = 0.357824;
export const ELEGANCE_PHASE_T0 = 0.379;
export const ELEGANCE_DURATION = 34.8;

// 20Hz real audio RMS envelope (0..100) for ballroom stage spotlights & equalizer reactivity
export const ELEGANCE_ENERGY = [0,0,13,11,11,9,8,49,93,90,80,79,51,42,50,43,46,38,33,27,26,45,78,78,64,54,46,41,40,34,22,20,19,19,22,15,75,88,84,79,64,61,59,59,52,50,50,49,46,44,54,72,73,60,52,38,29,30,27,25,22,18,15,11,36,47,54,46,36,32,27,34,69,64,59,56,43,40,66,80,79,66,59,45,42,48,55,57,53,47,34,23,23,49,44,50,50,49,44,45,46,48,48,49,52,57,52,54,41,32,35,33,28,33,31,48,31,25,33,32,21,23,49,40,39,37,33,32,27,38,42,45,38,49,40,28,63,71,66,56,51,43,40,41,23,33,25,27,34,39,49,69,66,72,80,71,66,55,86,82,59,54,43,43,54,49,46,45,29,28,28,27,30,38,38,36,32,23,22,50,45,48,46,44,42,42,39,26,24,36,28,18,17,55,29,24,22,20,16,13,20,12,9,30,23,28,22,20,21,44,56,41,36,32,33,25,29,32,24,35,37,23,16,16,30,12,8,26,39,39,12,20,13,12,10,9,9,99,100,92,82,66,49,45,47,46,43,40,34,31,27,61,79,73,63,56,45,44,42,30,20,20,18,23,14,47,77,80,86,73,65,59,69,55,55,49,52,54,51,50,64,81,70,61,49,40,29,38,28,22,19,17,16,9,51,49,54,47,35,34,28,44,52,40,33,40,28,26,34,74,77,64,55,46,41,36,38,21,19,19,18,22,14,65,85,83,78,62,60,58,58,49,50,48,47,45,44,49,67,73,58,52,40,29,29,27,25,21,19,15,12,26,48,52,47,36,31,28,25,65,63,58,56,44,37,51,83,77,65,62,44,42,47,52,56,52,47,36,23,22,43,44,46,49,49,41,45,42,49,46,49,50,56,50,52,43,34,34,32,27,32,28,46,32,24,32,33,23,16,45,41,36,36,34,31,25,36,40,43,39,45,43,27,54,70,63,59,50,43,39,40,24,27,30,23,26,44,42,65,65,68,77,70,65,56,78,80,63,52,44,40,51,51,41,46,30,28,27,26,29,34,39,36,30,24,24,44,45,46,44,44,38,43,39,25,23,35,28,16,17,51,32,24,22,19,16,13,19,12,10,3,0,0,5,13,12,11,9,8,75,91,83,80,63,43,45,45,45,40,36,30,26,24,59,81,70,57,50,42,38,41,24,19,20,17,22,16,45,81,84,81,67,63,56,60,51,52,47,47,47,45,45,57,76,63,57,43,33,25,31,24,24,20,17,14,9,46,48,52,41,31,30,23,53,66,59,58,47,39,37,79,78,72,63,50,43,44,49,56,53,49,42,27,22,33,46,45,48,47,47,42,45,47,45,48,48,55,52,49,51,35,31,34,29,29,29,41,41,22,31,27,32,16,38,42,38,36,36,33,28,30,39,41,42,39,48,31,35,71,66,61,52,46,40,42,31,20,36,14,33,43,28,61,67,64,76,73,66,61,64,85,72,52,48,40,43,55,43,49,34,28,28,25,27,32,39,37,32,27,25,32,47,42,47,44,38,43,41,32,24,22,38,19,17,39,43,28,22,22,17,14,10,12,4,2,0];

/**
 * Default Easy/Relaxed One-Thumb 2-Key Chart (`🌱 单手轻松` — 40 notes across 34.8s):
 * - Spacious 1-beat / 2-beat cadence (~0.71s - 1.03s apart) on real bass/piano/brass attacks
 * - Intuitive Left (Lane 0 `左拍 💼`) <-> Right (Lane 1 `右拍 🌹`) single-thumb alternation
 * - Golden cross-swipe bricks (`▶▶ 右划` / `◀◀ 左划`) sweep naturally across screen center AND accept direct taps!
 */
export const ELEGANCE_EASY_2K = [
  // === Act 1: 雨夜初遇 · 单手双键轻松入门 (0.0s - 11.5s) ===
  { id: 0, time: 1.796, lane: 0, type: 'tap', dur: 0, dir: '', act: 1, cue: '👍 音符落到发光线 · 单手点左/右大键!' },
  { id: 1, time: 2.574, lane: 1, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 2, time: 3.233, lane: 0, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 3, time: 3.931, lane: 1, type: 'hold', dur: 1.08, dir: '', act: 1, cue: '💚 绿长条单指按住 · 连击自动涨!' },
  { id: 4, time: 5.976, lane: 0, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 5, time: 6.814, lane: 1, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 6, time: 7.443, lane: 0, type: 'tap', dur: 0, dir: '', act: 1, cue: '💛 金色滑块 · 拇指顺势跨中线右划!' },
  { id: 7, time: 8.231, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 1, cue: '' },
  { id: 8, time: 8.950, lane: 0, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 9, time: 9.658, lane: 1, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 10, time: 10.486, lane: 0, type: 'hold', dur: 0.94, dir: '', act: 1, cue: '' },

  // === Act 2: 双人斗舞 · 左右大键华尔兹 (11.85s - 24.5s) ===
  { id: 11, time: 11.853, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '🌹 副歌降临 · 左右交替优雅卡点!' },
  { id: 12, time: 12.561, lane: 0, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 13, time: 13.280, lane: 0, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 14, time: 13.998, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 2, cue: '' },
  { id: 15, time: 14.707, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 16, time: 15.445, lane: 0, type: 'slide', dur: 0, dir: 'left', act: 2, cue: '' },
  { id: 17, time: 16.163, lane: 1, type: 'hold', dur: 0.72, dir: '', act: 2, cue: '' },
  { id: 18, time: 17.590, lane: 0, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 19, time: 18.288, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 20, time: 19.017, lane: 0, type: 'hold', dur: 0.92, dir: '', act: 2, cue: '🕶️ 单指长按 · 聚光灯绅士滑步!' },
  { id: 21, time: 20.449, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 22, time: 21.182, lane: 0, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 23, time: 21.800, lane: 0, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 24, time: 22.579, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 2, cue: '' },
  { id: 25, time: 23.307, lane: 0, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 26, time: 24.015, lane: 1, type: 'hold', dur: 0.60, dir: '', act: 2, cue: '' },

  // === Act 3: 终章高潮 · 鎏金单手滑步盛宴 (24.95s - 34.6s, aligned to 24.953s downbeat) ===
  { id: 27, time: 24.953, lane: 0, type: 'tap', dur: 0, dir: '', act: 3, cue: '🔥 终章FEVER · 单手鎏金滑步!' },
  { id: 28, time: 25.662, lane: 1, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 29, time: 26.380, lane: 0, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 30, time: 27.158, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '' },
  { id: 31, time: 27.807, lane: 1, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 32, time: 28.515, lane: 0, type: 'slide', dur: 0, dir: 'left', act: 3, cue: '' },
  { id: 33, time: 29.234, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '' },
  { id: 34, time: 30.311, lane: 0, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 35, time: 31.020, lane: 1, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 36, time: 32.017, lane: 0, type: 'tap', dur: 0, dir: '', act: 3, cue: '👑 终章钟摆横划 · 优雅全连!' },
  { id: 37, time: 32.795, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '' },
  { id: 38, time: 33.524, lane: 0, type: 'slide', dur: 0, dir: 'left', act: 3, cue: '' },
  { id: 39, time: 34.232, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '🎩 完美谢幕 · 优雅永不过时!' },
];

/**
 * Master One-Thumb 2-Key Chart (`🔥 单手大师` — 56 notes across 34.8s):
 * - 100% single-thumb playable (ZERO simultaneous 2-finger chords!)
 * - Adds groovy 8th-note syncopated Left-Right-Left drum/piano/brass hits
 * - Features rhythmic back-and-forth `▶▶ / ◀◀` single-thumb pendulum sweeps in the climax!
 */
export const ELEGANCE_MASTER_2K = [
  // === Act 1: 雨夜初遇 · 切分律动热身 (0.0s - 11.5s) ===
  { id: 0, time: 1.088, lane: 0, type: 'tap', dur: 0, dir: '', act: 1, cue: '🔥 单手大师 · 全旋律律动卡点!' },
  { id: 1, time: 1.796, lane: 1, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 2, time: 2.574, lane: 0, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 3, time: 3.233, lane: 1, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 4, time: 3.931, lane: 0, type: 'hold', dur: 1.08, dir: '', act: 1, cue: '' },
  { id: 5, time: 5.976, lane: 1, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 6, time: 6.445, lane: 0, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 7, time: 6.814, lane: 1, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 8, time: 7.443, lane: 0, type: 'tap', dur: 0, dir: '', act: 1, cue: '💛 单指钟摆横划 · 左右连舞!' },
  { id: 9, time: 7.902, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 1, cue: '' },
  { id: 10, time: 8.231, lane: 0, type: 'slide', dur: 0, dir: 'left', act: 1, cue: '' },
  { id: 11, time: 8.580, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 1, cue: '' },
  { id: 12, time: 8.950, lane: 0, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 13, time: 9.658, lane: 1, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 14, time: 10.486, lane: 0, type: 'hold', dur: 0.94, dir: '', act: 1, cue: '' },

  // === Act 2: 双人斗舞 · 单手切分连击 (11.85s - 24.5s) ===
  { id: 15, time: 11.853, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '🌹 副歌爆发 · 单手八分切分!' },
  { id: 16, time: 12.561, lane: 0, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 17, time: 13.280, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 18, time: 13.619, lane: 0, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 19, time: 13.998, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 2, cue: '' },
  { id: 20, time: 14.707, lane: 0, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 21, time: 15.066, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 22, time: 15.445, lane: 0, type: 'slide', dur: 0, dir: 'left', act: 2, cue: '' },
  { id: 23, time: 16.163, lane: 1, type: 'hold', dur: 0.72, dir: '', act: 2, cue: '' },
  { id: 24, time: 17.590, lane: 0, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 25, time: 17.939, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 26, time: 18.288, lane: 0, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 27, time: 18.658, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 2, cue: '' },
  { id: 28, time: 19.017, lane: 0, type: 'hold', dur: 0.92, dir: '', act: 2, cue: '' },
  { id: 29, time: 20.449, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 30, time: 21.182, lane: 0, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 31, time: 21.800, lane: 0, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 32, time: 22.279, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 2, cue: '' },
  { id: 33, time: 22.579, lane: 0, type: 'slide', dur: 0, dir: 'left', act: 2, cue: '' },
  { id: 34, time: 23.307, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 35, time: 24.015, lane: 0, type: 'hold', dur: 0.60, dir: '', act: 2, cue: '' },

  // === Act 3: 终章高潮 · 单手钟摆鎏金华彩 (24.95s - 34.6s, aligned to 24.953s downbeat) ===
  { id: 36, time: 24.953, lane: 1, type: 'tap', dur: 0, dir: '', act: 3, cue: '🔥 终章FEVER · 单手钟摆全开!' },
  { id: 37, time: 25.662, lane: 0, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 38, time: 26.021, lane: 1, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 39, time: 26.380, lane: 0, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 40, time: 26.739, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '' },
  { id: 41, time: 27.158, lane: 0, type: 'slide', dur: 0, dir: 'left', act: 3, cue: '' },
  { id: 42, time: 27.807, lane: 1, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 43, time: 28.166, lane: 0, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 44, time: 28.515, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '' },
  { id: 45, time: 28.904, lane: 0, type: 'slide', dur: 0, dir: 'left', act: 3, cue: '' },
  { id: 46, time: 29.234, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '' },
  { id: 47, time: 30.311, lane: 0, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 48, time: 31.020, lane: 1, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 49, time: 31.399, lane: 0, type: 'slide', dur: 0, dir: 'left', act: 3, cue: '' },
  { id: 50, time: 32.017, lane: 0, type: 'tap', dur: 0, dir: '', act: 3, cue: '👑 终章钟摆连滑 · 华丽冲刺!' },
  { id: 51, time: 32.476, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '' },
  { id: 52, time: 32.795, lane: 0, type: 'slide', dur: 0, dir: 'left', act: 3, cue: '' },
  { id: 53, time: 33.166, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '' },
  { id: 54, time: 33.524, lane: 0, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 55, time: 34.232, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '🎩 完美谢幕 · 优雅永不过时!' },
];

// Backward-compatible aliases so no existing import can ever break
export const ELEGANCE_EASY_4K = ELEGANCE_EASY_2K;
export const ELEGANCE_MASTER_4K = ELEGANCE_MASTER_2K;
export const ELEGANCE_BEATMAP = ELEGANCE_EASY_2K;
