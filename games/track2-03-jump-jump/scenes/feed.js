import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, EGGY_IDS } from '../../../shared/assets.js';
import { createStandardFeed } from '../../../shared/canvas-ui.js';

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'green_happy'],
    ['eggies', 'pink_pose'],
    ['props', 'prop_headphones'],
  ]);

  const factory = createStandardFeed({
    title: '蛋仔跳一跳',
    tagline: '🎯 按住蓄力空翻 · 连击中心彩蛋盒!',
    cta: '蹦上盲盒塔!',
    bgTop: '#818CF8',
    bgBottom: '#312E81',
    accent: '#FFD43B',
    audio,
    getHeroImg: (taps) => assets.getEggy(EGGY_IDS[taps % EGGY_IDS.length], 'pose'),
    getSubImg: () => assets.getProp('prop_headphones'),
  });
  return factory(progress, bridge);
}
