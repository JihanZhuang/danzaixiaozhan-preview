// Waveform-onset-locked 4-Key 《节奏大师》(Rhythm Master) charts for 【优雅永不过时】 (0.00s - 34.80s)
// Every note timestamp is aligned to the exact 10ms PCM attack transient of elegance_bgm.mp3
// (including the Bilibili source clip cut at 24.70s -> 24.953s downbeat).
export const ELEGANCE_BPM = 83.84;
export const ELEGANCE_BEAT_SEC = 0.715649;
export const ELEGANCE_HALF_BEAT_SEC = 0.357824;
export const ELEGANCE_PHASE_T0 = 0.379;
export const ELEGANCE_DURATION = 34.8;

// 20Hz real audio RMS envelope (0..100) for stage spotlight & 4-key equalizer reactivity
export const ELEGANCE_ENERGY = [0,0,13,11,11,9,8,49,93,90,80,79,51,42,50,43,46,38,33,27,26,45,78,78,64,54,46,41,40,34,22,20,19,19,22,15,75,88,84,79,64,61,59,59,52,50,50,49,46,44,54,72,73,60,52,38,29,30,27,25,22,18,15,11,36,47,54,46,36,32,27,34,69,64,59,56,43,40,66,80,79,66,59,45,42,48,55,57,53,47,34,23,23,49,44,50,50,49,44,45,46,48,48,49,52,57,52,54,41,32,35,33,28,33,31,48,31,25,33,32,21,23,49,40,39,37,33,32,27,38,42,45,38,49,40,28,63,71,66,56,51,43,40,41,23,33,25,27,34,39,49,69,66,72,80,71,66,55,86,82,59,54,43,43,54,49,46,45,29,28,28,27,30,38,38,36,32,23,22,50,45,48,46,44,42,42,39,26,24,36,28,18,17,55,29,24,22,20,16,13,20,12,9,30,23,28,22,20,21,44,56,41,36,32,33,25,29,32,24,35,37,23,16,16,30,12,8,26,39,39,12,20,13,12,10,9,9,99,100,92,82,66,49,45,47,46,43,40,34,31,27,61,79,73,63,56,45,44,42,30,20,20,18,23,14,47,77,80,86,73,65,59,69,55,55,49,52,54,51,50,64,81,70,61,49,40,29,38,28,22,19,17,16,9,51,49,54,47,35,34,28,44,52,40,33,40,28,26,34,74,77,64,55,46,41,36,38,21,19,19,18,22,14,65,85,83,78,62,60,58,58,49,50,48,47,45,44,49,67,73,58,52,40,29,29,27,25,21,19,15,12,26,48,52,47,36,31,28,25,65,63,58,56,44,37,51,83,77,65,62,44,42,47,52,56,52,47,36,23,22,43,44,46,49,49,41,45,42,49,46,49,50,56,50,52,43,34,34,32,27,32,28,46,32,24,32,33,23,16,45,41,36,36,34,31,25,36,40,43,39,45,43,27,54,70,63,59,50,43,39,40,24,27,30,23,26,44,42,65,65,68,77,70,65,56,78,80,63,52,44,40,51,51,41,46,30,28,27,26,29,34,39,36,30,24,24,44,45,46,44,44,38,43,39,25,23,35,28,16,17,51,32,24,22,19,16,13,19,12,10,3,0,0,5,13,12,11,9,8,75,91,83,80,63,43,45,45,45,40,36,30,26,24,59,81,70,57,50,42,38,41,24,19,20,17,22,16,45,81,84,81,67,63,56,60,51,52,47,47,47,45,45,57,76,63,57,43,33,25,31,24,24,20,17,14,9,46,48,52,41,31,30,23,53,66,59,58,47,39,37,79,78,72,63,50,43,44,49,56,53,49,42,27,22,33,46,45,48,47,47,42,45,47,45,48,48,55,52,49,51,35,31,34,29,29,29,41,41,22,31,27,32,16,38,42,38,36,36,33,28,30,39,41,42,39,48,31,35,71,66,61,52,46,40,42,31,20,36,14,33,43,28,61,67,64,76,73,66,61,64,85,72,52,48,40,43,55,43,49,34,28,28,25,27,32,39,37,32,27,25,32,47,42,47,44,38,43,41,32,24,22,38,19,17,39,43,28,22,22,17,14,10,12,4,2,0];

