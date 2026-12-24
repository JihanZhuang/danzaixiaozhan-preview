import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import { createStandardFeed } from '../../../shared/canvas-ui.js';

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'pink_pose'],
    ['hunters', 'elephant'],
    ['survivors', 'doctor'],
  ]);

  const heroSeq = [
    () => assets.get('eggies', 'yellow_pose'),
    () => assets.get('eggies', 'pink_pose'),
    () => assets.get('hunters', 'elephant'),
  ];

  const factory = createStandardFeed({
    title: '惊魂夜 24 蛋合合乐',
    tagline: '🍉 物理合成大蛋仔 · 终极合成巨型疯象!',
    cta: '开罐合成!',
    bgTop: '#312E81',
    bgBottom: '#1E1B4B',
    accent: '#FFD43B',
    audio,
    getHeroImg: (taps) => heroSeq[taps % heroSeq.length](),
    getSubImg: () => assets.get('survivors', 'doctor'),
  });
  return factory(progress, bridge);
}