/**
 * Default Easy/Relaxed 4K Chart (`🌱 轻松爽玩` — Classic《节奏大师》Easy/Normal feel):
 * - Calm, spacious 1-beat / 2-beat spacing (~0.71s - 1.05s) on real bass/piano/horn attacks
 * - Classic blue Tap bricks ('tap'), emerald-green Hold ribbons ('hold'), and golden Arrow Slide bricks ('slide')
 * - Golden Slide bricks ('slide') sit in natural left/right thumb sweeps AND also accept direct taps!
 */
export const ELEGANCE_EASY_4K = [
  // === Act 1: 雨夜初遇 · 轻松四键入门 (0.0s - 11.5s) ===
  { id: 0, time: 1.796, lane: 1, type: 'tap', dur: 0, dir: '', act: 1, cue: '🎹 音符落到发光线 点对应琴键!' },
  { id: 1, time: 2.574, lane: 2, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 2, time: 3.233, lane: 1, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 3, time: 3.931, lane: 2, type: 'hold', dur: 1.08, dir: '', act: 1, cue: '💚 绿长条按住不放 连击自动涨!' },
  { id: 4, time: 5.976, lane: 0, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 5, time: 7.443, lane: 1, type: 'tap', dur: 0, dir: '', act: 1, cue: '💛 金色箭头 一指顺着横划!' },
  { id: 6, time: 7.902, lane: 2, type: 'slide', dur: 0, dir: 'right', act: 1, cue: '' },
  { id: 7, time: 8.231, lane: 3, type: 'slide', dur: 0, dir: 'right', act: 1, cue: '' },
  { id: 8, time: 8.950, lane: 2, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 9, time: 9.658, lane: 1, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 10, time: 10.486, lane: 2, type: 'hold', dur: 0.94, dir: '', act: 1, cue: '' },

  // === Act 2: 双人斗舞 · 经典四键阶梯旋律 (11.85s - 24.5s) ===
  { id: 11, time: 11.853, lane: 0, type: 'tap', dur: 0, dir: '', act: 2, cue: '🌹 副歌降临 · 经典四键阶梯!' },
  { id: 12, time: 12.561, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 13, time: 13.280, lane: 2, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 14, time: 13.998, lane: 3, type: 'slide', dur: 0, dir: 'right', act: 2, cue: '' },
  { id: 15, time: 14.707, lane: 2, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 16, time: 15.445, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 17, time: 16.163, lane: 0, type: 'hold', dur: 0.72, dir: '', act: 2, cue: '' },
  { id: 18, time: 17.590, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 19, time: 18.288, lane: 2, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 20, time: 19.017, lane: 3, type: 'hold', dur: 1.18, dir: '', act: 2, cue: '🕶️ 长按聚光灯滑步!' },
  { id: 21, time: 21.182, lane: 2, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 22, time: 21.800, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 23, time: 22.279, lane: 2, type: 'slide', dur: 0, dir: 'right', act: 2, cue: '' },
  { id: 24, time: 23.307, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 25, time: 24.015, lane: 2, type: 'hold', dur: 0.66, dir: '', act: 2, cue: '' },

  // === Act 3: 终章高潮 · 流金扫键盛宴 (24.95s - 34.6s, aligned to 24.953s downbeat) ===
  { id: 26, time: 24.953, lane: 0, type: 'tap', dur: 0, dir: '', act: 3, cue: '🔥 终章FEVER · 优雅永不过时!' },
  { id: 27, time: 25.662, lane: 1, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 28, time: 26.380, lane: 2, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 29, time: 27.158, lane: 3, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '' },
  { id: 30, time: 27.807, lane: 2, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 31, time: 28.515, lane: 1, type: 'slide', dur: 0, dir: 'left', act: 3, cue: '' },
  { id: 32, time: 28.904, lane: 0, type: 'slide', dur: 0, dir: 'left', act: 3, cue: '' },
  { id: 33, time: 30.311, lane: 1, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 34, time: 31.020, lane: 2, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 35, time: 31.399, lane: 3, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '' },
  { id: 36, time: 32.017, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '👑 一指向右横扫三连!' },
  { id: 37, time: 32.476, lane: 2, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '' },
  { id: 38, time: 32.795, lane: 3, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '' },
  { id: 39, time: 33.524, lane: 1, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 40, time: 34.232, lane: 2, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '🎩 完美谢幕 · 优雅永不过时!' },
];

/**
 * Optional Master 4K Chart (`🔥 大师4键` — adds melodic 8th-note walkups & 3 dual-hand accent chords):
 */
export const ELEGANCE_MASTER_4K = [
  { id: 0, time: 1.088, lane: 0, type: 'tap', dur: 0, dir: '', act: 1, cue: '🔥 大师4键 · 全旋律卡点!' },
  { id: 1, time: 1.796, lane: 1, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 2, time: 2.574, lane: 2, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 3, time: 3.233, lane: 3, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 4, time: 3.931, lane: 1, type: 'hold', dur: 1.08, dir: '', act: 1, cue: '' },
  { id: 5, time: 5.976, lane: 2, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 6, time: 6.445, lane: 1, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 7, time: 7.443, lane: 0, type: 'tap', dur: 0, dir: '', act: 1, cue: '💛 顺势向右横扫琴键!' },
  { id: 8, time: 7.902, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 1, cue: '' },
  { id: 9, time: 8.231, lane: 2, type: 'slide', dur: 0, dir: 'right', act: 1, cue: '' },
  { id: 10, time: 8.580, lane: 3, type: 'slide', dur: 0, dir: 'right', act: 1, cue: '' },
  { id: 11, time: 8.950, lane: 2, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 12, time: 9.658, lane: 1, type: 'tap', dur: 0, dir: '', act: 1, cue: '' },
  { id: 13, time: 10.486, lane: 2, type: 'hold', dur: 0.94, dir: '', act: 1, cue: '' },

  // Act 2
  { id: 14, time: 11.853, lane: 0, type: 'tap', dur: 0, dir: '', act: 2, cue: '🌹 双手齐押 · 副歌爆发!' },
  { id: 15, time: 11.853, lane: 3, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 16, time: 12.561, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 17, time: 13.280, lane: 2, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 18, time: 13.619, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 19, time: 13.998, lane: 3, type: 'slide', dur: 0, dir: 'right', act: 2, cue: '' },
  { id: 20, time: 14.707, lane: 2, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 21, time: 15.066, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 22, time: 15.445, lane: 0, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 23, time: 16.163, lane: 1, type: 'hold', dur: 0.72, dir: '', act: 2, cue: '' },
  { id: 24, time: 17.590, lane: 2, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 25, time: 17.939, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 26, time: 18.288, lane: 2, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 27, time: 18.658, lane: 3, type: 'slide', dur: 0, dir: 'right', act: 2, cue: '' },
  { id: 28, time: 19.017, lane: 1, type: 'hold', dur: 1.18, dir: '', act: 2, cue: '' },
  { id: 29, time: 21.182, lane: 2, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 30, time: 21.800, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 31, time: 22.279, lane: 2, type: 'slide', dur: 0, dir: 'right', act: 2, cue: '' },
  { id: 32, time: 22.579, lane: 3, type: 'slide', dur: 0, dir: 'right', act: 2, cue: '' },
  { id: 33, time: 23.307, lane: 1, type: 'tap', dur: 0, dir: '', act: 2, cue: '' },
  { id: 34, time: 24.015, lane: 2, type: 'hold', dur: 0.66, dir: '', act: 2, cue: '' },

  // Act 3
  { id: 35, time: 24.953, lane: 0, type: 'tap', dur: 0, dir: '', act: 3, cue: '🔥 终章FEVER · 全力华彩!' },
  { id: 36, time: 24.953, lane: 3, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 37, time: 25.662, lane: 1, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 38, time: 26.021, lane: 2, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 39, time: 26.380, lane: 1, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 40, time: 26.739, lane: 2, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '' },
  { id: 41, time: 27.158, lane: 3, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '' },
  { id: 42, time: 27.807, lane: 2, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 43, time: 28.166, lane: 1, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 44, time: 28.515, lane: 2, type: 'slide', dur: 0, dir: 'left', act: 3, cue: '' },
  { id: 45, time: 28.904, lane: 1, type: 'slide', dur: 0, dir: 'left', act: 3, cue: '' },
  { id: 46, time: 29.234, lane: 0, type: 'slide', dur: 0, dir: 'left', act: 3, cue: '' },
  { id: 47, time: 30.311, lane: 1, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 48, time: 31.020, lane: 2, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 49, time: 31.399, lane: 3, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '' },
  { id: 50, time: 32.017, lane: 0, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '👑 一指横扫四键连爆!' },
  { id: 51, time: 32.303, lane: 1, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '' },
  { id: 52, time: 32.476, lane: 2, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '' },
  { id: 53, time: 32.795, lane: 3, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '' },
  { id: 54, time: 33.524, lane: 1, type: 'tap', dur: 0, dir: '', act: 3, cue: '' },
  { id: 55, time: 34.232, lane: 0, type: 'slide', dur: 0, dir: 'left', act: 3, cue: '🎩 完美谢幕 · 优雅永不过时!' },
  { id: 56, time: 34.232, lane: 3, type: 'slide', dur: 0, dir: 'right', act: 3, cue: '' },
];

export const ELEGANCE_BEATMAP = ELEGANCE_EASY_4K;
